import { Competition, Phase, Startfolge, Startliste, Startlisten, aktiveMeldungen } from '../data/competition-library';
import { PruefErgebnis } from './pruef-ergebnis';
import { formatSekunden, parseZeit } from './time-utils';
import { sortierePhasen } from './zeitplan-rules';

function mulberry32(start: number): () => number {
  let zustand = start >>> 0;
  return () => {
    zustand = (zustand + 0x6d2b79f5) >>> 0;
    let t = zustand;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function mischen<T>(liste: readonly T[], zufall: () => number): T[] {
  const kopie = [...liste];
  for (let i = kopie.length - 1; i > 0; i--) {
    const j = Math.floor(zufall() * (i + 1));
    const a = kopie[i] as T;
    const b = kopie[j] as T;
    kopie[i] = b;
    kopie[j] = a;
  }
  return kopie;
}

/** Fingerabdruck der Daten, aus denen Startlisten entstehen. */
export function signatur(competition: Competition): string {
  return JSON.stringify([
    competition.meldungen.map((meldung) => [meldung.id, meldung.klasse, meldung.status]),
    competition.zeitplan.map((phase) => [phase.id, phase.klasse, phase.datum, phase.startzeit, phase.intervallS]),
  ]);
}

/**
 * Erzeugt Startlisten für alle Phasen.
 * Eine Startnummer je Athlet für die ganze Veranstaltung, Lauf 2 mit gleicher Reihenfolge wie Lauf 1.
 */
export function erzeugeStartlisten(competition: Competition, strategie: Startfolge): Startlisten {
  const seed = Math.floor(Math.random() * 2147483647);
  const zufall = mulberry32(seed);
  const reihenfolge = new Map<string, string[]>();
  const nummern = new Map<string, number>();
  let naechsteNummer = 1;

  // Nur die Läufe der Vorrunde. Halbfinale und Finale entstehen im Rennbetrieb aus dem Ergebnis der Vorphase.
  for (const phase of sortierePhasen(competition.zeitplan.filter((eintrag) => eintrag.art === 'lauf'))) {
    if (reihenfolge.has(phase.klasse)) continue;
    const ids = aktiveMeldungen(competition)
      .filter((meldung) => meldung.klasse === phase.klasse)
      .map((meldung) => meldung.id);
    const geordnet = strategie === 'los' ? mischen(ids, zufall) : ids;
    reihenfolge.set(phase.klasse, geordnet);
    for (const id of geordnet) {
      nummern.set(id, naechsteNummer++);
    }
  }

  const listen: Startliste[] = competition.zeitplan.map((phase) => ({
    phaseId: phase.id,
    eintraege: (phase.art === 'lauf' ? (reihenfolge.get(phase.klasse) ?? []) : []).map((meldungId, index) => ({
      meldungId,
      startnr: nummern.get(meldungId) ?? 0,
      position: index + 1,
    })),
  }));

  return {
    strategie,
    seed,
    erzeugtAm: new Date().toISOString(),
    signatur: signatur(competition),
    listen,
  };
}

/** Startzeit einer Position: Phasenstart plus (Position - 1) mal Startintervall. */
export function startzeitFuer(phase: Phase, position: number): string {
  const beginn = (parseZeit(phase.startzeit) ?? 0) * 60;
  return formatSekunden(beginn + (position - 1) * (phase.intervallS ?? 0));
}

export function validateStartlisten(competition: Competition | undefined): PruefErgebnis {
  if (!competition) {
    return { errors: ['Wettkampf nicht gefunden.'], hints: [] };
  }
  if (!competition.startlisten) {
    return { errors: ['Bitte die Startlisten erzeugen.'], hints: [] };
  }
  if (competition.startlisten.signatur !== signatur(competition)) {
    return {
      errors: ['Meldungen oder Zeitplan wurden seit der Erzeugung geändert. Bitte die Startlisten neu erzeugen.'],
      hints: [],
    };
  }
  return { errors: [], hints: [] };
}
