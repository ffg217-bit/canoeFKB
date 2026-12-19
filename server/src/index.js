import { createServer } from 'node:http';
import { sichern } from './backup.js';
import { alleIds, austragen, eintragen } from './library.js';
import { laden, loeschen, speichern } from './event.js';
import { abonnieren, anzahlGeraete, melde } from './events.js';
import { netzAdressen } from './netz.js';
import { aktion, rennenLaden } from './race.js';
import { exportieren, importieren } from './transfer.js';
import { HttpError, pruefeAktion, pruefeDokument, pruefeId } from './validate.js';

const PORT = Number(process.env.PORT ?? 3000);
const WEB_PORT = Number(process.env.WEB_PORT ?? 4200);
// Standard: nur dieser Rechner. Für Tablets im WLAN HOST=0.0.0.0 setzen (npm run start:netz).
const HOST = process.env.HOST ?? '127.0.0.1';
const MAX_BODY = 20 * 1024 * 1024;
const MAX_IMPORT = 200 * 1024 * 1024;

function antworten(res, status, daten) {
  const body = daten === undefined ? '' : JSON.stringify(daten);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
  });
  res.end(body);
}

function bodyLesen(req) {
  return new Promise((resolve, reject) => {
    const teile = [];
    let groesse = 0;
    req.on('data', (teil) => {
      groesse += teil.length;
      if (groesse > MAX_BODY) {
        reject(new HttpError(413, 'Anfrage zu groß'));
        req.destroy();
        return;
      }
      teile.push(teil);
    });
    req.on('end', () => {
      try {
        resolve(JSON.parse(Buffer.concat(teile).toString('utf8')));
      } catch {
        reject(new HttpError(400, 'Kein gültiges JSON'));
      }
    });
    req.on('error', reject);
  });
}

function rohLesen(req, maximal) {
  return new Promise((resolve, reject) => {
    const teile = [];
    let groesse = 0;
    req.on('data', (teil) => {
      groesse += teil.length;
      if (groesse > maximal) {
        reject(new HttpError(413, 'Datei zu groß'));
        req.destroy();
        return;
      }
      teile.push(teil);
    });
    req.on('end', () => resolve(Buffer.concat(teile)));
    req.on('error', reject);
  });
}

function dateiname(titel, id) {
  const roh = String(titel ?? '')
    .normalize('NFKD')
    .replace(/[^A-Za-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 40);
  return `${roh || 'wettkampf'}-${id}.sqlite`;
}

async function verarbeiten(req, res) {
  const url = new URL(req.url ?? '/', 'http://localhost');
  const teile = url.pathname.split('/').filter(Boolean);

  if (teile[0] !== 'api') throw new HttpError(404, 'Nicht gefunden');

  if (teile.length === 2 && teile[1] === 'health' && req.method === 'GET') {
    return antworten(res, 200, { ok: true, node: process.version });
  }

  if (teile.length === 2 && teile[1] === 'netz' && req.method === 'GET') {
    return antworten(res, 200, {
      host: HOST,
      serverPort: PORT,
      webPort: WEB_PORT,
      imNetz: HOST !== '127.0.0.1' && HOST !== 'localhost',
      adressen: netzAdressen(),
    });
  }

  if (teile.length === 2 && teile[1] === 'import' && req.method === 'POST') {
    const ergebnis = importieren(await rohLesen(req, MAX_IMPORT));
    return antworten(res, 200, ergebnis);
  }

  if (teile[1] !== 'competitions') throw new HttpError(404, 'Nicht gefunden');

  if (teile.length === 2) {
    if (req.method === 'GET') {
      const liste = alleIds()
        .map((id) => laden(id))
        .filter((eintrag) => eintrag !== null);
      return antworten(res, 200, liste);
    }
    throw new HttpError(405, 'Methode nicht erlaubt');
  }

  const id = pruefeId(teile[2]);

  if (teile.length === 3) {
    if (req.method === 'GET') {
      const dokument = laden(id);
      if (!dokument) throw new HttpError(404, 'Wettkampf nicht gefunden');
      return antworten(res, 200, dokument);
    }

    if (req.method === 'PUT') {
      const dokument = pruefeDokument(await bodyLesen(req), id);
      speichern(dokument);
      eintragen(dokument);
      melde(id, 'wettkampf');
      sichern(id);
      return antworten(res, 200, { ok: true });
    }

    if (req.method === 'DELETE') {
      austragen(id);
      loeschen(id);
      return antworten(res, 200, { ok: true });
    }

    throw new HttpError(405, 'Methode nicht erlaubt');
  }

  // Export als SQLite-Datei
  if (teile.length === 4 && teile[3] === 'export' && req.method === 'GET') {
    const inhalt = exportieren(id);
    const dokument = laden(id);
    res.writeHead(200, {
      'Content-Type': 'application/vnd.sqlite3',
      'Content-Disposition': `attachment; filename="${dateiname(dokument?.titel, id)}"`,
      'Content-Length': inhalt.length,
      'Cache-Control': 'no-store',
    });
    res.end(inhalt);
    return;
  }

  // Live-Aktualisierung (Server-Sent Events)
  if (teile.length === 4 && teile[3] === 'events' && req.method === 'GET') {
    return abonnieren(id, req, res);
  }

  // Rennbetrieb
  if (teile[3] === 'race') {
    if (teile.length === 4 && req.method === 'GET') {
      const stand = rennenLaden(id);
      if (!stand) throw new HttpError(404, 'Wettkampf nicht gefunden');
      return antworten(res, 200, { ...stand, geraete: anzahlGeraete(id) });
    }

    if (teile.length === 5 && req.method === 'POST') {
      const daten = pruefeAktion(teile[4], await bodyLesen(req));
      const ergebnis = aktion(id, teile[4], daten);
      melde(id, 'race');
      // Bei Statuswechseln sofort sichern, sonst höchstens einmal pro Minute.
      sichern(id, ['phase', 'kontrolle', 'offiziell', 'entscheidung'].includes(teile[4]));
      return antworten(res, 200, ergebnis);
    }
  }

  throw new HttpError(404, 'Nicht gefunden');
}

const server = createServer((req, res) => {
  verarbeiten(req, res).catch((fehler) => {
    if (fehler instanceof HttpError) {
      antworten(res, fehler.status, { fehler: fehler.message });
      return;
    }
    console.error('Unerwarteter Fehler:', fehler);
    antworten(res, 500, { fehler: 'Interner Serverfehler' });
  });
});

server.listen(PORT, HOST, () => {
  console.log(`Kanu-Server läuft auf http://${HOST}:${PORT} (Node ${process.version})`);
  if (HOST !== '127.0.0.1' && HOST !== 'localhost') {
    for (const { name, adresse } of netzAdressen()) {
      console.log(`  Im Netz erreichbar: http://${adresse}:${WEB_PORT}  (${name})`);
    }
  }
});
