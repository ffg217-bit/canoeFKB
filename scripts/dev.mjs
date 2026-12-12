// Startet Server und Angular-Entwicklungsserver gemeinsam. Beenden mit Strg+C.
import { spawn } from 'node:child_process';

const prozesse = [];
let beendet = false;

function beenden(code) {
  if (beendet) return;
  beendet = true;
  for (const prozess of prozesse) {
    try {
      prozess.kill();
    } catch {
      // Prozess ist schon beendet.
    }
  }
  setTimeout(() => process.exit(code), 300);
}

function starte(name, befehl, argumente, optionen = {}) {
  const prozess = spawn(befehl, argumente, { stdio: 'inherit', ...optionen });
  prozess.on('exit', (code) => {
    console.log(`[${name}] beendet (Code ${code ?? 'unbekannt'})`);
    beenden(code ?? 1);
  });
  prozess.on('error', (fehler) => {
    console.error(`[${name}] konnte nicht starten:`, fehler.message);
    beenden(1);
  });
  prozesse.push(prozess);
}

process.on('SIGINT', () => beenden(0));
process.on('SIGTERM', () => beenden(0));

starte('server', process.execPath, ['server/src/index.js']);
starte('web', 'npm', ['run', 'start:web'], { shell: true });
