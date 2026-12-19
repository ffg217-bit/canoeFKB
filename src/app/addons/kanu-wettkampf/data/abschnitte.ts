import { Strecke } from './competition.model';

export interface Abschnitt {
  nr: number;
  von: number;
  bis: number;
}

/**
 * Abschnitte der Strecke. Ein Abschnitt endet an einer Sektor-Hütte, der letzte immer am letzten Tor.
 * Torrichter bekommen genau die Tore ihres Abschnitts (Gesamtkonzept Kapitel 4).
 */
export function abschnitteDerStrecke(strecke: Strecke): Abschnitt[] {
  const tore = strecke.tore ?? 0;
  if (tore < 1) return [];

  const enden = [...new Set([...strecke.sektoren.filter((ende) => ende >= 1 && ende < tore), tore])].sort((a, b) => a - b);
  let von = 1;
  return enden.map((bis, index) => {
    const abschnitt = { nr: index + 1, von, bis };
    von = bis + 1;
    return abschnitt;
  });
}
