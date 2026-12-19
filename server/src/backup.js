import { mkdirSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { DATA_DIR } from './paths.js';
import { existiert, mitEvent } from './event.js';

/** Ordner für Sicherungen. Mit CANOE_BACKUP_DIR lässt sich ein USB-Stick oder zweiter Datenträger wählen. */
export const BACKUP_DIR = resolve(process.env.CANOE_BACKUP_DIR ?? join(DATA_DIR, 'backups'));

const MINDESTABSTAND_MS = 60_000;
const AUFBEWAHREN = 30;
const letzte = new Map();

function zeitstempel(ms) {
  return new Date(ms).toISOString().replace(/[-:]/g, '').replace('T', '-').replace('Z', '');
}

/** Schreibt eine konsistente Kopie der Wettkampf-Datenbank. Die Datei ist selbst importierbar. */
export function sicherungSchreiben(id, ziel) {
  mitEvent(id, (db) => {
    db.exec(`VACUUM INTO '${ziel.replace(/'/g, "''")}'`);
  });
}

function aufraeumen(ordner, praefix) {
  const dateien = readdirSync(ordner)
    .filter((name) => name.startsWith(praefix) && name.endsWith('.sqlite'))
    .sort();
  for (const name of dateien.slice(0, Math.max(0, dateien.length - AUFBEWAHREN))) {
    rmSync(join(ordner, name), { force: true });
  }
}

/**
 * Sichert den Wettkampf höchstens einmal pro Minute, bei Statuswechseln mit erzwingen = true sofort.
 * Fehler beim Sichern dürfen den Rennbetrieb nie stören und werden nur in der Konsole gemeldet.
 */
export function sichern(id, erzwingen = false) {
  try {
    if (!existiert(id)) return;
    const jetzt = Date.now();
    if (!erzwingen && jetzt - (letzte.get(id) ?? 0) < MINDESTABSTAND_MS) return;

    const ordner = join(BACKUP_DIR, id);
    mkdirSync(ordner, { recursive: true });
    sicherungSchreiben(id, join(ordner, `${id}-${zeitstempel(jetzt)}.sqlite`));
    letzte.set(id, jetzt);
    aufraeumen(ordner, `${id}-`);
  } catch (fehler) {
    console.error('Sicherung fehlgeschlagen:', fehler);
  }
}
