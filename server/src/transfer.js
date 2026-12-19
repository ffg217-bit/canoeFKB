import { mkdirSync, readFileSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { openDatabase } from './db.js';
import { eventDatei, existiert, laden } from './event.js';
import { sicherungSchreiben } from './backup.js';
import { eintragen } from './library.js';
import { DATA_DIR } from './paths.js';
import { EVENT_MIGRATIONS, migrate } from './schema.js';
import { HttpError } from './validate.js';

const KOPF = Buffer.from('SQLite format 3\0', 'latin1');
const NOETIGE_TABELLEN = ['event', 'course', 'entry', 'phase', 'start_slot'];
const TEMP_DIR = join(DATA_DIR, 'tmp');

/** Exportiert einen Wettkampf als konsistente SQLite-Datei (inklusive Zeiten, Strafen und Protokoll). */
export function exportieren(id) {
  if (!existiert(id)) throw new HttpError(404, 'Wettkampf nicht gefunden');
  mkdirSync(TEMP_DIR, { recursive: true });
  const datei = join(TEMP_DIR, `export-${id}-${Date.now()}.sqlite`);
  try {
    sicherungSchreiben(id, datei);
    return readFileSync(datei);
  } finally {
    rmSync(datei, { force: true });
  }
}

function neueId() {
  return `i${Date.now().toString(36)}${Math.random().toString(36).slice(2, 6)}`;
}

/**
 * Importiert eine zuvor exportierte Wettkampf-Datei als neuen Wettkampf (mit neuer ID).
 * Geprüft werden Dateikopf, Integrität, Tabellen und die Schema-Version. Ältere Dateien werden aktualisiert,
 * Dateien aus einer neueren Version werden abgelehnt.
 */
export function importieren(inhalt) {
  if (inhalt.length < 100 || !inhalt.subarray(0, KOPF.length).equals(KOPF)) {
    throw new HttpError(400, 'Das ist keine SQLite-Datei');
  }

  mkdirSync(TEMP_DIR, { recursive: true });
  const temp = join(TEMP_DIR, `import-${Date.now()}.sqlite`);
  writeFileSync(temp, inhalt);

  const id = neueId();
  const ziel = eventDatei(id);

  try {
    let pruefung;
    try {
      pruefung = openDatabase(temp);
    } catch {
      throw new HttpError(400, 'Die Datei ist keine gültige SQLite-Datenbank');
    }
    try {
      const integritaet = pruefung.prepare('PRAGMA integrity_check').get();
      if (!integritaet || Object.values(integritaet)[0] !== 'ok') {
        throw new HttpError(400, 'Die Datei ist beschädigt');
      }
      const version = Number(pruefung.prepare('PRAGMA user_version').get().user_version);
      if (version > EVENT_MIGRATIONS.length) {
        throw new HttpError(409, 'Die Datei stammt aus einer neueren Version der App');
      }
      for (const tabelle of NOETIGE_TABELLEN) {
        const zeile = pruefung
          .prepare("SELECT name FROM sqlite_master WHERE type = 'table' AND name = ?")
          .get(tabelle);
        if (!zeile) throw new HttpError(400, 'Das ist keine Wettkampf-Datei dieser App');
      }
      const event = pruefung.prepare('SELECT id FROM event WHERE id = 1').get();
      if (!event) throw new HttpError(400, 'Die Datei enthält keinen Wettkampf');
    } catch (fehler) {
      if (fehler instanceof HttpError) throw fehler;
      throw new HttpError(400, 'Die Datei lässt sich nicht als Wettkampf-Datenbank lesen');
    } finally {
      pruefung.close();
    }

    renameSync(temp, ziel);
    for (const endung of ['-wal', '-shm']) rmSync(`${temp}${endung}`, { force: true });

    // Öffnen aktualisiert das Schema und legt den WAL-Modus an.
    const db = openDatabase(ziel);
    try {
      migrate(db, EVENT_MIGRATIONS);
    } finally {
      db.close();
    }

    const dokument = laden(id);
    if (!dokument) throw new HttpError(400, 'Die Datei enthält keinen Wettkampf');
    eintragen(dokument);
    return { id, titel: dokument.titel };
  } catch (fehler) {
    for (const endung of ['', '-wal', '-shm']) {
      rmSync(`${temp}${endung}`, { force: true });
      rmSync(`${ziel}${endung}`, { force: true });
    }
    throw fehler;
  }
}
