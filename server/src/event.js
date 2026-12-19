import { existsSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { inTransaktion, mitDatenbank, openDatabase } from './db.js';
import { EVENTS_DIR } from './paths.js';
import { EVENT_MIGRATIONS, migrate } from './schema.js';

export function eventDatei(id) {
  return join(EVENTS_DIR, `${id}.sqlite`);
}

export function existiert(id) {
  return existsSync(eventDatei(id));
}

function oeffnen(id) {
  const db = openDatabase(eventDatei(id));
  try {
    migrate(db, EVENT_MIGRATIONS);
  } catch (fehler) {
    db.close();
    throw fehler;
  }
  return db;
}

export function mitEvent(id, fn) {
  const db = oeffnen(id);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

/**
 * Schreibt das Dokument des Wizards in die normalisierten Tabellen.
 * Alles in einer Transaktion: entweder ist der neue Stand komplett da oder der alte bleibt.
 *
 * Wichtig für den Rennbetrieb: Meldungen und Phasen werden nur abgeglichen (neu, geändert, gelöscht),
 * nicht komplett ersetzt. So bleiben Zeiten und Strafen erhalten, wenn jemand den Wizard noch einmal öffnet.
 */
export function speichern(dokument) {
  mitEvent(dokument.id, (db) => {
    inTransaktion(db, () => {
      const saisonjahr = Number.parseInt(dokument.von.slice(0, 4), 10);
      db.prepare(
        `INSERT INTO event (id, titel, ort, von, bis, regelprofil, status, saisonjahr, meldeschluss)
         VALUES (1, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           titel = excluded.titel, ort = excluded.ort, von = excluded.von, bis = excluded.bis,
           regelprofil = excluded.regelprofil, status = excluded.status, saisonjahr = excluded.saisonjahr,
           meldeschluss = excluded.meldeschluss`,
      ).run(
        dokument.titel,
        dokument.ort,
        dokument.von,
        dokument.bis,
        dokument.regelprofil,
        dokument.status,
        Number.isNaN(saisonjahr) ? null : saisonjahr,
        dokument.meldeschluss === '' ? null : dokument.meldeschluss,
      );

      const s = dokument.strecke;
      db.prepare(
        `INSERT INTO course (id, tore, aufwaerts, laenge_m, zielabstand_m) VALUES (1, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           tore = excluded.tore, aufwaerts = excluded.aufwaerts,
           laenge_m = excluded.laenge_m, zielabstand_m = excluded.zielabstand_m`,
      ).run(s.tore, s.aufwaerts, s.laenge, s.zielabstand);

      db.exec('DELETE FROM boat_class_selected; DELETE FROM age_class_selected; DELETE FROM course_gate; DELETE FROM course_sector;');
      const torEinfuegen = db.prepare('INSERT INTO course_gate (tor_nr, richtung) VALUES (?, ?)');
      s.richtungen.forEach((richtung, index) => torEinfuegen.run(index + 1, richtung));
      const sektorEinfuegen = db.prepare('INSERT INTO course_sector (ende_tor) VALUES (?)');
      for (const ende of s.sektoren) sektorEinfuegen.run(ende);
      const bootEinfuegen = db.prepare('INSERT OR IGNORE INTO boat_class_selected (boat_class) VALUES (?)');
      for (const boot of dokument.klassen.boote) bootEinfuegen.run(boot);
      const alterEinfuegen = db.prepare('INSERT OR IGNORE INTO age_class_selected (age_class) VALUES (?)');
      for (const alter of dokument.klassen.alter) alterEinfuegen.run(alter);

      // Phasen abgleichen
      const phasenEinfuegen = db.prepare(
        `INSERT INTO phase (id, class_key, name, datum, startzeit, intervall_s, sort_order, art, qualifikanten)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           class_key = excluded.class_key, name = excluded.name, datum = excluded.datum,
           startzeit = excluded.startzeit, intervall_s = excluded.intervall_s, sort_order = excluded.sort_order,
           art = excluded.art, qualifikanten = excluded.qualifikanten`,
      );
      dokument.zeitplan.forEach((phase, index) => {
        phasenEinfuegen.run(
          phase.id,
          phase.klasse,
          phase.name,
          phase.datum,
          phase.startzeit,
          phase.intervallS,
          index,
          phase.art,
          phase.qualifikanten,
        );
      });
      const neuePhasen = new Set(dokument.zeitplan.map((phase) => phase.id));
      for (const zeile of db.prepare('SELECT id FROM phase').all()) {
        if (!neuePhasen.has(zeile.id)) db.prepare('DELETE FROM phase WHERE id = ?').run(zeile.id);
      }

      // Meldungen abgleichen
      const vereinEinfuegen = db.prepare('INSERT INTO club (name) VALUES (?) ON CONFLICT (name) DO NOTHING');
      const vereinSuchen = db.prepare('SELECT id FROM club WHERE name = ?');
      const athletEinfuegen = db.prepare(
        `INSERT INTO athlete (familienname, vorname, geburtsjahr) VALUES (?, ?, ?)
         ON CONFLICT (familienname, vorname, geburtsjahr) DO NOTHING`,
      );
      const athletSuchen = db.prepare(
        'SELECT id FROM athlete WHERE familienname = ? AND vorname = ? AND geburtsjahr = ?',
      );
      const meldungEinfuegen = db.prepare(
        `INSERT INTO entry (id, class_key, club_id, sort_order, status) VALUES (?, ?, ?, ?, ?)
         ON CONFLICT (id) DO UPDATE SET
           class_key = excluded.class_key, club_id = excluded.club_id, sort_order = excluded.sort_order,
           status = excluded.status`,
      );
      const mitgliederLoeschen = db.prepare('DELETE FROM entry_member WHERE entry_id = ?');
      const mitgliedEinfuegen = db.prepare(
        'INSERT INTO entry_member (entry_id, position, athlete_id) VALUES (?, 1, ?)',
      );

      dokument.meldungen.forEach((meldung, index) => {
        vereinEinfuegen.run(meldung.verein);
        const vereinId = Number(vereinSuchen.get(meldung.verein).id);
        athletEinfuegen.run(meldung.name, meldung.vorname, meldung.geburtsjahr);
        const athletId = Number(athletSuchen.get(meldung.name, meldung.vorname, meldung.geburtsjahr).id);

        meldungEinfuegen.run(meldung.id, meldung.klasse, vereinId, index, meldung.status);
        mitgliederLoeschen.run(meldung.id);
        mitgliedEinfuegen.run(meldung.id, athletId);
      });
      const neueMeldungen = new Set(dokument.meldungen.map((meldung) => meldung.id));
      for (const zeile of db.prepare('SELECT id FROM entry').all()) {
        if (!neueMeldungen.has(zeile.id)) db.prepare('DELETE FROM entry WHERE id = ?').run(zeile.id);
      }
      db.exec(`
        DELETE FROM athlete WHERE id NOT IN (SELECT athlete_id FROM entry_member);
        DELETE FROM club WHERE id NOT IN (SELECT club_id FROM entry);
      `);

      // Startlisten der Vorrunde kommen aus dem Wizard und werden neu geschrieben. Die Listen von Halbfinale
      // und Finale entstehen erst im Rennbetrieb aus dem Ergebnis der Vorphase und bleiben unberührt.
      db.exec("DELETE FROM start_slot WHERE phase_id IN (SELECT id FROM phase WHERE art = 'lauf'); DELETE FROM start_list_run;");
      const vorrunde = new Set(dokument.zeitplan.filter((phase) => phase.art === 'lauf').map((phase) => phase.id));
      if (dokument.startlisten) {
        const l = dokument.startlisten;
        db.prepare('INSERT INTO start_list_run (id, strategie, seed, erzeugt_am, signatur) VALUES (1, ?, ?, ?, ?)').run(
          l.strategie,
          l.seed,
          l.erzeugtAm,
          l.signatur,
        );

        const platzEinfuegen = db.prepare(
          'INSERT INTO start_slot (phase_id, position, entry_id, startnr) VALUES (?, ?, ?, ?)',
        );
        for (const liste of l.listen) {
          if (!vorrunde.has(liste.phaseId)) continue;
          for (const eintrag of liste.eintraege) {
            // Veraltete Startlisten können auf gelöschte Meldungen zeigen. Diese Plätze entfallen.
            if (!neueMeldungen.has(eintrag.meldungId)) continue;
            platzEinfuegen.run(liste.phaseId, eintrag.position, eintrag.meldungId, eintrag.startnr);
          }
        }
      }
    });
  });
}

/** Baut aus den Tabellen wieder das Dokument, das der Browser kennt. */
export function laden(id) {
  if (!existiert(id)) return null;

  return mitDatenbank(eventDatei(id), (db) => {
    migrate(db, EVENT_MIGRATIONS);

    const event = db.prepare('SELECT titel, ort, von, bis, regelprofil, status, meldeschluss FROM event WHERE id = 1').get();
    if (!event) return null;

    const strecke = db.prepare('SELECT tore, aufwaerts, laenge_m, zielabstand_m FROM course WHERE id = 1').get();
    const boote = db
      .prepare('SELECT boat_class FROM boat_class_selected ORDER BY rowid')
      .all()
      .map((zeile) => zeile.boat_class);
    const alter = db
      .prepare('SELECT age_class FROM age_class_selected ORDER BY rowid')
      .all()
      .map((zeile) => zeile.age_class);

    const richtungen = db
      .prepare('SELECT richtung FROM course_gate ORDER BY tor_nr')
      .all()
      .map((zeile) => zeile.richtung);
    const sektoren = db
      .prepare('SELECT ende_tor FROM course_sector ORDER BY ende_tor')
      .all()
      .map((zeile) => zeile.ende_tor);

    const meldungen = db
      .prepare(
        `SELECT e.id, a.familienname, a.vorname, a.geburtsjahr, v.name AS verein, e.class_key, e.status
         FROM entry e
         JOIN entry_member m ON m.entry_id = e.id AND m.position = 1
         JOIN athlete a ON a.id = m.athlete_id
         JOIN club v ON v.id = e.club_id
         ORDER BY e.sort_order`,
      )
      .all()
      .map((zeile) => ({
        id: zeile.id,
        name: zeile.familienname,
        vorname: zeile.vorname,
        verein: zeile.verein,
        geburtsjahr: zeile.geburtsjahr,
        klasse: zeile.class_key,
        status: zeile.status,
      }));

    const phasen = db
      .prepare('SELECT id, class_key, name, datum, startzeit, intervall_s, art, qualifikanten FROM phase ORDER BY sort_order')
      .all();
    const zeitplan = phasen.map((zeile) => ({
      id: zeile.id,
      klasse: zeile.class_key,
      name: zeile.name,
      datum: zeile.datum,
      startzeit: zeile.startzeit,
      intervallS: zeile.intervall_s ?? null,
      art: zeile.art,
      qualifikanten: zeile.qualifikanten ?? null,
    }));

    let startlisten = null;
    const lauf = db.prepare('SELECT strategie, seed, erzeugt_am, signatur FROM start_list_run WHERE id = 1').get();
    if (lauf) {
      const plaetze = db
        .prepare('SELECT phase_id, position, entry_id, startnr FROM start_slot ORDER BY phase_id, position')
        .all();
      startlisten = {
        strategie: lauf.strategie,
        seed: lauf.seed,
        erzeugtAm: lauf.erzeugt_am,
        signatur: lauf.signatur,
        listen: phasen.map((phase) => ({
          phaseId: phase.id,
          eintraege: plaetze
            .filter((platz) => platz.phase_id === phase.id)
            .map((platz) => ({ meldungId: platz.entry_id, startnr: platz.startnr, position: platz.position })),
        })),
      };
    }

    return {
      id,
      titel: event.titel,
      ort: event.ort,
      von: event.von,
      bis: event.bis,
      regelprofil: event.regelprofil ?? null,
      status: event.status,
      meldeschluss: event.meldeschluss ?? '',
      strecke: {
        tore: strecke?.tore ?? null,
        aufwaerts: strecke?.aufwaerts ?? null,
        laenge: strecke?.laenge_m ?? null,
        zielabstand: strecke?.zielabstand_m ?? null,
        richtungen,
        sektoren,
      },
      klassen: { boote, alter },
      meldungen,
      zeitplan,
      startlisten,
    };
  });
}

/** Löscht die Datei samt WAL-Hilfsdateien. */
export function loeschen(id) {
  for (const endung of ['', '-wal', '-shm']) {
    rmSync(`${eventDatei(id)}${endung}`, { force: true });
  }
}
