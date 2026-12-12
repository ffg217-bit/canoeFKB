import { klassenListe } from '../data/class-catalog';
import { Competition, Meldung, Phase } from '../data/competition-library';
import { Irm, Lauf, RennenStand } from '../data/race.model';
import { sortierePhasen } from '../wizard/zeitplan-rules';

export function strafSekunden(lauf: Lauf | undefined): number {
  if (!lauf) return 0;
  return Object.values(lauf.strafen).reduce((summe, wert) => summe + wert, 0);
}

/** Fahrzeit plus Strafsekunden. null, wenn keine Zeit da ist oder der Lauf ein Kennzeichen trägt. */
export function gesamtMs(lauf: Lauf | undefined): number | null {
  if (!lauf || lauf.irm !== null || lauf.laufzeitMs === null) return null;
  return lauf.laufzeitMs + strafSekunden(lauf) * 1000;
}

/** Wie viele der Tore sind schon eingetragen? */
export function eingetrageneTore(lauf: Lauf | undefined): number {
  return lauf ? Object.keys(lauf.strafen).length : 0;
}

/** Hundertstel Sekunden. Verglichen wird auf Hundertstel genau. */
function hundertstel(ms: number): number {
  return Math.floor(ms / 10);
}

export interface LaufAnzeige {
  phase: Phase;
  lauf: Lauf | undefined;
  strafen: number;
  gesamtMs: number | null;
}

export interface Ergebniszeile {
  meldung: Meldung;
  startnr: number | null;
  laeufe: LaufAnzeige[];
  besterMs: number | null;
  /** Zweitbester gewerteter Lauf, entscheidet bei Gleichstand (DKV: schlechterer Lauf). */
  zweiterMs: number | null;
  /** Kennzeichen, wenn keine gewertete Zeit vorliegt. */
  kennzeichen: Irm | null;
  platz: number | null;
}

const KENNZEICHEN_RANG: Irm[] = ['DQB', 'DSQ', 'DNF', 'DNS'];

function gleichauf(a: Ergebniszeile, b: Ergebniszeile): boolean {
  if (a.besterMs === null || b.besterMs === null) return false;
  if (hundertstel(a.besterMs) !== hundertstel(b.besterMs)) return false;
  if (a.zweiterMs === null || b.zweiterMs === null) return true;
  return hundertstel(a.zweiterMs) === hundertstel(b.zweiterMs);
}

/**
 * Ergebnis einer Klasse nach DKV-Logik (Gesamtkonzept, Abschnitt 9):
 * - Fahrzeit plus Strafsekunden, mehrere Läufe: der beste zählt.
 * - Gleichstand: der schlechtere Lauf entscheidet. Ist auch der gleich oder gibt es keinen zweiten Lauf,
 *   gibt es eine gemeinsame Platzierung und der folgende Platz entfällt.
 * - Wer nur mit Kennzeichen (z. B. nicht gestartet) dasteht, wird nicht platziert.
 * - DQB streicht alle Ergebnisse des Sportlers.
 */
export function ergebnisseDerKlasse(competition: Competition, stand: RennenStand, klasse: string): Ergebniszeile[] {
  const phasen = sortierePhasen(competition.zeitplan.filter((phase) => phase.klasse === klasse));
  const nummern = new Map<string, number>();
  for (const liste of competition.startlisten?.listen ?? []) {
    for (const eintrag of liste.eintraege) nummern.set(eintrag.meldungId, eintrag.startnr);
  }

  const zeilen: Ergebniszeile[] = competition.meldungen
    .filter((meldung) => meldung.klasse === klasse)
    .map((meldung) => {
      const laeufe: LaufAnzeige[] = phasen.map((phase) => {
        const lauf = stand.laeufe.find((eintrag) => eintrag.phaseId === phase.id && eintrag.entryId === meldung.id);
        return { phase, lauf, strafen: strafSekunden(lauf), gesamtMs: gesamtMs(lauf) };
      });

      const gestrichen = laeufe.some((eintrag) => eintrag.lauf?.irm === 'DQB');
      const zeiten = gestrichen
        ? []
        : laeufe
            .map((eintrag) => eintrag.gesamtMs)
            .filter((wert): wert is number => wert !== null)
            .sort((a, b) => hundertstel(a) - hundertstel(b));

      const vorhandene = laeufe.map((eintrag) => eintrag.lauf?.irm).filter((irm): irm is Irm => !!irm);
      const kennzeichen =
        zeiten.length > 0 ? null : (KENNZEICHEN_RANG.find((irm) => vorhandene.includes(irm)) ?? null);

      return {
        meldung,
        startnr: nummern.get(meldung.id) ?? null,
        laeufe,
        besterMs: zeiten[0] ?? null,
        zweiterMs: zeiten[1] ?? null,
        kennzeichen,
        platz: null,
      };
    });

  const platziert = zeilen
    .filter((zeile) => zeile.besterMs !== null)
    .sort((a, b) => {
      const unterschied = hundertstel(a.besterMs as number) - hundertstel(b.besterMs as number);
      if (unterschied !== 0) return unterschied;
      if (a.zweiterMs !== null && b.zweiterMs !== null) return hundertstel(a.zweiterMs) - hundertstel(b.zweiterMs);
      return a.meldung.name.localeCompare(b.meldung.name, 'de');
    });

  platziert.forEach((zeile, index) => {
    const davor = platziert[index - 1];
    zeile.platz = davor && gleichauf(davor, zeile) ? davor.platz : index + 1;
  });

  const ohnePlatz = zeilen
    .filter((zeile) => zeile.besterMs === null)
    .sort((a, b) => a.meldung.name.localeCompare(b.meldung.name, 'de'));

  return [...platziert, ...ohnePlatz];
}

/** Klassen mit mindestens einer Meldung in der Reihenfolge der Klassenliste. */
export function klassenMitMeldungen(competition: Competition): { key: string; label: string }[] {
  return klassenListe(competition.klassen)
    .filter((klasse) => competition.meldungen.some((meldung) => meldung.klasse === klasse.key))
    .map((klasse) => ({ key: klasse.key, label: klasse.label }));
}
