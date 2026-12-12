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

function mitEvent(id, fn) {
  const db = oeffnen(id);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}

/**
 * Schreibt das ganze Dokument in die normalisierten Tabellen.
 * Alles in einer Transaktion: entweder ist der neue Stand komplett da oder der alte bleibt.
 */
export function speichern(dokument) {
  mitEvent(dokument.id, (db) => {
    inTransaktion(db, () => {
      db.exec(`
        DELETE FROM start_slot;
        DELETE FROM start_list_run;
        DELETE FROM entry_member;
        DELETE FROM entry;
        DELETE FROM athlete;
        DELETE FROM club;
        DELETE FROM phase;
        DELETE FROM boat_class_selected;
        DELETE FROM age_class_selected;
        DELETE FROM course;
        DELETE FROM event;
      `);

      const saisonjahr = Number.parseInt(dokument.von.slice(0, 4), 10);
      db.prepare(
        'INSERT INTO event (id, titel, ort, von, bis, regelprofil, status, saisonjahr) VALUES (1, ?, ?, ?, ?, ?, ?, ?)',
      ).run(
        dokument.titel,
        dokument.ort,
        dokument.von,
        dokument.bis,
        dokument.regelprofil,
        dokument.status,
        Number.isNaN(saisonjahr) ? null : saisonjahr,
      );

      const s = dokument.strecke;
      db.prepare(
        'INSERT INTO course (id, tore, aufwaerts, laenge_m, zielabstand_m) VALUES (1, ?, ?, ?, ?)',
      ).run(s.tore, s.aufwaerts, s.laenge, s.zielabstand);

      const bootEinfuegen = db.prepare('INSERT OR IGNORE INTO boat_class_selected (boat_class) VALUES (?)');
      for (const boot of dokument.klassen.boote) bootEinfuegen.run(boot);
      const alterEinfuegen = db.prepare('INSERT OR IGNORE INTO age_class_selected (age_class) VALUES (?)');
      for (const alter of dokument.klassen.alter) alterEinfuegen.run(alter);

      const phasenEinfuegen = db.prepare(
        'INSERT INTO phase (id, class_key, name, datum, startzeit, intervall_s, sort_order) VALUES (?, ?, ?, ?, ?, ?, ?)',
      );
      dokument.zeitplan.forEach((phase, index) => {
        phasenEinfuegen.run(phase.id, phase.klasse, phase.name, phase.datum, phase.startzeit, phase.intervallS, index);
      });

      const vereine = new Map();
      const vereinEinfuegen = db.prepare('INSERT INTO club (name) VALUES (?)');
      const athleten = new Map();
      const athletEinfuegen = db.prepare(
        'INSERT INTO athlete (familienname, vorname, geburtsjahr) VALUES (?, ?, ?)',
      );
      const meldungEinfuegen = db.prepare(
        'INSERT INTO entry (id, class_key, club_id, sort_order) VALUES (?, ?, ?, ?)',
      );
      const mitgliedEinfuegen = db.prepare(
        'INSERT INTO entry_member (entry_id, position, athlete_id) VALUES (?, 1, ?)',
      );

      dokument.meldungen.forEach((meldung, index) => {
        let vereinId = vereine.get(meldung.verein);
        if (vereinId === undefined) {
          vereinId = Number(vereinEinfuegen.run(meldung.verein).lastInsertRowid);
          vereine.set(meldung.verein, vereinId);
        }

        const athletSchluessel = JSON.stringify([meldung.name, meldung.vorname, meldung.geburtsjahr]);
        let athletId = athleten.get(athletSchluessel);
        if (athletId === undefined) {
          athletId = Number(athletEinfuegen.run(meldung.name, meldung.vorname, meldung.geburtsjahr).lastInsertRowid);
          athleten.set(athletSchluessel, athletId);
        }

        meldungEinfuegen.run(meldung.id, meldung.klasse, vereinId, index);
        mitgliedEinfuegen.run(meldung.id, athletId);
      });

      if (dokument.startlisten) {
        const l = dokument.startlisten;
        db.prepare('INSERT INTO start_list_run (id, strategie, seed, erzeugt_am, signatur) VALUES (1, ?, ?, ?, ?)').run(
          l.strategie,
          l.seed,
          l.erzeugtAm,
          l.signatur,
        );

        const phasenIds = new Set(dokument.zeitplan.map((phase) => phase.id));
        const meldungIds = new Set(dokument.meldungen.map((meldung) => meldung.id));
        const platzEinfuegen = db.prepare(
          'INSERT INTO start_slot (phase_id, position, entry_id, startnr) VALUES (?, ?, ?, ?)',
        );
        for (const liste of l.listen) {
          if (!phasenIds.has(liste.phaseId)) continue;
          for (const eintrag of liste.eintraege) {
            // Veraltete Startlisten können auf gelöschte Meldungen zeigen. Diese Plätze entfallen.
            if (!meldungIds.has(eintrag.meldungId)) continue;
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

    const event = db.prepare('SELECT titel, ort, von, bis, regelprofil, status FROM event WHERE id = 1').get();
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

    const meldungen = db
      .prepare(
        `SELECT e.id, a.familienname, a.vorname, a.geburtsjahr, v.name AS verein, e.class_key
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
      }));

    const phasen = db
      .prepare('SELECT id, class_key, name, datum, startzeit, intervall_s FROM phase ORDER BY sort_order')
      .all();
    const zeitplan = phasen.map((zeile) => ({
      id: zeile.id,
      klasse: zeile.class_key,
      name: zeile.name,
      datum: zeile.datum,
      startzeit: zeile.startzeit,
      intervallS: zeile.intervall_s ?? null,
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
      strecke: {
        tore: strecke?.tore ?? null,
        aufwaerts: strecke?.aufwaerts ?? null,
        laenge: strecke?.laenge_m ?? null,
        zielabstand: strecke?.zielabstand_m ?? null,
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
