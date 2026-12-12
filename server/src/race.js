import { inTransaktion } from './db.js';
import { existiert, mitEvent } from './event.js';
import { HttpError } from './validate.js';

function schluessel(phaseId, entryId) {
  return `${phaseId}\u0000${entryId}`;
}

/** Gesamter Stand des Rennbetriebs: Phasenstatus, Läufe mit Zeiten und Strafen, Startverzögerung. */
function zustand(db) {
  const phasen = db
    .prepare(
      `SELECT p.id AS phase_id, COALESCE(s.status, 'geplant') AS status
       FROM phase p LEFT JOIN phase_state s ON s.phase_id = p.id
       ORDER BY p.sort_order`,
    )
    .all();

  const laeufe = new Map();
  for (const zeile of db
    .prepare('SELECT phase_id, entry_id, start_ms, ziel_ms, laufzeit_ms, irm, irm_grund FROM run')
    .all()) {
    laeufe.set(schluessel(zeile.phase_id, zeile.entry_id), {
      phaseId: zeile.phase_id,
      entryId: zeile.entry_id,
      startMs: zeile.start_ms ?? null,
      zielMs: zeile.ziel_ms ?? null,
      laufzeitMs: zeile.laufzeit_ms ?? null,
      irm: zeile.irm ?? null,
      irmGrund: zeile.irm_grund ?? null,
      strafen: {},
    });
  }
  for (const zeile of db.prepare('SELECT phase_id, entry_id, tor_nr, wert FROM penalty').all()) {
    const lauf = laeufe.get(schluessel(zeile.phase_id, zeile.entry_id));
    if (lauf) lauf.strafen[String(zeile.tor_nr)] = zeile.wert;
  }

  const verzoegerung = db.prepare("SELECT value FROM race_setting WHERE key = 'verzoegerung_s'").get();

  return {
    serverZeit: Date.now(),
    verzoegerungS: verzoegerung ? Number(verzoegerung.value) : 0,
    phasen: phasen.map((zeile) => ({ phaseId: zeile.phase_id, status: zeile.status })),
    laeufe: [...laeufe.values()],
  };
}

export function rennenLaden(id) {
  if (!existiert(id)) return null;
  return mitEvent(id, (db) => zustand(db));
}

function phasenStatus(db, phaseId) {
  const phase = db.prepare('SELECT id FROM phase WHERE id = ?').get(phaseId);
  if (!phase) throw new HttpError(404, 'Phase nicht gefunden');
  const zeile = db.prepare('SELECT status FROM phase_state WHERE phase_id = ?').get(phaseId);
  return zeile ? zeile.status : 'geplant';
}

function statusSetzen(db, phaseId, status) {
  db.prepare(
    `INSERT INTO phase_state (phase_id, status) VALUES (?, ?)
     ON CONFLICT (phase_id) DO UPDATE SET status = excluded.status`,
  ).run(phaseId, status);
}

/** Prüft, dass der Starter in der Startliste steht und die Phase nicht offiziell gesperrt ist. */
function starterPruefen(db, phaseId, entryId) {
  const status = phasenStatus(db, phaseId);
  const platz = db.prepare('SELECT 1 AS vorhanden FROM start_slot WHERE phase_id = ? AND entry_id = ?').get(phaseId, entryId);
  if (!platz) throw new HttpError(404, 'Der Starter steht nicht in der Startliste dieser Phase');
  if (status === 'offiziell') {
    throw new HttpError(409, 'Die Phase ist offiziell und gesperrt. Zum Ändern muss sie zuerst wieder geöffnet werden.');
  }
  return status;
}

function laufAnlegen(db, phaseId, entryId, ts) {
  db.prepare('INSERT OR IGNORE INTO run (phase_id, entry_id, updated_at) VALUES (?, ?, ?)').run(phaseId, entryId, ts);
}

function protokollieren(db, ts, geraet, aktion, details) {
  db.prepare('INSERT INTO audit_log (ts, device, aktion, details) VALUES (?, ?, ?, ?)').run(
    ts,
    geraet,
    aktion,
    JSON.stringify(details),
  );
}

/**
 * Führt eine Aktion des Rennbetriebs aus. Zeiten kommen immer von der Uhr des Servers,
 * damit alle Geräte dieselbe Zeitbasis haben.
 */
export function aktion(id, typ, daten) {
  if (!existiert(id)) throw new HttpError(404, 'Wettkampf nicht gefunden');

  return mitEvent(id, (db) =>
    inTransaktion(db, () => {
      const ts = Date.now();
      const { device } = daten;

      switch (typ) {
        case 'start': {
          const status = starterPruefen(db, daten.phaseId, daten.entryId);
          laufAnlegen(db, daten.phaseId, daten.entryId, ts);
          db.prepare(
            `UPDATE run SET start_ms = ?, ziel_ms = NULL, laufzeit_ms = NULL,
               irm = CASE WHEN irm = 'DNS' THEN NULL ELSE irm END, updated_at = ?
             WHERE phase_id = ? AND entry_id = ?`,
          ).run(ts, ts, daten.phaseId, daten.entryId);
          if (status === 'geplant') statusSetzen(db, daten.phaseId, 'laeuft');
          protokollieren(db, ts, device, 'start', { phaseId: daten.phaseId, entryId: daten.entryId });
          break;
        }

        case 'ziel': {
          starterPruefen(db, daten.phaseId, daten.entryId);
          const lauf = db
            .prepare('SELECT start_ms FROM run WHERE phase_id = ? AND entry_id = ?')
            .get(daten.phaseId, daten.entryId);
          if (!lauf || lauf.start_ms === null || lauf.start_ms === undefined) {
            throw new HttpError(409, 'Für diesen Starter wurde kein Start erfasst');
          }
          db.prepare('UPDATE run SET ziel_ms = ?, laufzeit_ms = ?, updated_at = ? WHERE phase_id = ? AND entry_id = ?').run(
            ts,
            ts - Number(lauf.start_ms),
            ts,
            daten.phaseId,
            daten.entryId,
          );
          protokollieren(db, ts, device, 'ziel', { phaseId: daten.phaseId, entryId: daten.entryId });
          break;
        }

        case 'zeit': {
          starterPruefen(db, daten.phaseId, daten.entryId);
          laufAnlegen(db, daten.phaseId, daten.entryId, ts);
          db.prepare('UPDATE run SET laufzeit_ms = ?, updated_at = ? WHERE phase_id = ? AND entry_id = ?').run(
            daten.laufzeitMs,
            ts,
            daten.phaseId,
            daten.entryId,
          );
          protokollieren(db, ts, device, 'zeit', {
            phaseId: daten.phaseId,
            entryId: daten.entryId,
            laufzeitMs: daten.laufzeitMs,
          });
          break;
        }

        case 'strafe': {
          starterPruefen(db, daten.phaseId, daten.entryId);
          const strecke = db.prepare('SELECT tore FROM course WHERE id = 1').get();
          const tore = strecke && strecke.tore !== null && strecke.tore !== undefined ? Number(strecke.tore) : null;
          for (const tor of Object.keys(daten.werte)) {
            if (tore !== null && Number(tor) > tore) {
              throw new HttpError(400, `Tor ${tor} gibt es nicht, die Strecke hat ${tore} Tore`);
            }
          }
          laufAnlegen(db, daten.phaseId, daten.entryId, ts);
          const eintragen = db.prepare(
            `INSERT INTO penalty (phase_id, entry_id, tor_nr, wert, device, ts) VALUES (?, ?, ?, ?, ?, ?)
             ON CONFLICT (phase_id, entry_id, tor_nr) DO UPDATE SET
               wert = excluded.wert, device = excluded.device, ts = excluded.ts`,
          );
          const loeschen = db.prepare('DELETE FROM penalty WHERE phase_id = ? AND entry_id = ? AND tor_nr = ?');
          for (const [tor, wert] of Object.entries(daten.werte)) {
            if (wert === null) loeschen.run(daten.phaseId, daten.entryId, Number(tor));
            else eintragen.run(daten.phaseId, daten.entryId, Number(tor), wert, device, ts);
          }
          protokollieren(db, ts, device, 'strafe', {
            phaseId: daten.phaseId,
            entryId: daten.entryId,
            werte: daten.werte,
          });
          break;
        }

        case 'irm': {
          starterPruefen(db, daten.phaseId, daten.entryId);
          laufAnlegen(db, daten.phaseId, daten.entryId, ts);
          db.prepare('UPDATE run SET irm = ?, irm_grund = ?, updated_at = ? WHERE phase_id = ? AND entry_id = ?').run(
            daten.irm,
            daten.irm === null ? null : daten.grund,
            ts,
            daten.phaseId,
            daten.entryId,
          );
          protokollieren(db, ts, device, 'irm', {
            phaseId: daten.phaseId,
            entryId: daten.entryId,
            irm: daten.irm,
            grund: daten.grund,
          });
          break;
        }

        case 'phase': {
          const alt = phasenStatus(db, daten.phaseId);
          if (daten.status === 'offiziell' && alt !== 'vorlaeufig') {
            throw new HttpError(409, 'Offiziell kann nur eine vorläufige Phase werden');
          }
          if (alt === 'offiziell' && daten.status !== 'offiziell' && daten.grund.trim() === '') {
            throw new HttpError(409, 'Zum Wiederöffnen einer offiziellen Phase ist ein Grund nötig');
          }
          statusSetzen(db, daten.phaseId, daten.status);
          protokollieren(db, ts, device, 'phase', {
            phaseId: daten.phaseId,
            von: alt,
            nach: daten.status,
            grund: daten.grund,
          });
          break;
        }

        case 'verzoegerung': {
          db.prepare(
            `INSERT INTO race_setting (key, value) VALUES ('verzoegerung_s', ?)
             ON CONFLICT (key) DO UPDATE SET value = excluded.value`,
          ).run(String(daten.sekunden));
          protokollieren(db, ts, device, 'verzoegerung', { sekunden: daten.sekunden });
          break;
        }

        default:
          throw new HttpError(404, 'Unbekannte Aktion');
      }

      return { ok: true };
    }),
  );
}
