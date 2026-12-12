/**
 * Datenbankschemas. Jede Änderung kommt als neuer Eintrag ans Ende der Liste.
 * Die Nummer der Version steht in der Datei (PRAGMA user_version) und wird beim Öffnen geprüft.
 */

export const LIBRARY_MIGRATIONS = [
  `
  CREATE TABLE competition (
    id          TEXT PRIMARY KEY,
    titel       TEXT NOT NULL,
    ort         TEXT NOT NULL,
    von         TEXT NOT NULL,
    bis         TEXT NOT NULL,
    regelprofil TEXT,
    status      TEXT NOT NULL CHECK (status IN ('entwurf', 'geplant', 'aktiv', 'abgeschlossen')),
    created_at  TEXT NOT NULL,
    updated_at  TEXT NOT NULL
  );
  `,
];

export const EVENT_MIGRATIONS = [
  `
  CREATE TABLE event (
    id          INTEGER PRIMARY KEY CHECK (id = 1),
    titel       TEXT NOT NULL,
    ort         TEXT NOT NULL,
    von         TEXT NOT NULL,
    bis         TEXT NOT NULL,
    regelprofil TEXT,
    status      TEXT NOT NULL CHECK (status IN ('entwurf', 'geplant', 'aktiv', 'abgeschlossen')),
    saisonjahr  INTEGER
  );

  CREATE TABLE course (
    id            INTEGER PRIMARY KEY CHECK (id = 1),
    tore          INTEGER,
    aufwaerts     INTEGER,
    laenge_m      INTEGER,
    zielabstand_m INTEGER
  );

  CREATE TABLE boat_class_selected (
    boat_class TEXT PRIMARY KEY
  );

  CREATE TABLE age_class_selected (
    age_class TEXT PRIMARY KEY
  );

  CREATE TABLE club (
    id   INTEGER PRIMARY KEY AUTOINCREMENT,
    name TEXT NOT NULL UNIQUE
  );

  CREATE TABLE athlete (
    id           INTEGER PRIMARY KEY AUTOINCREMENT,
    familienname TEXT NOT NULL,
    vorname      TEXT NOT NULL,
    geburtsjahr  INTEGER NOT NULL,
    UNIQUE (familienname, vorname, geburtsjahr)
  );

  CREATE TABLE entry (
    id         TEXT PRIMARY KEY,
    class_key  TEXT NOT NULL,
    club_id    INTEGER NOT NULL REFERENCES club (id),
    sort_order INTEGER NOT NULL
  );

  CREATE TABLE entry_member (
    entry_id   TEXT NOT NULL REFERENCES entry (id) ON DELETE CASCADE,
    position   INTEGER NOT NULL,
    athlete_id INTEGER NOT NULL REFERENCES athlete (id),
    PRIMARY KEY (entry_id, position)
  );

  CREATE TABLE phase (
    id         TEXT PRIMARY KEY,
    class_key  TEXT NOT NULL,
    name       TEXT NOT NULL,
    datum      TEXT NOT NULL,
    startzeit  TEXT NOT NULL,
    intervall_s INTEGER,
    sort_order INTEGER NOT NULL
  );

  CREATE TABLE start_list_run (
    id         INTEGER PRIMARY KEY CHECK (id = 1),
    strategie  TEXT NOT NULL CHECK (strategie IN ('los', 'meldung')),
    seed       INTEGER NOT NULL,
    erzeugt_am TEXT NOT NULL,
    signatur   TEXT NOT NULL
  );

  CREATE TABLE start_slot (
    phase_id TEXT NOT NULL REFERENCES phase (id) ON DELETE CASCADE,
    position INTEGER NOT NULL,
    entry_id TEXT NOT NULL REFERENCES entry (id) ON DELETE CASCADE,
    startnr  INTEGER NOT NULL,
    PRIMARY KEY (phase_id, position)
  );
  `,
];

/** Bringt eine Datenbank auf den neuesten Stand. */
export function migrate(db, migrations) {
  let version = Number(db.prepare('PRAGMA user_version').get().user_version);

  while (version < migrations.length) {
    db.exec('BEGIN');
    try {
      db.exec(migrations[version]);
      version += 1;
      db.exec(`PRAGMA user_version = ${version}`);
      db.exec('COMMIT');
    } catch (fehler) {
      db.exec('ROLLBACK');
      throw fehler;
    }
  }
}
