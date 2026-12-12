import { DatabaseSync } from 'node:sqlite';

/**
 * Öffnet eine SQLite-Datei mit den Einstellungen aus dem Konzept:
 * WAL-Modus, jede Änderung wird sofort und synchron festgeschrieben, Fremdschlüssel aktiv.
 * Das ist die einzige Stelle, die node:sqlite kennt.
 */
export function openDatabase(datei) {
  const db = new DatabaseSync(datei);
  db.exec('PRAGMA journal_mode = WAL');
  db.exec('PRAGMA synchronous = FULL');
  db.exec('PRAGMA foreign_keys = ON');
  return db;
}

/** Führt fn in einer Transaktion aus. Bei einem Fehler wird alles zurückgerollt. */
export function inTransaktion(db, fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const ergebnis = fn();
    db.exec('COMMIT');
    return ergebnis;
  } catch (fehler) {
    db.exec('ROLLBACK');
    throw fehler;
  }
}

export function mitDatenbank(datei, fn) {
  const db = openDatabase(datei);
  try {
    return fn(db);
  } finally {
    db.close();
  }
}
