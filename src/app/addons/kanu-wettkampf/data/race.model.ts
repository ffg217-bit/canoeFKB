export type Irm = 'DNS' | 'DNF' | 'DSQ' | 'DQB';
export type PhasenStatus = 'geplant' | 'laeuft' | 'vorlaeufig' | 'offiziell';

export const PHASEN_STATUS_LABELS: Record<PhasenStatus, string> = {
  geplant: 'Geplant',
  laeuft: 'Läuft',
  vorlaeufig: 'Vorläufig',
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
}

export interface PhasenStatusEintrag {
  phaseId: string;
  status: PhasenStatus;
}

export interface RennenStand {
  serverZeit: number;
  verzoegerungS: number;
  phasen: PhasenStatusEintrag[];
  laeufe: Lauf[];
  geraete?: number;
}

export const LEERER_STAND: RennenStand = { serverZeit: 0, verzoegerungS: 0, phasen: [], laeufe: [] };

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
