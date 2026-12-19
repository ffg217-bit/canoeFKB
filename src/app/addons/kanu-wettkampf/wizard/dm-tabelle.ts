/**
 * Starterzahlen für Halbfinale und Finale bei Deutschen Meisterschaften je Boots- und Altersklasse,
 * abhängig von der Zahl der gemeldeten Boote (WR-KSL 2026, Abschnitt 3.4.3, Stand der Regeln vom 22.11.2025).
 * Gemeldete Boote: unter Berücksichtigung der Nach- und Abmeldungen nach der Mannschaftsführerbesprechung.
 */
export interface DmZahlen {
  /** Die besten X Boote der Qualifikation kommen direkt ins Halbfinale. */
  quali: number;
  /** Die besten X Boote des Hoffnungslaufs (nur U12 und U14) kommen ins Halbfinale. */
  hoffnung: number;
  /** Boote im Halbfinale insgesamt. */
  halbfinale: number;
  /** Boote im Finale. */
  finale: number;
}

type Zeile = readonly [quali: number, hoffnung: number, halbfinale: number, finale: number];

/** U12 und U14. Index 0 gehört zu 5 Booten, dann bis 15 je ein Boot mehr. */
const SCHUELER_BIS_15: readonly Zeile[] = [
  [5, 0, 5, 4],
  [5, 0, 5, 4],
  [6, 0, 6, 5],
  [6, 0, 6, 5],
  [5, 2, 7, 6],
  [6, 2, 8, 6],
  [6, 2, 8, 7],
  [7, 2, 9, 7],
  [7, 3, 10, 7],
  [8, 3, 11, 8],
  [9, 3, 12, 10],
];

/** U12 und U14 ab 16 Booten: bis 20, bis 30, bis 40, ab 41. */
const SCHUELER_AB_16: readonly Zeile[] = [
  [12, 3, 15, 12],
  [16, 4, 20, 12],
  [20, 5, 25, 12],
  [25, 5, 30, 12],
];

/** Ab U16: Boote im Halbfinale und im Finale. Index 0 gehört zu 5 Booten. */
const ERWACHSENE_BIS_15: readonly (readonly [number, number])[] = [
  [5, 4],
  [5, 4],
  [6, 5],
  [6, 5],
  [7, 6],
  [8, 6],
  [8, 7],
  [9, 7],
  [10, 7],
  [11, 8],
  [12, 10],
];

const ERWACHSENE_AB_16: readonly (readonly [number, number])[] = [
  [15, 12],
  [20, 12],
  [25, 12],
  [30, 12],
];

function stufe(boote: number): number {
  if (boote <= 20) return 0;
  if (boote <= 30) return 1;
  if (boote <= 40) return 2;
  return 3;
}

/**
 * Zahlen laut Tabelle. Für weniger als 5 Boote nennt die Regel keine Zahlen, dann ist das Ergebnis null
 * und die Zahlen müssen von Hand gesetzt werden.
 */
export function dmStarterzahlen(boote: number, schueler: boolean): DmZahlen | null {
  if (!Number.isInteger(boote) || boote < 5) return null;

  if (schueler) {
    const zeile = boote <= 15 ? SCHUELER_BIS_15[boote - 5] : SCHUELER_AB_16[stufe(boote)];
    return zeile ? { quali: zeile[0], hoffnung: zeile[1], halbfinale: zeile[2], finale: zeile[3] } : null;
  }

  const zeile = boote <= 15 ? ERWACHSENE_BIS_15[boote - 5] : ERWACHSENE_AB_16[stufe(boote)];
  return zeile ? { quali: zeile[0], hoffnung: 0, halbfinale: zeile[0], finale: zeile[1] } : null;
}

/** U12 und U14 fahren bei der DM einen Hoffnungslauf. */
export function istSchuelerKlasse(altersklasseId: string): boolean {
  return altersklasseId === 'U12' || altersklasseId === 'U14';
}
