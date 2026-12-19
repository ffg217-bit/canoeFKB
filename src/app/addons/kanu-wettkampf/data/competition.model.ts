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
  /** Richtung je Tor (grün abwärts, rot aufwärts). Leer = noch nicht erfasst, sonst eine Angabe je Tor. */
  richtungen: TorRichtung[];
  /** Nummer des letzten Tores je Abschnitt (Sektor-Hütte). Das letzte Tor der Strecke beendet immer den letzten Abschnitt. */
  sektoren: number[];
}

export type TorRichtung = 'ab' | 'auf';

export const LEERE_STRECKE: Strecke = {
  tore: null,
  aufwaerts: null,
  laenge: null,
  zielabstand: null,
  richtungen: [],
  sektoren: [],
};

/** Gewählte Bootsklassen und Altersklassen. Die Klassen ergeben sich aus allen Kombinationen. */
export interface KlassenAuswahl {
  boote: string[];
  alter: string[];
}

/** Eine Meldung. Die Klasse ist ein Schlüssel der Form "Bootsklasse|Altersklasse", z. B. "K1-m|U14". */
export type MeldeStatus = 'gemeldet' | 'nachgemeldet' | 'abgemeldet';

export const MELDE_STATUS_LABELS: Record<MeldeStatus, string> = {
  gemeldet: 'Gemeldet',
  nachgemeldet: 'Nachgemeldet',
  abgemeldet: 'Abgemeldet',
};

export interface Meldung {
  id: string;
  name: string;
  vorname: string;
  verein: string;
  geburtsjahr: number;
  klasse: string;
  /** Abgemeldete Boote sind nicht mehr startberechtigt und zählen nicht mit. */
  status: MeldeStatus;
}

/**
 * Art einer Phase. Läufe der Vorrunde (Lauf 1, Lauf 2, Vorlauf, Qualifikation) werden zusammen gewertet, der beste zählt.
 * Hoffnungslauf (nur Schüler bei der DM), Halbfinale und Finale sind eigene Stufen, deren Startliste aus dem
 * Ergebnis der Vorphase entsteht.
 */
export type PhasenArt = 'lauf' | 'hoffnungslauf' | 'halbfinale' | 'finale';

export const PHASEN_ART_LABELS: Record<PhasenArt, string> = {
  lauf: 'Lauf',
  hoffnungslauf: 'Hoffnungslauf',
  halbfinale: 'Halbfinale',
  finale: 'Finale',
};

/** Eine Zeile im Zeitplan, z. B. "Lauf 1" einer Klasse. */
export interface Phase {
  id: string;
  klasse: string;
  name: string;
  art: PhasenArt;
  /**
   * Bei Halbfinale und Finale: wie viele Starter aus der Vorphase weiterkommen. Beim Hoffnungslauf: wie viele
   * Starter des Hoffnungslaufs ins Halbfinale kommen. Beim Halbfinale mit Hoffnungslauf: wie viele direkt aus der Qualifikation.
   */
  qualifikanten: number | null;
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
  /** Letzter Tag für Meldungen (JJJJ-MM-TT), leer = nicht festgelegt. Spätere Meldungen gelten als Nachmeldung. */
  meldeschluss: string;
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

/** Meldungen, die noch starten dürfen (ohne Abmeldungen). */
export function aktiveMeldungen(competition: Competition): Meldung[] {
  return competition.meldungen.filter((meldung) => meldung.status !== 'abgemeldet');
}
