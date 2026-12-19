function iso(datum: Date): string {
  return datum.toISOString().slice(0, 10);
}

/**
 * Vorschlag für den Meldeschluss: der vierte Montag vor dem Veranstaltungstag (Gesamtkonzept Kapitel 6).
 * Der erste Montag davor ist der letzte Montag vor dem Veranstaltungstag, bei einer Veranstaltung an einem
 * Montag der Montag eine Woche zuvor.
 */
export function standardMeldeschluss(von: string): string {
  const [jahr, monat, tag] = von.split('-').map(Number);
  if (!jahr || !monat || !tag) return '';

  const veranstaltung = new Date(Date.UTC(jahr, monat - 1, tag));
  const wochentag = veranstaltung.getUTCDay();
  const tageSeitMontag = wochentag === 1 ? 7 : (wochentag + 6) % 7;
  const ersterMontag = new Date(veranstaltung.getTime() - tageSeitMontag * 86_400_000);
  return iso(new Date(ersterMontag.getTime() - 21 * 86_400_000));
}

/** Heute (Ortszeit) als JJJJ-MM-TT. */
export function heuteIso(): string {
  const jetzt = new Date();
  const monat = String(jetzt.getMonth() + 1).padStart(2, '0');
  const tag = String(jetzt.getDate()).padStart(2, '0');
  return `${jetzt.getFullYear()}-${monat}-${tag}`;
}

/** Eine Meldung nach dem Meldeschluss gilt als Nachmeldung. */
export function istNachmeldung(meldeschluss: string, heute: string = heuteIso()): boolean {
  return meldeschluss !== '' && heute > meldeschluss;
}
