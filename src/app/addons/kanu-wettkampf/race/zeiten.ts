import { Competition, Meldung, Phase } from '../data/competition-library';
import { Lauf, PhasenStatus, RennenStand } from '../data/race.model';
import { startzeitFuer } from '../wizard/startlisten';

/** Sekunden mit Hundertsteln, z. B. 92.45. Hundertstel werden abgeschnitten, nicht gerundet. */
export function formatZeit(ms: number | null | undefined): string {
  if (ms === null || ms === undefined) return '–';
  const hundertstel = Math.floor(ms / 10);
  return `${Math.floor(hundertstel / 100)}.${String(hundertstel % 100).padStart(2, '0')}`;
}

/**
 * Liest eine Zeiteingabe: "92.45", "92,45" oder "1:32.45".
 * Ergebnis: Millisekunden, null bei leerer Eingabe, undefined bei ungültiger Eingabe.
 */
export function parseZeitText(text: string): number | null | undefined {
  const roh = text.trim().replace(',', '.');
  if (roh === '') return null;

  const treffer = /^(?:(\d+):)?(\d+)(?:\.(\d{1,3}))?$/.exec(roh);
  if (!treffer) return undefined;

  const minuten = treffer[1] ? Number(treffer[1]) : 0;
  const sekunden = Number(treffer[2]);
  if (treffer[1] && sekunden > 59) return undefined;

  const bruchteil = treffer[3] ? Number(treffer[3].padEnd(3, '0')) : 0;
  return (minuten * 60 + sekunden) * 1000 + bruchteil;
}

/** Countdown als mm:ss. Negative Werte (überfällig) mit Plus davor. */
export function formatCountdown(ms: number): string {
  const vorzeichen = ms < 0 ? '+' : '';
  const gesamt = Math.floor(Math.abs(ms) / 1000);
  const minuten = Math.floor(gesamt / 60);
  const sekunden = gesamt % 60;
  return `${vorzeichen}${String(minuten).padStart(2, '0')}:${String(sekunden).padStart(2, '0')}`;
}

export function uhrzeit(ms: number): string {
  return new Date(ms).toLocaleTimeString('de-DE', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

export function statusVon(stand: RennenStand, phaseId: string): PhasenStatus {
  return stand.phasen.find((eintrag) => eintrag.phaseId === phaseId)?.status ?? 'geplant';
}

export function findeLauf(stand: RennenStand, phaseId: string, entryId: string): Lauf | undefined {
  return stand.laeufe.find((lauf) => lauf.phaseId === phaseId && lauf.entryId === entryId);
}

export interface Startplatz {
  phase: Phase;
  meldung: Meldung;
  position: number;
  startnr: number;
  /** Geplante Startzeit in Millisekunden, inklusive Startverzögerung für noch nicht gestartete Boote. */
  geplantMs: number;
  lauf: Lauf | undefined;
}

/** Alle Startplätze aller Phasen in zeitlicher Reihenfolge. */
export function startplaetze(competition: Competition, stand: RennenStand): Startplatz[] {
  if (!competition.startlisten) return [];

  const meldungen = new Map(competition.meldungen.map((meldung) => [meldung.id, meldung]));
  const phasen = new Map(competition.zeitplan.map((phase) => [phase.id, phase]));
  const laeufe = new Map(stand.laeufe.map((lauf) => [`${lauf.phaseId}|${lauf.entryId}`, lauf]));
  const ergebnis: Startplatz[] = [];

  for (const liste of competition.startlisten.listen) {
    const phase = phasen.get(liste.phaseId);
    if (!phase) continue;

    for (const eintrag of liste.eintraege) {
      const meldung = meldungen.get(eintrag.meldungId);
      if (!meldung || meldung.status === 'abgemeldet') continue;

      const lauf = laeufe.get(`${phase.id}|${meldung.id}`);
      const plan = new Date(`${phase.datum}T${startzeitFuer(phase, eintrag.position)}`).getTime();
      const verschiebung = lauf?.startMs ? 0 : stand.verzoegerungS * 1000;
      ergebnis.push({
        phase,
        meldung,
        position: eintrag.position,
        startnr: eintrag.startnr,
        geplantMs: plan + verschiebung,
        lauf,
      });
    }
  }

  return ergebnis.sort((a, b) => a.geplantMs - b.geplantMs);
}

/** Noch nicht gestartet und nicht abgemeldet, in einer Phase, die nicht offiziell gesperrt ist. */
export function istOffen(platz: Startplatz, stand: RennenStand): boolean {
  return !platz.lauf?.startMs && !platz.lauf?.irm && statusVon(stand, platz.phase.id) !== 'offiziell';
}

/** Gestartet, aber weder im Ziel noch mit Kennzeichen. */
export function istAufStrecke(platz: Startplatz): boolean {
  return !!platz.lauf?.startMs && platz.lauf.laufzeitMs === null && !platz.lauf.irm;
}
