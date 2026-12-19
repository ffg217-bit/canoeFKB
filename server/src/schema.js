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
  `
  CREATE TABLE run (
    phase_id    TEXT NOT NULL REFERENCES phase (id) ON DELETE CASCADE,
    entry_id    TEXT NOT NULL REFERENCES entry (id) ON DELETE CASCADE,
    start_ms    INTEGER,
    ziel_ms     INTEGER,
    laufzeit_ms INTEGER,
    irm         TEXT CHECK (irm IS NULL OR irm IN ('DNS', 'DNF', 'DSQ', 'DQB')),
    irm_grund   TEXT,
    updated_at  INTEGER NOT NULL,
    PRIMARY KEY (phase_id, entry_id)
  );

  CREATE TABLE penalty (
    phase_id TEXT NOT NULL,
    entry_id TEXT NOT NULL,
    tor_nr   INTEGER NOT NULL CHECK (tor_nr >= 1),
    wert     INTEGER NOT NULL CHECK (wert IN (0, 2, 50)),
    device   TEXT,
    ts       INTEGER NOT NULL,
    PRIMARY KEY (phase_id, entry_id, tor_nr),
    FOREIGN KEY (phase_id, entry_id) REFERENCES run (phase_id, entry_id) ON DELETE CASCADE
  );

  CREATE TABLE phase_state (
    phase_id TEXT PRIMARY KEY REFERENCES phase (id) ON DELETE CASCADE,
    status   TEXT NOT NULL CHECK (status IN ('geplant', 'laeuft', 'vorlaeufig', 'offiziell'))
  );

  CREATE TABLE race_setting (
    key   TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE audit_log (
    id      INTEGER PRIMARY KEY AUTOINCREMENT,
    ts      INTEGER NOT NULL,
    device  TEXT,
    aktion  TEXT NOT NULL,
    details TEXT
  );
  `,
  `
  CREATE TABLE phase_state_neu (
    phase_id       TEXT PRIMARY KEY REFERENCES phase (id) ON DELETE CASCADE,
    status         TEXT NOT NULL CHECK (status IN ('geplant', 'laeuft', 'vorlaeufig', 'kontrolliert', 'offiziell')),
    kontrolle_von1 TEXT,
    kontrolle_lv1  TEXT,
    kontrolle_von2 TEXT,
    kontrolle_lv2  TEXT,
    kontrolle_ms   INTEGER,
    frist_ende_ms  INTEGER
  );

  INSERT INTO phase_state_neu (phase_id, status) SELECT phase_id, status FROM phase_state;
  DROP TABLE phase_state;
  ALTER TABLE phase_state_neu RENAME TO phase_state;

  CREATE TABLE inquiry (
    id              INTEGER PRIMARY KEY AUTOINCREMENT,
    phase_id        TEXT NOT NULL REFERENCES phase (id) ON DELETE CASCADE,
    entry_id        TEXT REFERENCES entry (id) ON DELETE SET NULL,
    typ             TEXT NOT NULL CHECK (typ IN ('einspruch', 'protest', 'berufung')),
    gegenstand      TEXT NOT NULL CHECK (gegenstand IN ('wertung', 'fahrzeit', 'nachstart', 'sonstiges')),
    beschreibung    TEXT NOT NULL,
    eingereicht_von TEXT,
    eingang_ms      INTEGER NOT NULL,
    status          TEXT NOT NULL CHECK (status IN ('offen', 'entschieden')),
    entscheidung    TEXT,
    auswirkung      TEXT CHECK (auswirkung IS NULL OR auswirkung IN ('keine', 'wertung_geaendert', 'nachstart')),
    gebuehr_cent    INTEGER,
    entschieden_ms  INTEGER
  );
  `,
  `
  ALTER TABLE phase ADD COLUMN art TEXT NOT NULL DEFAULT 'lauf' CHECK (art IN ('lauf', 'halbfinale', 'finale'));
  ALTER TABLE phase ADD COLUMN qualifikanten INTEGER;
  `,
  // 5: Art "hoffnungslauf" erlauben. SQLite kann eine CHECK-Bedingung nicht ändern, daher wird die Tabelle
  // nach dem empfohlenen Verfahren neu aufgebaut (Fremdschlüssel währenddessen aus).
  {
    ohneFremdschluessel: true,
    sql: `
    CREATE TABLE phase_neu (
      id            TEXT PRIMARY KEY,
      class_key     TEXT NOT NULL,
      name          TEXT NOT NULL,
      datum         TEXT NOT NULL,
      startzeit     TEXT NOT NULL,
      intervall_s   INTEGER,
      sort_order    INTEGER NOT NULL,
      art           TEXT NOT NULL DEFAULT 'lauf' CHECK (art IN ('lauf', 'hoffnungslauf', 'halbfinale', 'finale')),
      qualifikanten INTEGER
    );

    INSERT INTO phase_neu (id, class_key, name, datum, startzeit, intervall_s, sort_order, art, qualifikanten)
      SELECT id, class_key, name, datum, startzeit, intervall_s, sort_order, art, qualifikanten FROM phase;
    DROP TABLE phase;
    ALTER TABLE phase_neu RENAME TO phase;
    `,
  },
  // 6: Meldeschluss, Meldestatus, Torliste mit Richtung, Abschnitte, Strafen-Konflikte, Startnummernausgabe
  `
  ALTER TABLE event ADD COLUMN meldeschluss TEXT;
  ALTER TABLE entry ADD COLUMN status TEXT NOT NULL DEFAULT 'gemeldet' CHECK (status IN ('gemeldet', 'nachgemeldet', 'abgemeldet'));
  ALTER TABLE penalty ADD COLUMN konflikt INTEGER NOT NULL DEFAULT 0;

  CREATE TABLE course_gate (
    tor_nr   INTEGER PRIMARY KEY CHECK (tor_nr >= 1),
    richtung TEXT NOT NULL CHECK (richtung IN ('ab', 'auf'))
  );

  CREATE TABLE course_sector (
    ende_tor INTEGER PRIMARY KEY CHECK (ende_tor >= 1)
  );

  CREATE TABLE club_check (
    verein  TEXT PRIMARY KEY,
    pass_da INTEGER NOT NULL DEFAULT 0,
    bezahlt INTEGER NOT NULL DEFAULT 0,
    pfand   INTEGER NOT NULL DEFAULT 0,
    zurueck INTEGER NOT NULL DEFAULT 0
  );
  `,
];

/**
 * Bringt eine Datenbank auf den neuesten Stand.
 * Ein Eintrag ist Text (SQL) oder ein Objekt { sql, ohneFremdschluessel } für Umbauten von Tabellen,
 * bei denen Fremdschlüssel kurz abgeschaltet werden müssen.
 */
export function migrate(db, migrations) {
  let version = Number(db.prepare('PRAGMA user_version').get().user_version);

  while (version < migrations.length) {
    const eintrag = migrations[version];
    const sql = typeof eintrag === 'string' ? eintrag : eintrag.sql;
    const ohneFremdschluessel = typeof eintrag !== 'string' && eintrag.ohneFremdschluessel === true;

    // PRAGMA foreign_keys wirkt nur außerhalb einer Transaktion.
    if (ohneFremdschluessel) db.exec('PRAGMA foreign_keys = OFF');
    db.exec('BEGIN');
    try {
      db.exec(sql);
      if (ohneFremdschluessel && db.prepare('PRAGMA foreign_key_check').all().length > 0) {
        throw new Error('Nach dem Umbau sind Fremdschlüssel verletzt');
      }
      version += 1;
      db.exec(`PRAGMA user_version = ${version}`);
      db.exec('COMMIT');
    } catch (fehler) {
      db.exec('ROLLBACK');
      throw fehler;
    } finally {
      if (ohneFremdschluessel) db.exec('PRAGMA foreign_keys = ON');
    }
  }
}
