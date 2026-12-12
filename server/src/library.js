import { mitDatenbank, openDatabase } from './db.js';
import { LIBRARY_FILE } from './paths.js';
import { LIBRARY_MIGRATIONS, migrate } from './schema.js';

function bereit() {
  const db = openDatabase(LIBRARY_FILE);
  try {
    migrate(db, LIBRARY_MIGRATIONS);
  } finally {
    db.close();
  }
}

bereit();

/** Alle Wettkampf-IDs, älteste zuerst. */
export function alleIds() {
  return mitDatenbank(LIBRARY_FILE, (db) =>
    db
      .prepare('SELECT id FROM competition ORDER BY created_at, id')
      .all()
      .map((zeile) => zeile.id),
  );
}

export function eintragen(dokument) {
  const jetzt = new Date().toISOString();
  mitDatenbank(LIBRARY_FILE, (db) => {
    db.prepare(
      `INSERT INTO competition (id, titel, ort, von, bis, regelprofil, status, created_at, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON CONFLICT (id) DO UPDATE SET
         titel = excluded.titel,
         ort = excluded.ort,
         von = excluded.von,
         bis = excluded.bis,
         regelprofil = excluded.regelprofil,
         status = excluded.status,
         updated_at = excluded.updated_at`,
    ).run(
      dokument.id,
      dokument.titel,
      dokument.ort,
      dokument.von,
      dokument.bis,
      dokument.regelprofil,
      dokument.status,
      jetzt,
      jetzt,
    );
  });
}

export function austragen(id) {
  mitDatenbank(LIBRARY_FILE, (db) => {
    db.prepare('DELETE FROM competition WHERE id = ?').run(id);
  });
}
