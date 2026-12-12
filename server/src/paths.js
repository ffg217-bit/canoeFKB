import { mkdirSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const standard = join(dirname(fileURLToPath(import.meta.url)), '..', 'data');

/** Datenordner. Mit CANOE_DATA_DIR lässt sich ein anderer Ordner wählen (z. B. USB-Stick). */
export const DATA_DIR = resolve(process.env.CANOE_DATA_DIR ?? standard);
export const EVENTS_DIR = join(DATA_DIR, 'events');
export const LIBRARY_FILE = join(DATA_DIR, 'library.sqlite');

mkdirSync(EVENTS_DIR, { recursive: true });
