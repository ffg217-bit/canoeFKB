/**
 * Live-Aktualisierung per Server-Sent Events (SSE).
 * Jedes Gerät hält eine Verbindung zu /api/competitions/:id/events offen.
 * Ändert sich etwas, bekommen alle Geräte eine kurze Nachricht und laden den Stand neu.
 */
const abonnenten = new Map();

export function abonnieren(id, req, res) {
  res.writeHead(200, {
    'Content-Type': 'text/event-stream; charset=utf-8',
    'Cache-Control': 'no-cache, no-transform',
    Connection: 'keep-alive',
    'X-Accel-Buffering': 'no',
  });
  res.write('retry: 2000\n\n');
  res.write(`data: ${JSON.stringify({ typ: 'hallo' })}\n\n`);

  let menge = abonnenten.get(id);
  if (!menge) {
    menge = new Set();
    abonnenten.set(id, menge);
  }
  menge.add(res);

  // Kommentarzeile als Lebenszeichen, damit Router und Browser die Verbindung nicht schließen.
  const takt = setInterval(() => res.write(': lebenszeichen\n\n'), 25000);

  req.on('close', () => {
    clearInterval(takt);
    menge.delete(res);
    if (menge.size === 0) abonnenten.delete(id);
  });
}

export function melde(id, typ) {
  const menge = abonnenten.get(id);
  if (!menge) return;
  const nachricht = `data: ${JSON.stringify({ typ, ts: Date.now() })}\n\n`;
  for (const res of menge) res.write(nachricht);
}

export function anzahlGeraete(id) {
  return abonnenten.get(id)?.size ?? 0;
}
