import { alterDerKlasse, klassenLabel, klassenListe } from '../data/class-catalog';
import { Competition, PHASEN_ART_LABELS, Phase, aktiveMeldungen, neueId } from '../data/competition-library';
import { dmStarterzahlen, istSchuelerKlasse } from './dm-tabelle';
import { PruefErgebnis, kurz } from './pruef-ergebnis';
import { formatDatum, formatMinuten, parseZeit } from './time-utils';

export function phasenLabel(phase: Phase): string {
  return `${phase.name} · ${klassenLabel(phase.klasse)}`;
}

export function sortierePhasen(phasen: readonly Phase[]): Phase[] {
  return [...phasen].sort((a, b) => `${a.datum} ${a.startzeit}`.localeCompare(`${b.datum} ${b.startzeit}`));
}

function anzahlBoote(competition: Competition, klasse: string): number {
  return aktiveMeldungen(competition).filter((meldung) => meldung.klasse === klasse).length;
}

export function validateZeitplan(competition: Competition | undefined): PruefErgebnis {
  if (!competition) {
    return { errors: ['Wettkampf nicht gefunden.'], hints: [] };
  }

  const errors: string[] = [];
  const hints: string[] = [];
  const phasen = competition.zeitplan;
  const erlaubt = new Set(klassenListe(competition.klassen).map((klasse) => klasse.key));
  const belegt = new Set(aktiveMeldungen(competition).map((meldung) => meldung.klasse));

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

  for (const klasse of new Set(phasen.map((phase) => phase.klasse))) {
    const eigene = phasen.filter((phase) => phase.klasse === klasse);
    const name = klassenLabel(klasse);
    const halbfinals = eigene.filter((phase) => phase.art === 'halbfinale');
    const finals = eigene.filter((phase) => phase.art === 'finale');
    const hoffnungen = eigene.filter((phase) => phase.art === 'hoffnungslauf');
    if (hoffnungen.length > 1) errors.push(`${name}: Es ist nur ein Hoffnungslauf vorgesehen.`);
    if (hoffnungen.length > 0 && halbfinals.length === 0) {
      errors.push(`${name}: Ein Hoffnungslauf braucht ein Halbfinale, in das er führt.`);
    }
    if (halbfinals.length > 1) errors.push(`${name}: Es ist nur ein Halbfinale vorgesehen.`);
    if (finals.length > 1) errors.push(`${name}: Es ist nur ein Finale vorgesehen.`);
    if ((halbfinals.length > 0 || finals.length > 0 || hoffnungen.length > 0) && !eigene.some((phase) => phase.art === 'lauf')) {
      errors.push(`${name}: Hoffnungslauf, Halbfinale und Finale brauchen einen Lauf davor.`);
    }
    for (const phase of [...hoffnungen, ...halbfinals, ...finals]) {
      if (phase.qualifikanten === null || !Number.isInteger(phase.qualifikanten) || phase.qualifikanten < 1) {
        errors.push(`${name}: Bei ${phase.name} fehlt die Zahl der Qualifikanten.`);
      }
    }
  }

  if (errors.length > 0) {
    return { errors, hints };
  }

  const profil = competition.regelprofil ?? '';

  const reihenfolge = (art: Phase['art']): number =>
    art === 'lauf' ? 0 : art === 'hoffnungslauf' ? 1 : art === 'halbfinale' ? 2 : 3;
  const durcheinander: string[] = [];
  for (const klasse of new Set(phasen.map((phase) => phase.klasse))) {
    const eigene = sortierePhasen(phasen.filter((phase) => phase.klasse === klasse));
    for (let i = 1; i < eigene.length; i++) {
      const davor = eigene[i - 1];
      const danach = eigene[i];
      if (davor && danach && reihenfolge(danach.art) < reihenfolge(davor.art)) {
        durcheinander.push(klassenLabel(klasse));
        break;
      }
    }
  }
  if (durcheinander.length > 0) {
    hints.push(`Hoffnungslauf, Halbfinale und Finale sollen in dieser Reihenfolge nach den Läufen liegen: ${kurz(durcheinander)}.`);
  }

  if (profil === 'icf-1') {
    if (phasen.some((phase) => phase.art === 'halbfinale' && phase.qualifikanten !== 30)) {
      hints.push('ICF Level 1: Halbfinale mit 30 Startern vorgesehen.');
    }
  }
  if (profil.startsWith('icf-')) {
    if (phasen.some((phase) => phase.art === 'finale' && phase.qualifikanten !== 12)) {
      hints.push('ICF: Finale mit 12 Startern vorgesehen.');
    }
  }
  if (profil === 'dkv-dm') {
    const abweichungen: string[] = [];
    for (const klasse of new Set(phasen.map((phase) => phase.klasse))) {
      const eigene = phasen.filter((phase) => phase.klasse === klasse);
      if (!eigene.some((phase) => phase.art !== 'lauf')) continue;

      const boote = anzahlBoote(competition, klasse);
      const soll = dmStarterzahlen(boote, istSchuelerKlasse(alterDerKlasse(klasse)));
      if (!soll) {
        abweichungen.push(`${klassenLabel(klasse)}: Für ${boote} Boote nennt die Tabelle keine Zahlen`);
        continue;
      }
      const halbfinale = eigene.find((phase) => phase.art === 'halbfinale');
      const hoffnung = eigene.find((phase) => phase.art === 'hoffnungslauf');
      const finale = eigene.find((phase) => phase.art === 'finale');
      const halbfinaleIst = (halbfinale?.qualifikanten ?? 0) + (hoffnung?.qualifikanten ?? 0);
      if (halbfinale && (halbfinaleIst !== soll.halbfinale || (halbfinale.qualifikanten ?? 0) !== soll.quali)) {
        abweichungen.push(
          `${klassenLabel(klasse)}: Bei ${boote} Booten Halbfinale mit ${soll.halbfinale} (${soll.quali} aus der Qualifikation${soll.hoffnung > 0 ? `, ${soll.hoffnung} aus dem Hoffnungslauf` : ''})`,
        );
      } else if (!hoffnung && soll.hoffnung > 0) {
        abweichungen.push(`${klassenLabel(klasse)}: Bei ${boote} Booten ist ein Hoffnungslauf vorgesehen`);
      }
      if (finale && (finale.qualifikanten ?? 0) !== soll.finale) {
        abweichungen.push(`${klassenLabel(klasse)}: Bei ${boote} Booten Finale mit ${soll.finale}`);
      }
    }
    if (abweichungen.length > 0) {
      hints.push(`Deutsche Meisterschaft, Tabelle in WR-KSL 3.4.3: ${kurz(abweichungen, 2)}.`);
    }
  }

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
 * Vorschlag für den Zeitplan:
 * - "laeufe": Lauf 1 und Lauf 2 für jede Klasse mit Meldungen, 60 s Startintervall.
 *   Bei mehrtägigen Wettkämpfen liegt Lauf 2 am letzten Tag, sonst mit Pause am selben Tag.
 * - "finale": Vorlauf, Halbfinale (30) und Finale (12) wie bei ICF Level 1. Die Zahlen sind anpassbar.
 */
export type ZeitplanVariante = 'laeufe' | 'finale' | 'dm';

function neuePhase(
  competition: Competition,
  klasse: string,
  name: string,
  art: Phase['art'],
  datum: string,
  minuten: number,
  intervallS: number,
  qualifikanten: number | null,
): Phase {
  void competition;
  return { id: neueId('p'), klasse, name, art, qualifikanten, datum, startzeit: formatMinuten(minuten), intervallS };
}

export function erzeugeZeitplanVorschlag(competition: Competition, variante: ZeitplanVariante = 'laeufe'): Phase[] {
  const klassen = klassenListe(competition.klassen).filter((klasse) => anzahlBoote(competition, klasse.key) > 0);
  const intervallS = 60;
  const puffer = 10;
  const beginn = 9 * 60;
  const eintaegig = competition.von === competition.bis;
  const phasen: Phase[] = [];

  if (variante === 'dm') {
    // Deutsche Meisterschaft: Qualifikation, bei U12 und U14 Hoffnungslauf, Halbfinale und Finale mit den Zahlen
    // der Tabelle in WR-KSL 3.4.3. Bei weniger als 5 Booten gibt es nur die Qualifikation.
    const zahlen = new Map(
      klassen.map((klasse) => [
        klasse.key,
        dmStarterzahlen(anzahlBoote(competition, klasse.key), istSchuelerKlasse(alterDerKlasse(klasse.key))),
      ]),
    );
    const spaetTag = eintaegig ? competition.von : competition.bis;

    let minuten = beginn;
    for (const klasse of klassen) {
      phasen.push(neuePhase(competition, klasse.key, 'Qualifikation', 'lauf', competition.von, minuten, intervallS, null));
      minuten += dauerMinuten(competition, klasse.key, intervallS) + puffer;
    }

    minuten = eintaegig ? minuten + 30 : beginn;
    for (const klasse of klassen) {
      const z = zahlen.get(klasse.key);
      if (!z || z.hoffnung === 0) continue;
      const teilnehmer = Math.max(0, anzahlBoote(competition, klasse.key) - z.quali);
      phasen.push(neuePhase(competition, klasse.key, 'Hoffnungslauf', 'hoffnungslauf', spaetTag, minuten, intervallS, z.hoffnung));
      minuten += Math.ceil((teilnehmer * intervallS) / 60) + puffer;
    }

    minuten += 30;
    for (const klasse of klassen) {
      const z = zahlen.get(klasse.key);
      if (!z) continue;
      phasen.push(neuePhase(competition, klasse.key, 'Halbfinale', 'halbfinale', spaetTag, minuten, intervallS, z.quali));
      minuten += Math.ceil((z.halbfinale * intervallS) / 60) + puffer;
    }

    minuten += 30;
    for (const klasse of klassen) {
      const z = zahlen.get(klasse.key);
      if (!z) continue;
      phasen.push(neuePhase(competition, klasse.key, 'Finale', 'finale', spaetTag, minuten, intervallS, z.finale));
      minuten += Math.ceil((z.finale * intervallS) / 60) + puffer;
    }
    return phasen;
  }

  if (variante === 'finale') {
    let minuten = beginn;
    for (const klasse of klassen) {
      phasen.push(neuePhase(competition, klasse.key, 'Vorlauf', 'lauf', competition.von, minuten, intervallS, null));
      minuten += dauerMinuten(competition, klasse.key, intervallS) + puffer;
    }

    minuten = eintaegig ? minuten + 30 : beginn;
    const spaetTag = eintaegig ? competition.von : competition.bis;
    for (const klasse of klassen) {
      const boote = anzahlBoote(competition, klasse.key);
      const halbfinale = Math.min(30, boote);
      phasen.push(neuePhase(competition, klasse.key, 'Halbfinale', 'halbfinale', spaetTag, minuten, intervallS, halbfinale));
      minuten += Math.ceil((halbfinale * intervallS) / 60) + puffer;
    }

    minuten += 30;
    for (const klasse of klassen) {
      const finale = Math.min(12, anzahlBoote(competition, klasse.key));
      phasen.push(neuePhase(competition, klasse.key, 'Finale', 'finale', spaetTag, minuten, intervallS, finale));
      minuten += Math.ceil((finale * intervallS) / 60) + puffer;
    }
    return phasen;
  }

  const lauf1Beginn = new Map<string, number>();
  let minuten = beginn;
  for (const klasse of klassen) {
    lauf1Beginn.set(klasse.key, minuten);
    phasen.push(neuePhase(competition, klasse.key, 'Lauf 1', 'lauf', competition.von, minuten, intervallS, null));
    minuten += dauerMinuten(competition, klasse.key, intervallS) + puffer;
  }

  minuten = eintaegig ? minuten + 30 : beginn;
  for (const klasse of klassen) {
    if (eintaegig) {
      minuten = Math.max(minuten, (lauf1Beginn.get(klasse.key) ?? 0) + 60);
    }
    phasen.push(
      neuePhase(competition, klasse.key, 'Lauf 2', 'lauf', eintaegig ? competition.von : competition.bis, minuten, intervallS, null),
    );
    minuten += dauerMinuten(competition, klasse.key, intervallS) + puffer;
  }

  return phasen;
}

export function artText(art: Phase['art']): string {
  return PHASEN_ART_LABELS[art];
}
