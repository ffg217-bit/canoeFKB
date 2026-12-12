export type CompetitionStatus = 'entwurf' | 'geplant' | 'aktiv' | 'abgeschlossen';

export const STATUS_LABELS: Record<CompetitionStatus, string> = {
  entwurf: 'Entwurf',
  geplant: 'Geplant',
  aktiv: 'Aktiv',
  abgeschlossen: 'Abgeschlossen',
};

/** Strecke eines Wettkampfs. null heißt: noch nicht eingegeben. */
export interface Strecke {
  tore: number | null;
  aufwaerts: number | null;
  /** Länge in Metern. */
  laenge: number | null;
  /** Abstand des letzten Tores zum Ziel in Metern. */
  zielabstand: number | null;
}

export const LEERE_STRECKE: Strecke = {
  tore: null,
  aufwaerts: null,
  laenge: null,
  zielabstand: null,
};

/** Gewählte Bootsklassen und Altersklassen. Die Klassen ergeben sich aus allen Kombinationen. */
export interface KlassenAuswahl {
  boote: string[];
  alter: string[];
}

/** Eine Meldung. Die Klasse ist ein Schlüssel der Form "Bootsklasse|Altersklasse", z. B. "K1-m|U14". */
export interface Meldung {
  id: string;
  name: string;
  vorname: string;
  verein: string;
  geburtsjahr: number;
  klasse: string;
}

/** Eine Zeile im Zeitplan, z. B. "Lauf 1" einer Klasse. */
export interface Phase {
  id: string;
  klasse: string;
  name: string;
  /** Datum im Format JJJJ-MM-TT. */
  datum: string;
  /** Uhrzeit im Format HH:MM. */
  startzeit: string;
  /** Abstand zwischen zwei Startern in Sekunden. */
  intervallS: number | null;
}

export interface Startposition {
  meldungId: string;
  startnr: number;
  position: number;
}

export interface Startliste {
  phaseId: string;
  eintraege: Startposition[];
}

export type Startfolge = 'los' | 'meldung';

export interface Startlisten {
  strategie: Startfolge;
  /** Zufallswert der Auslosung, damit sich die Reihenfolge nachvollziehen lässt. */
  seed: number;
  erzeugtAm: string;
  /** Fingerabdruck von Meldungen und Zeitplan zum Zeitpunkt der Erzeugung. */
  signatur: string;
  listen: Startliste[];
}

export interface Competition {
  id: string;
  titel: string;
  ort: string;
  /** Datum im Format JJJJ-MM-TT. */
  von: string;
  bis: string;
  /** Kennung aus rulesets.ts, null solange nichts gewählt ist. */
  regelprofil: string | null;
  strecke: Strecke;
  klassen: KlassenAuswahl;
  meldungen: Meldung[];
  zeitplan: Phase[];
  startlisten: Startlisten | null;
  status: CompetitionStatus;
}

export function neueId(prefix: string): string {
  return `${prefix}${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
}
