import { klassenListe } from '../data/class-catalog';
import { Competition, Meldung, PHASEN_ART_LABELS, Phase, PhasenArt, aktiveMeldungen } from '../data/competition-library';
import { Irm, Lauf, RennenStand, STATUS_REIHENFOLGE } from '../data/race.model';
import { sortierePhasen } from '../wizard/zeitplan-rules';
import { statusVon } from './zeiten';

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
export function ergebnisseDerKlasse(
  competition: Competition,
  stand: RennenStand,
  klasse: string,
  phasenListe?: Phase[],
  nurTeilnehmer = false,
): Ergebniszeile[] {
  const phasen = sortierePhasen(
    phasenListe ?? competition.zeitplan.filter((phase) => phase.klasse === klasse && phase.art === 'lauf'),
  );
  const teilnehmer = new Set<string>();
  for (const liste of competition.startlisten?.listen ?? []) {
    if (!phasen.some((phase) => phase.id === liste.phaseId)) continue;
    for (const eintrag of liste.eintraege) teilnehmer.add(eintrag.meldungId);
  }
  const nummern = new Map<string, number>();
  for (const liste of competition.startlisten?.listen ?? []) {
    for (const eintrag of liste.eintraege) nummern.set(eintrag.meldungId, eintrag.startnr);
  }

  const zeilen: Ergebniszeile[] = aktiveMeldungen(competition)
    .filter((meldung) => meldung.klasse === klasse && (!nurTeilnehmer || teilnehmer.has(meldung.id)))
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
    .filter((klasse) => aktiveMeldungen(competition).some((meldung) => meldung.klasse === klasse.key))
    .map((klasse) => ({ key: klasse.key, label: klasse.label }));
}


/**
 * Die Phasen, deren Ergebnis die Startliste einer Phase bestimmt. Läufe der Vorrunde haben keine Vorphase.
 * Hoffnungslauf: die Läufe. Halbfinale: die Läufe und der Hoffnungslauf. Finale: das Halbfinale (ohne Halbfinale die Läufe).
 */
export function quellphasen(competition: Competition, phase: Phase): Phase[] {
  if (phase.art === 'lauf') return [];
  const gleiche = competition.zeitplan.filter((eintrag) => eintrag.klasse === phase.klasse);
  const mit = (...arten: PhasenArt[]) => sortierePhasen(gleiche.filter((eintrag) => arten.includes(eintrag.art)));

  if (phase.art === 'hoffnungslauf') return mit('lauf');
  if (phase.art === 'halbfinale') return mit('lauf', 'hoffnungslauf');
  const halbfinale = mit('halbfinale');
  return halbfinale.length > 0 ? halbfinale : mit('lauf');
}

export interface Qualifikation {
  bereit: boolean;
  hinweis: string;
  /** Startreihenfolge: der Schlechteste zuerst, der Beste zuletzt. */
  reihenfolge: Ergebniszeile[];
}

/** Die besten n der Rangliste. Gleichstand am letzten Platz: alle Beteiligten kommen weiter, es gibt keine Nachrücker. */
function besteN(platziert: Ergebniszeile[], anzahl: number): Ergebniszeile[] {
  if (platziert.length === 0 || anzahl < 1) return [];
  const grenze = platziert[Math.min(anzahl, platziert.length) - 1]?.platz ?? 0;
  return platziert.filter((zeile) => (zeile.platz ?? Number.MAX_SAFE_INTEGER) <= grenze);
}

function fruehZustand(stand: RennenStand, phasen: Phase[]): Phase[] {
  return phasen.filter(
    (quelle) => STATUS_REIHENFOLGE.indexOf(statusVon(stand, quelle.id)) < STATUS_REIHENFOLGE.indexOf('vorlaeufig'),
  );
}

/**
 * Wer kommt in einen Hoffnungslauf, ein Halbfinale oder ein Finale? Es zählt das Ergebnis der Vorphase.
 * - Hoffnungslauf (nur Schüler): alle platzierten Starter der Qualifikation, die nicht direkt ins Halbfinale kommen.
 * - Halbfinale: die besten der Qualifikation (Zahl im Halbfinale) und, falls es einen Hoffnungslauf gibt,
 *   die besten des Hoffnungslaufs (Zahl im Hoffnungslauf).
 * - Finale: die besten des Halbfinales.
 * Gleichstand am letzten Platz: alle kommen weiter. Startfolge im Halbfinale und Finale: umgekehrt zum Ergebnis
 * (WR-KSL 3.5.2), der Beste startet zuletzt.
 */
export function qualifikationFuer(competition: Competition, stand: RennenStand, phase: Phase): Qualifikation {
  const quellen = quellphasen(competition, phase);
  if (quellen.length === 0) {
    return { bereit: false, hinweis: 'Es gibt keine Vorphase.', reihenfolge: [] };
  }

  const frueh = fruehZustand(stand, quellen);
  if (frueh.length > 0) {
    return {
      bereit: false,
      hinweis: `Die Vorphase (${frueh.map((quelle) => quelle.name).join(', ')}) muss mindestens vorläufig sein.`,
      reihenfolge: [],
    };
  }

  const gleiche = competition.zeitplan.filter((eintrag) => eintrag.klasse === phase.klasse);
  const laeufe = gleiche.filter((eintrag) => eintrag.art === 'lauf');
  const hoffnung = gleiche.find((eintrag) => eintrag.art === 'hoffnungslauf');
  const halbfinale = gleiche.find((eintrag) => eintrag.art === 'halbfinale');
  const qualiZeilen = ergebnisseDerKlasse(competition, stand, phase.klasse, laeufe);
  const qualiPlatziert = qualiZeilen.filter((zeile) => zeile.platz !== null);

  if (phase.art === 'hoffnungslauf') {
    const direkt = halbfinale?.qualifikanten ?? 0;
    if (direkt < 1) {
      return { bereit: false, hinweis: 'Die Zahl der direkten Qualifikanten fehlt im Halbfinale.', reihenfolge: [] };
    }
    const direktIds = new Set(besteN(qualiPlatziert, direkt).map((zeile) => zeile.meldung.id));
    const rest = qualiPlatziert.filter((zeile) => !direktIds.has(zeile.meldung.id));
    if (rest.length === 0) {
      return { bereit: false, hinweis: 'Alle platzierten Starter sind direkt im Halbfinale, ein Hoffnungslauf ist nicht nötig.', reihenfolge: [] };
    }
    return {
      bereit: true,
      hinweis: 'Die Startfolge im Hoffnungslauf ist umgekehrt zur Qualifikation (die Regel nennt dafür nichts Eigenes).',
      reihenfolge: [...rest].reverse(),
    };
  }

  if (phase.art === 'halbfinale') {
    const direkt = phase.qualifikanten ?? 0;
    if (direkt < 1) {
      return { bereit: false, hinweis: 'Die Zahl der Qualifikanten fehlt. Sie steht im Zeitplan des Wizards.', reihenfolge: [] };
    }
    if (qualiPlatziert.length === 0) {
      return { bereit: false, hinweis: 'In der Qualifikation gibt es noch keine platzierten Starter.', reihenfolge: [] };
    }
    const ausQuali = besteN(qualiPlatziert, direkt);
    let ausHoffnung: Ergebniszeile[] = [];
    if (hoffnung) {
      const hoffnungZeilen = ergebnisseDerKlasse(competition, stand, phase.klasse, [hoffnung], true);
      ausHoffnung = besteN(
        hoffnungZeilen.filter((zeile) => zeile.platz !== null),
        hoffnung.qualifikanten ?? 0,
      );
    }
    const alle = new Map<string, Ergebniszeile>();
    for (const zeile of [...ausQuali, ...ausHoffnung]) alle.set(zeile.meldung.id, zeile);

    // Startfolge nach der Qualifikation: wer dort am schlechtesten stand, startet zuerst.
    const rang = new Map(qualiZeilen.map((zeile, index) => [zeile.meldung.id, index]));
    const reihenfolge = [...alle.values()].sort(
      (a, b) => (rang.get(b.meldung.id) ?? Number.MAX_SAFE_INTEGER) - (rang.get(a.meldung.id) ?? Number.MAX_SAFE_INTEGER),
    );
    const sollOhne = direkt + (hoffnung?.qualifikanten ?? 0);
    return {
      bereit: true,
      hinweis:
        reihenfolge.length > sollOhne
          ? `${reihenfolge.length - sollOhne} Starter kommen wegen Gleichstand am letzten Platz zusätzlich weiter.`
          : '',
      reihenfolge,
    };
  }

  // Finale
  const anzahl = phase.qualifikanten ?? 0;
  if (anzahl < 1) {
    return { bereit: false, hinweis: 'Die Zahl der Qualifikanten fehlt. Sie steht im Zeitplan des Wizards.', reihenfolge: [] };
  }
  const zeilen = ergebnisseDerKlasse(competition, stand, phase.klasse, quellen, true);
  const platziert = zeilen.filter((zeile) => zeile.platz !== null);
  if (platziert.length === 0) {
    return { bereit: false, hinweis: 'In der Vorphase gibt es noch keine platzierten Starter.', reihenfolge: [] };
  }
  const weiter = besteN(platziert, anzahl);
  const mehr = weiter.length - Math.min(anzahl, platziert.length);
  return {
    bereit: true,
    hinweis: mehr > 0 ? `${mehr} Starter kommen wegen Gleichstand am letzten Platz zusätzlich weiter.` : '',
    reihenfolge: [...weiter].reverse(),
  };
}

export interface Gesamtzeile {
  meldung: Meldung;
  startnr: number | null;
  /** Endplatz der Klasse, null wenn nicht platziert. */
  platz: number | null;
  /** Höchste erreichte Stufe. */
  stufe: PhasenArt;
  /** Ergebnisse je Stufe, in der der Starter dabei war. */
  stufen: Partial<Record<PhasenArt, Ergebniszeile>>;
}

/** Von der letzten zur ersten Stufe. */
export const STUFEN_REIHENFOLGE: readonly PhasenArt[] = ['finale', 'halbfinale', 'hoffnungslauf', 'lauf'];

/**
 * Gesamtplatzierung einer Klasse mit Hoffnungslauf, Halbfinale oder Finale nach WR-KSL 3.6.1:
 * 1. Finalteilnehmer nach dem Finale, wer dort keine gültige Platzierung hat, nach dem Halbfinale.
 * 2. Halbfinalteilnehmer nach dem Halbfinale, wer dort keine gültige Platzierung hat, nach der Qualifikation.
 * 3. Alle übrigen nach der Qualifikation, bei Schülern (U12, U14) die übrigen nach dem Hoffnungslauf.
 * Ein Gleichstand innerhalb einer Gruppe bleibt gemeinsamer Platz. Ohne diese Stufen gibt es keine Gesamtwertung (null).
 */
export function gesamtwertung(competition: Competition, stand: RennenStand, klasse: string): Gesamtzeile[] | null {
  const phasen = competition.zeitplan.filter((phase) => phase.klasse === klasse);
  if (!phasen.some((phase) => phase.art !== 'lauf')) return null;

  const arten = STUFEN_REIHENFOLGE.filter((art) => phasen.some((phase) => phase.art === art));
  const proStufe = new Map<PhasenArt, Ergebniszeile[]>();
  for (const art of arten) {
    proStufe.set(
      art,
      ergebnisseDerKlasse(competition, stand, klasse, phasen.filter((phase) => phase.art === art), art !== 'lauf'),
    );
  }
  const zeile = (art: PhasenArt, id: string) => proStufe.get(art)?.find((eintrag) => eintrag.meldung.id === id);
  const rang = (art: PhasenArt, id: string) => zeile(art, id)?.platz ?? null;
  const mitHoffnungslauf = arten.includes('hoffnungslauf');

  interface Eintrag {
    gruppe: number;
    wert: number;
    zeile: Ergebniszeile;
    stufe: PhasenArt;
  }
  const mitPlatz: Eintrag[] = [];
  const ohnePlatz: Gesamtzeile[] = [];

  const alleMeldungen = proStufe.get('lauf') ?? [];
  const stufenVon = (id: string): Partial<Record<PhasenArt, Ergebniszeile>> => {
    const stufen: Partial<Record<PhasenArt, Ergebniszeile>> = {};
    for (const art of arten) {
      const eigene = zeile(art, id);
      if (eigene) stufen[art] = eigene;
    }
    return stufen;
  };

  for (const basis of alleMeldungen) {
    const id = basis.meldung.id;
    const imFinale = zeile('finale', id) !== undefined;
    const imHalbfinale = zeile('halbfinale', id) !== undefined;
    const imHoffnungslauf = zeile('hoffnungslauf', id) !== undefined;

    let gruppe: number;
    let wert: number | null;
    let stufe: PhasenArt;
    if (imFinale) {
      stufe = 'finale';
      wert = rang('finale', id);
      gruppe = 1;
      if (wert === null) {
        gruppe = 2;
        wert = rang('halbfinale', id) ?? rang('lauf', id);
      }
    } else if (imHalbfinale) {
      stufe = 'halbfinale';
      wert = rang('halbfinale', id);
      gruppe = 3;
      if (wert === null) {
        gruppe = 4;
        wert = rang('lauf', id);
      }
    } else if (imHoffnungslauf) {
      stufe = 'hoffnungslauf';
      gruppe = 5;
      wert = rang('hoffnungslauf', id);
    } else {
      stufe = 'lauf';
      gruppe = mitHoffnungslauf ? 6 : 5;
      wert = rang('lauf', id);
    }

    if (wert === null) {
      ohnePlatz.push({ meldung: basis.meldung, startnr: basis.startnr, platz: null, stufe, stufen: stufenVon(id) });
    } else {
      mitPlatz.push({ gruppe, wert, zeile: basis, stufe });
    }
  }

  mitPlatz.sort(
    (a, b) =>
      a.gruppe - b.gruppe || a.wert - b.wert || a.zeile.meldung.name.localeCompare(b.zeile.meldung.name, 'de'),
  );

  const ergebnis: Gesamtzeile[] = [];
  mitPlatz.forEach((eintrag, index) => {
    const davor = mitPlatz[index - 1];
    const davorPlatz = ergebnis[index - 1]?.platz ?? null;
    const gleich = davor !== undefined && davor.gruppe === eintrag.gruppe && davor.wert === eintrag.wert && davorPlatz !== null;
    ergebnis.push({
      meldung: eintrag.zeile.meldung,
      startnr: eintrag.zeile.startnr,
      platz: gleich ? davorPlatz : index + 1,
      stufe: eintrag.stufe,
      stufen: stufenVon(eintrag.zeile.meldung.id),
    });
  });

  return [...ergebnis, ...ohnePlatz.sort((a, b) => a.meldung.name.localeCompare(b.meldung.name, 'de'))];
}

export function stufenText(art: PhasenArt): string {
  return art === 'lauf' ? 'Vorrunde' : PHASEN_ART_LABELS[art];
}
