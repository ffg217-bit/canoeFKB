export type Irm = 'DNS' | 'DNF' | 'DSQ' | 'DQB';
export type PhasenStatus = 'geplant' | 'laeuft' | 'vorlaeufig' | 'kontrolliert' | 'offiziell';

export const PHASEN_STATUS_LABELS: Record<PhasenStatus, string> = {
  geplant: 'Geplant',
  laeuft: 'Läuft',
  vorlaeufig: 'Vorläufig',
  kontrolliert: 'Kontrolliert',
  offiziell: 'Offiziell',
};

export const IRM_LISTE: readonly Irm[] = ['DNS', 'DNF', 'DSQ', 'DQB'];

export const IRM_TEXTE: Record<Irm, string> = {
  DNS: 'nicht gestartet',
  DNF: 'nicht im Ziel',
  DSQ: 'disqualifiziert (Lauf)',
  DQB: 'disqualifiziert (Veranstaltung)',
};

const DKV_KUERZEL: Record<Irm, string> = { DNS: 'NG', DNF: 'NIZ', DSQ: 'DIS-L', DQB: 'DIS-V' };

/** Intern einheitlich geführt, gedruckt mit dem Kürzel des Regelprofils (DKV oder ICF). */
export function irmKuerzel(irm: Irm, regelprofil: string | null): string {
  return regelprofil?.startsWith('dkv-') ? DKV_KUERZEL[irm] : irm;
}

/** Ein Lauf eines Starters in einer Phase. Zeiten sind Unix-Millisekunden der Serveruhr. */
export interface Lauf {
  phaseId: string;
  entryId: string;
  startMs: number | null;
  zielMs: number | null;
  /** Fahrzeit ohne Strafen in Millisekunden. */
  laufzeitMs: number | null;
  irm: Irm | null;
  irmGrund: string | null;
  /** Strafsekunden je Tor, Schlüssel ist die Tornummer. */
  strafen: Record<string, number>;
  /** Tore, bei denen sich zwei Geräte widersprochen haben. Sie müssen vor der Kontrolle geklärt werden. */
  konflikte: number[];
}

/** Quittierte Kontrolle durch zwei Kampfrichter. */
export interface Kontrolle {
  von1: string;
  landesverband1: string;
  von2: string;
  landesverband2: string;
  ms: number;
}

export interface PhasenStatusEintrag {
  phaseId: string;
  status: PhasenStatus;
  kontrolle: Kontrolle | null;
  /** Ende der Einspruchsfrist (Serverzeit in Millisekunden), nur bei kontrollierten Phasen. */
  fristEndeMs: number | null;
}

export type EinspruchArt = 'einspruch' | 'protest' | 'berufung';
export type EinspruchGegenstand = 'wertung' | 'fahrzeit' | 'nachstart' | 'sonstiges';
export type EinspruchAuswirkung = 'keine' | 'wertung_geaendert' | 'nachstart';

export const EINSPRUCH_ARTEN: Record<EinspruchArt, string> = {
  einspruch: 'Einspruch',
  protest: 'Protest',
  berufung: 'Berufung',
};

export const EINSPRUCH_GEGENSTAENDE: Record<EinspruchGegenstand, string> = {
  wertung: 'Wertung',
  fahrzeit: 'Fahrzeit',
  nachstart: 'Nachstart',
  sonstiges: 'Sonstiges',
};

export const EINSPRUCH_AUSWIRKUNGEN: Record<EinspruchAuswirkung, string> = {
  keine: 'keine Änderung',
  wertung_geaendert: 'Wertung geändert',
  nachstart: 'Nachstart gewährt',
};

export interface Einspruch {
  id: number;
  phaseId: string;
  entryId: string | null;
  typ: EinspruchArt;
  gegenstand: EinspruchGegenstand;
  beschreibung: string;
  eingereichtVon: string;
  eingangMs: number;
  status: 'offen' | 'entschieden';
  entscheidung: string | null;
  auswirkung: EinspruchAuswirkung | null;
  gebuehrCent: number | null;
  entschiedenMs: number | null;
}

/** Checkliste der Startnummernausgabe je Verein. */
export interface Ausgabe {
  verein: string;
  passDa: boolean;
  bezahlt: boolean;
  pfand: boolean;
  zurueck: boolean;
}

export type AusgabeFeld = 'pass_da' | 'bezahlt' | 'pfand' | 'zurueck';

export interface RennenStand {
  serverZeit: number;
  /** Laufende Nummer des letzten Protokolleintrags, dient als Versionsnummer für Aushänge. */
  version: number;
  verzoegerungS: number;
  fristMinuten: number;
  landesverbandPflicht: boolean;
  phasen: PhasenStatusEintrag[];
  laeufe: Lauf[];
  einsprueche: Einspruch[];
  ausgabe: Ausgabe[];
  geraete?: number;
}

export const LEERER_STAND: RennenStand = {
  serverZeit: 0,
  version: 0,
  verzoegerungS: 0,
  fristMinuten: 15,
  landesverbandPflicht: false,
  phasen: [],
  laeufe: [],
  einsprueche: [],
  ausgabe: [],
};

/** Reihenfolge der Status von früh nach spät. */
export const STATUS_REIHENFOLGE: readonly PhasenStatus[] = ['geplant', 'laeuft', 'vorlaeufig', 'kontrolliert', 'offiziell'];

export interface NetzInfo {
  host: string;
  serverPort: number;
  webPort: number;
  imNetz: boolean;
  adressen: { name: string; adresse: string }[];
}

export type GeraeteRolle = 'strafen' | 'zeitnahme';

export interface GeraeteEinstellung {
  name: string;
  rolle: GeraeteRolle;
  /** Erstes Tor des eigenen Abschnitts. */
  torVon: number;
  /** Letztes Tor des eigenen Abschnitts, null = bis zum letzten Tor. */
  torBis: number | null;
}
