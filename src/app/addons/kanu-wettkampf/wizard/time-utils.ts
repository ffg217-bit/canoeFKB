/** "HH:MM" als Minuten seit Mitternacht. null bei ungültiger Eingabe. */
export function parseZeit(wert: string): number | null {
  const treffer = /^(\d{1,2}):(\d{2})$/.exec(wert.trim());
  if (!treffer) return null;
  const stunden = Number(treffer[1]);
  const minuten = Number(treffer[2]);
  if (stunden > 23 || minuten > 59) return null;
  return stunden * 60 + minuten;
}

function zweistellig(zahl: number): string {
  return String(zahl).padStart(2, '0');
}

export function formatMinuten(gesamt: number): string {
  const minuten = ((Math.round(gesamt) % 1440) + 1440) % 1440;
  return `${zweistellig(Math.floor(minuten / 60))}:${zweistellig(minuten % 60)}`;
}

export function formatSekunden(gesamt: number): string {
  const sekunden = ((Math.round(gesamt) % 86400) + 86400) % 86400;
  const stunden = Math.floor(sekunden / 3600);
  const minuten = Math.floor((sekunden % 3600) / 60);
  return `${zweistellig(stunden)}:${zweistellig(minuten)}:${zweistellig(sekunden % 60)}`;
}

/** "JJJJ-MM-TT" als "TT.MM.JJJJ". */
export function formatDatum(iso: string): string {
  const [jahr, monat, tag] = iso.split('-');
  return jahr && monat && tag ? `${tag}.${monat}.${jahr}` : iso;
}
