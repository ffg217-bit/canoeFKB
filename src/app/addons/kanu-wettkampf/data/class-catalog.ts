import { KlassenAuswahl } from './competition.model';

export interface KatalogEintrag {
  id: string;
  label: string;
}

export interface Altersklasse extends KatalogEintrag {
  /** Kleinstes Alter im Kalenderjahr. */
  von: number;
  /** Größtes Alter im Kalenderjahr. */
  bis: number;
}

export interface KlassenEintrag {
  /** Schlüssel "Bootsklasse|Altersklasse". */
  key: string;
  label: string;
  boot: string;
  alter: string;
}

/** Bootsklassen laut Gesamtkonzept (Abschnitt 5). */
export const BOOTSKLASSEN: readonly KatalogEintrag[] = [
  { id: 'K1-m', label: 'K1 männlich' },
  { id: 'K1-w', label: 'K1 weiblich' },
  { id: 'C1-m', label: 'C1 männlich' },
  { id: 'C1-w', label: 'C1 weiblich' },
  { id: 'C2-m', label: 'C2 männlich' },
  { id: 'C2-w', label: 'C2 weiblich' },
  { id: 'C2-x', label: 'C2 Mix' },
];

function senioren(): Altersklasse[] {
  const liste: Altersklasse[] = [];
  for (let alter = 30; alter <= 70; alter += 5) {
    liste.push({ id: `S${alter}`, label: `Senioren ${alter}`, von: alter, bis: alter === 70 ? 200 : alter + 4 });
  }
  return liste;
}

/** DKV-Altersklassen: Alter im laufenden Kalenderjahr (Gesamtkonzept, Abschnitt 5). */
export const ALTERSKLASSEN: readonly Altersklasse[] = [
  { id: 'U6', label: 'U6', von: 5, bis: 6 },
  { id: 'U8', label: 'U8', von: 7, bis: 8 },
  { id: 'U10', label: 'U10', von: 9, bis: 10 },
  { id: 'U12', label: 'U12', von: 11, bis: 12 },
  { id: 'U14', label: 'U14', von: 13, bis: 14 },
  { id: 'U16', label: 'U16', von: 15, bis: 16 },
  { id: 'U18', label: 'U18', von: 17, bis: 18 },
  { id: 'LK', label: 'Leistungsklasse', von: 19, bis: 200 },
  ...senioren(),
];

export function klassenListe(auswahl: KlassenAuswahl): KlassenEintrag[] {
  const ergebnis: KlassenEintrag[] = [];
  for (const boot of BOOTSKLASSEN) {
    if (!auswahl.boote.includes(boot.id)) continue;
    for (const alter of ALTERSKLASSEN) {
      if (!auswahl.alter.includes(alter.id)) continue;
      ergebnis.push({
        key: `${boot.id}|${alter.id}`,
        label: `${boot.label} ${alter.label}`,
        boot: boot.id,
        alter: alter.id,
      });
    }
  }
  return ergebnis;
}

export function klassenLabel(key: string): string {
  const [bootId, alterId] = key.split('|');
  const boot = BOOTSKLASSEN.find((eintrag) => eintrag.id === bootId);
  const alter = ALTERSKLASSEN.find((eintrag) => eintrag.id === alterId);
  return boot && alter ? `${boot.label} ${alter.label}` : key;
}

export function bootDerKlasse(key: string): string {
  return key.split('|')[0] ?? '';
}

export function alterDerKlasse(key: string): string {
  return key.split('|')[1] ?? '';
}

/** Saisonjahr = Jahr des ersten Veranstaltungstags. */
export function saisonjahr(von: string): number {
  return Number.parseInt(von.slice(0, 4), 10) || new Date().getFullYear();
}

export function passtZurAltersklasse(alterId: string, alterImJahr: number): boolean {
  const klasse = ALTERSKLASSEN.find((eintrag) => eintrag.id === alterId);
  return !klasse || (alterImJahr >= klasse.von && alterImJahr <= klasse.bis);
}

/** Ein Alter, das sicher in die Klasse passt (für Testdaten). */
export function beispielAlter(alterId: string): number {
  const klasse = ALTERSKLASSEN.find((eintrag) => eintrag.id === alterId);
  if (!klasse) return 20;
  return klasse.bis >= 200 ? klasse.von + 6 : klasse.von;
}
