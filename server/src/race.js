import { inTransaktion } from './db.js';
import { existiert, mitEvent } from './event.js';
import { fristMillisekunden, landesverbandPflicht } from './regeln.js';
import { HttpError } from './validate.js';

const STATUS_REIHENFOLGE = ['geplant', 'laeuft', 'vorlaeufig', 'kontrolliert', 'offiziell'];

function schluessel(phaseId, entryId) {
  return `${phaseId}\u0000${entryId}`;
}

function eintrag(wert) {
  return wert === undefined ? null : wert;
}

function regelprofilVon(db) {
  const zeile = db.prepare('SELECT regelprofil FROM event WHERE id = 1').get();
  return zeile ? (zeile.regelprofil ?? null) : null;
}

/** Gesamter Stand des Rennbetriebs: Phasen, Läufe mit Zeiten und Strafen, Einsprüche, Startverzögerung. */
function zustand(db) {
  const phasen = db
    .prepare(
      `SELECT p.id AS phase_id, COALESCE(s.status, 'geplant') AS status,
              s.kontrolle_von1, s.kontrolle_lv1, s.kontrolle_von2, s.kontrolle_lv2, s.kontrolle_ms, s.frist_ende_ms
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
      startMs: eintrag(zeile.start_ms),
      zielMs: eintrag(zeile.ziel_ms),
      laufzeitMs: eintrag(zeile.laufzeit_ms),
      irm: eintrag(zeile.irm),
      irmGrund: eintrag(zeile.irm_grund),
      strafen: {},
      konflikte: [],
    });
  }
  for (const zeile of db.prepare('SELECT phase_id, entry_id, tor_nr, wert, konflikt FROM penalty').all()) {
    const lauf = laeufe.get(schluessel(zeile.phase_id, zeile.entry_id));
    if (!lauf) continue;
    lauf.strafen[String(zeile.tor_nr)] = zeile.wert;
    if (Number(zeile.konflikt) === 1) lauf.konflikte.push(zeile.tor_nr);
  }

  const einsprueche = db
    .prepare(
      `SELECT id, phase_id, entry_id, typ, gegenstand, beschreibung, eingereicht_von, eingang_ms,
              status, entscheidung, auswirkung, gebuehr_cent, entschieden_ms
       FROM inquiry ORDER BY id`,
    )
    .all()
    .map((zeile) => ({
      id: zeile.id,
      phaseId: zeile.phase_id,
      entryId: eintrag(zeile.entry_id),
      typ: zeile.typ,
      gegenstand: zeile.gegenstand,
      beschreibung: zeile.beschreibung,
      eingereichtVon: zeile.eingereicht_von ?? '',
      eingangMs: zeile.eingang_ms,
      status: zeile.status,
      entscheidung: eintrag(zeile.entscheidung),
      auswirkung: eintrag(zeile.auswirkung),
      gebuehrCent: eintrag(zeile.gebuehr_cent),
      entschiedenMs: eintrag(zeile.entschieden_ms),
    }));

  const ausgabe = db
    .prepare('SELECT verein, pass_da, bezahlt, pfand, zurueck FROM club_check ORDER BY verein')
    .all()
    .map((zeile) => ({
      verein: zeile.verein,
      passDa: Number(zeile.pass_da) === 1,
      bezahlt: Number(zeile.bezahlt) === 1,
      pfand: Number(zeile.pfand) === 1,
      zurueck: Number(zeile.zurueck) === 1,
    }));

  const verzoegerung = db.prepare("SELECT value FROM race_setting WHERE key = 'verzoegerung_s'").get();
  const version = db.prepare('SELECT MAX(id) AS version FROM audit_log').get();

  return {
    serverZeit: Date.now(),
    version: version && version.version ? Number(version.version) : 0,
    verzoegerungS: verzoegerung ? Number(verzoegerung.value) : 0,
    fristMinuten: Math.round(fristMillisekunden(regelprofilVon(db)) / 60000),
    landesverbandPflicht: landesverbandPflicht(regelprofilVon(db)),
    phasen: phasen.map((zeile) => ({
      phaseId: zeile.phase_id,
      status: zeile.status,
      kontrolle:
        zeile.kontrolle_ms === null || zeile.kontrolle_ms === undefined
          ? null
          : {
              von1: zeile.kontrolle_von1,
              landesverband1: zeile.kontrolle_lv1 ?? '',
              von2: zeile.kontrolle_von2,
              landesverband2: zeile.kontrolle_lv2 ?? '',
              ms: Number(zeile.kontrolle_ms),
            },
      fristEndeMs: eintrag(zeile.frist_ende_ms) === null ? null : Number(zeile.frist_ende_ms),
    })),
    laeufe: [...laeufe.values()],
    einsprueche,
    ausgabe,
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

/** Setzt den Status und löscht dabei eine vorhandene Kontrolle samt Frist. */
function statusSetzen(db, phaseId, status) {
  db.prepare(
    `INSERT INTO phase_state (phase_id, status) VALUES (?, ?)
     ON CONFLICT (phase_id) DO UPDATE SET
       status = excluded.status,
       kontrolle_von1 = NULL, kontrolle_lv1 = NULL, kontrolle_von2 = NULL, kontrolle_lv2 = NULL,
       kontrolle_ms = NULL, frist_ende_ms = NULL`,
  ).run(phaseId, status);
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
 * Prüft, dass der Starter in der Startliste steht und die Phase nicht offiziell gesperrt ist.
 * Ändert sich ein Ergebnis nach der Kontrolle, verfällt die Kontrolle: Die Phase wird wieder vorläufig,
 * die Frist beginnt erst nach einer neuen Kontrolle.
 */
function starterPruefen(db, phaseId, entryId, ts, geraet) {
  const status = phasenStatus(db, phaseId);
  const platz = db.prepare('SELECT 1 AS vorhanden FROM start_slot WHERE phase_id = ? AND entry_id = ?').get(phaseId, entryId);
  if (!platz) throw new HttpError(404, 'Der Starter steht nicht in der Startliste dieser Phase');
  if (status === 'offiziell') {
    throw new HttpError(409, 'Die Phase ist offiziell und gesperrt. Zum Ändern muss sie zuerst wieder geöffnet werden.');
  }
  if (status === 'kontrolliert') {
    statusSetzen(db, phaseId, 'vorlaeufig');
    protokollieren(db, ts, geraet, 'kontrolle_verfallen', { phaseId, grund: 'Ergebnis nach der Kontrolle geändert' });
  }
  return status;
}

function laufAnlegen(db, phaseId, entryId, ts) {
  db.prepare('INSERT OR IGNORE INTO run (phase_id, entry_id, updated_at) VALUES (?, ?, ?)').run(phaseId, entryId, ts);
}

function uhrzeitText(ms) {
  return new Date(ms).toLocaleTimeString('de-DE');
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
          const status = starterPruefen(db, daten.phaseId, daten.entryId, ts, device);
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
          starterPruefen(db, daten.phaseId, daten.entryId, ts, device);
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
          starterPruefen(db, daten.phaseId, daten.entryId, ts, device);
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
          starterPruefen(db, daten.phaseId, daten.entryId, ts, device);
          const strecke = db.prepare('SELECT tore FROM course WHERE id = 1').get();
          const tore = strecke && strecke.tore !== null && strecke.tore !== undefined ? Number(strecke.tore) : null;
          for (const tor of Object.keys(daten.werte)) {
            if (tore !== null && Number(tor) > tore) {
              throw new HttpError(400, `Tor ${tor} gibt es nicht, die Strecke hat ${tore} Tore`);
            }
          }
          laufAnlegen(db, daten.phaseId, daten.entryId, ts);
          const vorhanden = db.prepare(
            'SELECT wert, device, konflikt FROM penalty WHERE phase_id = ? AND entry_id = ? AND tor_nr = ?',
          );
          const eintragen = db.prepare(
            `INSERT INTO penalty (phase_id, entry_id, tor_nr, wert, device, ts, konflikt) VALUES (?, ?, ?, ?, ?, ?, ?)
             ON CONFLICT (phase_id, entry_id, tor_nr) DO UPDATE SET
               wert = excluded.wert, device = excluded.device, ts = excluded.ts, konflikt = excluded.konflikt`,
          );
          const loeschen = db.prepare('DELETE FROM penalty WHERE phase_id = ? AND entry_id = ? AND tor_nr = ?');
          const neueKonflikte = [];
          for (const [tor, wert] of Object.entries(daten.werte)) {
            if (wert === null) {
              loeschen.run(daten.phaseId, daten.entryId, Number(tor));
              continue;
            }
            // Widerspricht ein anderes Gerät einem vorhandenen Wert, wird das nicht still überschrieben,
            // sondern als Konflikt markiert und muss vor der Kontrolle geklärt werden.
            const alt = vorhanden.get(daten.phaseId, daten.entryId, Number(tor));
            const widerspruch = !!alt && alt.device !== device && Number(alt.wert) !== wert;
            const konflikt = widerspruch || (!!alt && Number(alt.konflikt) === 1) ? 1 : 0;
            if (widerspruch) neueKonflikte.push(Number(tor));
            eintragen.run(daten.phaseId, daten.entryId, Number(tor), wert, device, ts, konflikt);
          }
          protokollieren(db, ts, device, 'strafe', {
            phaseId: daten.phaseId,
            entryId: daten.entryId,
            werte: daten.werte,
            konflikte: neueKonflikte,
          });
          break;
        }

        case 'konflikt': {
          starterPruefen(db, daten.phaseId, daten.entryId, ts, device);
          const strecke = db.prepare('SELECT tore FROM course WHERE id = 1').get();
          if (strecke && strecke.tore !== null && strecke.tore !== undefined && daten.torNr > Number(strecke.tore)) {
            throw new HttpError(400, `Tor ${daten.torNr} gibt es nicht, die Strecke hat ${strecke.tore} Tore`);
          }
          laufAnlegen(db, daten.phaseId, daten.entryId, ts);
          db.prepare(
            `INSERT INTO penalty (phase_id, entry_id, tor_nr, wert, device, ts, konflikt) VALUES (?, ?, ?, ?, ?, ?, 0)
             ON CONFLICT (phase_id, entry_id, tor_nr) DO UPDATE SET
               wert = excluded.wert, device = excluded.device, ts = excluded.ts, konflikt = 0`,
          ).run(daten.phaseId, daten.entryId, daten.torNr, daten.wert, device, ts);
          protokollieren(db, ts, device, 'konflikt_geklaert', {
            phaseId: daten.phaseId,
            entryId: daten.entryId,
            torNr: daten.torNr,
            wert: daten.wert,
          });
          break;
        }

        case 'ausgabe': {
          db.prepare('INSERT OR IGNORE INTO club_check (verein) VALUES (?)').run(daten.verein);
          // Feldnamen kommen aus einer festen Liste (siehe validate.js), nie direkt vom Browser.
          db.prepare(`UPDATE club_check SET ${daten.feld} = ? WHERE verein = ?`).run(daten.wert ? 1 : 0, daten.verein);
          protokollieren(db, ts, device, 'ausgabe', { verein: daten.verein, feld: daten.feld, wert: daten.wert });
          break;
        }

        case 'irm': {
          starterPruefen(db, daten.phaseId, daten.entryId, ts, device);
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
          if (alt === 'offiziell' && daten.grund.trim() === '') {
            throw new HttpError(409, 'Zum Wiederöffnen einer offiziellen Phase ist ein Grund nötig');
          }
          if (alt === 'kontrolliert' && daten.status !== 'vorlaeufig') {
            throw new HttpError(409, 'Eine kontrollierte Phase kann nur auf vorläufig zurückgesetzt werden');
          }
          if (alt === 'offiziell' && daten.status !== 'vorlaeufig') {
            throw new HttpError(409, 'Eine offizielle Phase kann nur auf vorläufig zurückgesetzt werden');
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

        case 'kontrolle': {
          const alt = phasenStatus(db, daten.phaseId);
          if (alt !== 'vorlaeufig') {
            throw new HttpError(409, 'Die Kontrolle ist nur für eine vorläufige Phase möglich');
          }
          const konflikte = db
            .prepare('SELECT COUNT(*) AS anzahl FROM penalty WHERE phase_id = ? AND konflikt = 1')
            .get(daten.phaseId);
          if (Number(konflikte.anzahl) > 0) {
            throw new HttpError(409, `Es gibt ${konflikte.anzahl} widersprüchliche Strafeingaben. Sie müssen vor der Kontrolle geklärt werden.`);
          }
          const [k1, k2] = [daten.kontrolleur1, daten.kontrolleur2];
          if (k1.name.toLowerCase() === k2.name.toLowerCase()) {
            throw new HttpError(409, 'Die Kontrolle braucht zwei verschiedene Kampfrichter');
          }
          const profil = regelprofilVon(db);
          if (landesverbandPflicht(profil)) {
            if (k1.landesverband === '' || k2.landesverband === '') {
              throw new HttpError(409, 'Bei DKV-Veranstaltungen ist der Landesverband beider Kampfrichter anzugeben');
            }
            if (k1.landesverband.toLowerCase() === k2.landesverband.toLowerCase()) {
              throw new HttpError(409, 'Die beiden Kampfrichter müssen aus verschiedenen Landesverbänden kommen');
            }
          }
          const fristEnde = ts + fristMillisekunden(profil);
          db.prepare(
            `INSERT INTO phase_state (phase_id, status, kontrolle_von1, kontrolle_lv1, kontrolle_von2, kontrolle_lv2, kontrolle_ms, frist_ende_ms)
             VALUES (?, 'kontrolliert', ?, ?, ?, ?, ?, ?)
             ON CONFLICT (phase_id) DO UPDATE SET
               status = 'kontrolliert',
               kontrolle_von1 = excluded.kontrolle_von1, kontrolle_lv1 = excluded.kontrolle_lv1,
               kontrolle_von2 = excluded.kontrolle_von2, kontrolle_lv2 = excluded.kontrolle_lv2,
               kontrolle_ms = excluded.kontrolle_ms, frist_ende_ms = excluded.frist_ende_ms`,
          ).run(daten.phaseId, k1.name, k1.landesverband, k2.name, k2.landesverband, ts, fristEnde);
          protokollieren(db, ts, device, 'kontrolle', { phaseId: daten.phaseId, k1, k2, fristEndeMs: fristEnde });
          break;
        }

        case 'folgeliste': {
          const phase = db.prepare('SELECT id, class_key, art FROM phase WHERE id = ?').get(daten.phaseId);
          if (!phase) throw new HttpError(404, 'Phase nicht gefunden');
          if (phase.art === 'lauf') {
            throw new HttpError(409, 'Die Startlisten der Vorrunde entstehen im Wizard');
          }
          if (phasenStatus(db, daten.phaseId) !== 'geplant') {
            throw new HttpError(409, 'Die Startliste lässt sich nur vor dem ersten Start erzeugen');
          }
          const laeufe = db.prepare('SELECT COUNT(*) AS anzahl FROM run WHERE phase_id = ?').get(daten.phaseId);
          if (Number(laeufe.anzahl) > 0) {
            throw new HttpError(409, 'In dieser Phase gibt es schon Zeiten oder Strafen');
          }

          // Vorphasen: Hoffnungslauf aus den Läufen, Halbfinale aus Läufen und Hoffnungslauf,
          // Finale aus dem Halbfinale (ohne Halbfinale aus den Läufen)
          const arten = (liste) => db
            .prepare(`SELECT id FROM phase WHERE class_key = ? AND art IN (${liste.map(() => '?').join(', ')})`)
            .all(phase.class_key, ...liste);
          let quellen;
          if (phase.art === 'hoffnungslauf') quellen = arten(['lauf']);
          else if (phase.art === 'halbfinale') quellen = arten(['lauf', 'hoffnungslauf']);
          else quellen = arten(['halbfinale']).length > 0 ? arten(['halbfinale']) : arten(['lauf']);
          if (quellen.length === 0) throw new HttpError(409, 'Es gibt keine Vorphase');
          for (const quelle of quellen) {
            if (STATUS_REIHENFOLGE.indexOf(phasenStatus(db, quelle.id)) < STATUS_REIHENFOLGE.indexOf('vorlaeufig')) {
              throw new HttpError(409, 'Die Vorphase muss mindestens vorläufig sein');
            }
          }

          const nummer = db.prepare('SELECT startnr FROM start_slot WHERE entry_id = ? LIMIT 1');
          const klasseVon = db.prepare('SELECT class_key FROM entry WHERE id = ?');
          const plaetze = daten.eintraege.map((entryId, index) => {
            const meldung = klasseVon.get(entryId);
            if (!meldung || meldung.class_key !== phase.class_key) {
              throw new HttpError(400, 'Ein Starter gehört nicht zur Klasse dieser Phase');
            }
            const zeile = nummer.get(entryId);
            if (!zeile) throw new HttpError(409, 'Ein Starter hat noch keine Startnummer');
            return { entryId, position: index + 1, startnr: Number(zeile.startnr) };
          });

          db.prepare('DELETE FROM start_slot WHERE phase_id = ?').run(daten.phaseId);
          const einfuegen = db.prepare('INSERT INTO start_slot (phase_id, position, entry_id, startnr) VALUES (?, ?, ?, ?)');
          for (const platz of plaetze) einfuegen.run(daten.phaseId, platz.position, platz.entryId, platz.startnr);
          protokollieren(db, ts, device, 'folgeliste', { phaseId: daten.phaseId, anzahl: plaetze.length });
          break;
        }

        case 'offiziell': {
          const alt = phasenStatus(db, daten.phaseId);
          if (alt !== 'kontrolliert') {
            throw new HttpError(409, 'Offiziell kann nur eine kontrollierte Phase werden');
          }
          const offen = db
            .prepare("SELECT COUNT(*) AS anzahl FROM inquiry WHERE phase_id = ? AND status = 'offen'")
            .get(daten.phaseId);
          if (Number(offen.anzahl) > 0) {
            throw new HttpError(409, `Es sind noch ${offen.anzahl} Einsprüche offen`);
          }
          const frist = db.prepare('SELECT frist_ende_ms FROM phase_state WHERE phase_id = ?').get(daten.phaseId);
          if (frist && frist.frist_ende_ms !== null && ts < Number(frist.frist_ende_ms)) {
            throw new HttpError(409, `Die Einspruchsfrist läuft noch bis ${uhrzeitText(Number(frist.frist_ende_ms))}`);
          }
          db.prepare("UPDATE phase_state SET status = 'offiziell' WHERE phase_id = ?").run(daten.phaseId);
          protokollieren(db, ts, device, 'offiziell', { phaseId: daten.phaseId });
          break;
        }

        case 'einspruch': {
          const status = phasenStatus(db, daten.phaseId);
          if (status !== 'vorlaeufig' && status !== 'kontrolliert') {
            throw new HttpError(409, 'Einsprüche sind nur bei vorläufigen oder kontrollierten Ergebnissen möglich');
          }
          if (status === 'kontrolliert') {
            const frist = db.prepare('SELECT frist_ende_ms FROM phase_state WHERE phase_id = ?').get(daten.phaseId);
            if (frist && frist.frist_ende_ms !== null && ts > Number(frist.frist_ende_ms)) {
              throw new HttpError(409, 'Die Einspruchsfrist ist abgelaufen');
            }
          }
          if (daten.entryId !== null) {
            const platz = db
              .prepare('SELECT 1 AS vorhanden FROM start_slot WHERE phase_id = ? AND entry_id = ?')
              .get(daten.phaseId, daten.entryId);
            if (!platz) throw new HttpError(404, 'Der Starter steht nicht in der Startliste dieser Phase');
          }
          const ergebnis = db
            .prepare(
              `INSERT INTO inquiry (phase_id, entry_id, typ, gegenstand, beschreibung, eingereicht_von, eingang_ms, status)
               VALUES (?, ?, ?, ?, ?, ?, ?, 'offen')`,
            )
            .run(daten.phaseId, daten.entryId, daten.typ, daten.gegenstand, daten.beschreibung, daten.eingereichtVon, ts);
          protokollieren(db, ts, device, 'einspruch', {
            inquiryId: Number(ergebnis.lastInsertRowid),
            phaseId: daten.phaseId,
            entryId: daten.entryId,
            typ: daten.typ,
            gegenstand: daten.gegenstand,
          });
          break;
        }

        case 'entscheidung': {
          const zeile = db.prepare('SELECT status FROM inquiry WHERE id = ?').get(daten.inquiryId);
          if (!zeile) throw new HttpError(404, 'Einspruch nicht gefunden');
          if (zeile.status !== 'offen') throw new HttpError(409, 'Dieser Einspruch ist schon entschieden');
          db.prepare(
            `UPDATE inquiry SET status = 'entschieden', entscheidung = ?, auswirkung = ?, gebuehr_cent = ?, entschieden_ms = ?
             WHERE id = ?`,
          ).run(daten.entscheidung, daten.auswirkung, daten.gebuehrCent, ts, daten.inquiryId);
          protokollieren(db, ts, device, 'entscheidung', {
            inquiryId: daten.inquiryId,
            auswirkung: daten.auswirkung,
            gebuehrCent: daten.gebuehrCent,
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
