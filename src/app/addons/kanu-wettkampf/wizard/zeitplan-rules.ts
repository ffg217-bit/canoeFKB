import { klassenLabel, klassenListe } from '../data/class-catalog';
import { Competition, Phase, neueId } from '../data/competition-library';
import { PruefErgebnis, kurz } from './pruef-ergebnis';
import { formatDatum, formatMinuten, parseZeit } from './time-utils';

export function phasenLabel(phase: Phase): string {
  return `${phase.name} · ${klassenLabel(phase.klasse)}`;
}

export function sortierePhasen(phasen: readonly Phase[]): Phase[] {
  return [...phasen].sort((a, b) => `${a.datum} ${a.startzeit}`.localeCompare(`${b.datum} ${b.startzeit}`));
}

function anzahlBoote(competition: Competition, klasse: string): number {
  return competition.meldungen.filter((meldung) => meldung.klasse === klasse).length;
}

export function validateZeitplan(competition: Competition | undefined): PruefErgebnis {
  if (!competition) {
    return { errors: ['Wettkampf nicht gefunden.'], hints: [] };
  }

  const errors: string[] = [];
  const hints: string[] = [];
  const phasen = competition.zeitplan;
  const erlaubt = new Set(klassenListe(competition.klassen).map((klasse) => klasse.key));
  const belegt = new Set(competition.meldungen.map((meldung) => meldung.klasse));

  if (phasen.length === 0) {
    errors.push('Bitte mindestens eine Phase anlegen. Der Vorschlag erzeugt Lauf 1 und Lauf 2 für alle Klassen mit Meldungen.');
    return { errors, hints };
  }

  const fremde = phasen.filter((phase) => !erlaubt.has(phase.klasse));
  if (fremde.length > 0) {
    errors.push(`${fremde.length} Phase(n) gehören zu Klassen, die nicht mehr ausgewählt sind.`);
  }

  const ohnePhase = [...belegt].filter((klasse) => erlaubt.has(klasse) && !phasen.some((phase) => phase.klasse === klasse));
  if (ohnePhase.length > 0) {
    errors.push(`Für diese Klassen mit Meldungen fehlt eine Phase: ${kurz(ohnePhase.map(klassenLabel))}.`);
  }

  const ausserhalb = phasen.filter((phase) => !phase.datum || phase.datum < competition.von || phase.datum > competition.bis);
  if (ausserhalb.length > 0) {
    errors.push(
      `${ausserhalb.length} Phase(n) liegen außerhalb des Zeitraums ${formatDatum(competition.von)} bis ${formatDatum(competition.bis)}.`,
    );
  }

  const ohneZeit = phasen.filter((phase) => parseZeit(phase.startzeit) === null);
  if (ohneZeit.length > 0) {
    errors.push(`Bei ${ohneZeit.length} Phase(n) fehlt eine gültige Startzeit.`);
  }

  const ohneIntervall = phasen.filter((phase) => phase.intervallS === null || phase.intervallS < 1);
  if (ohneIntervall.length > 0) {
    errors.push(`Bei ${ohneIntervall.length} Phase(n) fehlt ein Startintervall in Sekunden.`);
  }

  if (errors.length > 0) {
    return { errors, hints };
  }

  const profil = competition.regelprofil ?? '';

  if (profil === 'dkv-veranstaltung' || profil === 'dkv-dm' || profil.startsWith('icf-')) {
    const zuKurz = phasen.filter((phase) => (phase.intervallS as number) < 45);
    if (zuKurz.length > 0) {
      hints.push(
        `Startintervall unter 45 s bei ${zuKurz.length} Phase(n). Für Einzelstarts sind mindestens 45 s vorgesehen, bei DKV-Veranstaltungen 60 s.`,
      );
    }
  }

  if (profil === 'dkv-veranstaltung') {
    const zuNah: string[] = [];
    for (const klasse of belegt) {
      const lauf1 = phasen.find((phase) => phase.klasse === klasse && phase.name === 'Lauf 1');
      const lauf2 = phasen.find((phase) => phase.klasse === klasse && phase.name === 'Lauf 2');
      if (!lauf1 || !lauf2 || lauf1.datum !== lauf2.datum) continue;
      const abstand = (parseZeit(lauf2.startzeit) as number) - (parseZeit(lauf1.startzeit) as number);
      if (abstand < 60) zuNah.push(klassenLabel(klasse));
    }
    if (zuNah.length > 0) {
      hints.push(`Zwischen Lauf 1 und Lauf 2 sollen mindestens 60 Minuten liegen: ${kurz(zuNah)}.`);
    }
  }

  const sortiert = sortierePhasen(phasen);
  const ueberschneidungen: string[] = [];
  for (let i = 1; i < sortiert.length; i++) {
    const davor = sortiert[i - 1];
    const danach = sortiert[i];
    if (!davor || !danach || davor.datum !== danach.datum) continue;
    const ende =
      (parseZeit(davor.startzeit) as number) * 60 + anzahlBoote(competition, davor.klasse) * (davor.intervallS as number);
    if ((parseZeit(danach.startzeit) as number) * 60 < ende) {
      ueberschneidungen.push(`${phasenLabel(davor)} und ${phasenLabel(danach)}`);
    }
  }
  if (ueberschneidungen.length > 0) {
    hints.push(`Diese Phasen überschneiden sich zeitlich: ${kurz(ueberschneidungen, 2)}.`);
  }

  return { errors, hints };
}

function dauerMinuten(competition: Competition, klasse: string, intervallS: number): number {
  return Math.ceil((anzahlBoote(competition, klasse) * intervallS) / 60);
}

/**
 * Vorschlag: Lauf 1 und Lauf 2 für jede Klasse mit Meldungen, 60 s Startintervall.
 * Bei mehrtägigen Wettkämpfen liegt Lauf 2 am letzten Tag, sonst mit Pause am selben Tag.
 */
export function erzeugeZeitplanVorschlag(competition: Competition): Phase[] {
  const klassen = klassenListe(competition.klassen).filter((klasse) => anzahlBoote(competition, klasse.key) > 0);
  const intervallS = 60;
  const puffer = 10;
  const beginn = 9 * 60;
  const eintaegig = competition.von === competition.bis;
  const phasen: Phase[] = [];
  const lauf1Beginn = new Map<string, number>();

  let minuten = beginn;
  for (const klasse of klassen) {
    lauf1Beginn.set(klasse.key, minuten);
    phasen.push({
      id: neueId('p'),
      klasse: klasse.key,
      name: 'Lauf 1',
      datum: competition.von,
      startzeit: formatMinuten(minuten),
      intervallS,
    });
    minuten += dauerMinuten(competition, klasse.key, intervallS) + puffer;
  }

  minuten = eintaegig ? minuten + 30 : beginn;
  for (const klasse of klassen) {
    if (eintaegig) {
      minuten = Math.max(minuten, (lauf1Beginn.get(klasse.key) ?? 0) + 60);
    }
    phasen.push({
      id: neueId('p'),
      klasse: klasse.key,
      name: 'Lauf 2',
      datum: eintaegig ? competition.von : competition.bis,
      startzeit: formatMinuten(minuten),
      intervallS,
    });
    minuten += dauerMinuten(competition, klasse.key, intervallS) + puffer;
  }

  return phasen;
}
