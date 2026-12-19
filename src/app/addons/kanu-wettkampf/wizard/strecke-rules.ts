import { Competition } from '../data/competition-library';
import { PruefErgebnis } from './pruef-ergebnis';

function istAnzahl(wert: number | null, minimum: number): boolean {
  return wert !== null && Number.isInteger(wert) && wert >= minimum;
}

export function validateStrecke(competition: Competition | undefined): PruefErgebnis {
  if (!competition) {
    return { errors: ['Wettkampf nicht gefunden.'], hints: [] };
  }

  const { tore, aufwaerts, laenge, zielabstand } = competition.strecke;
  const errors: string[] = [];
  const hints: string[] = [];

  if (!istAnzahl(tore, 1)) {
    errors.push('Bitte die Anzahl der Tore als ganze Zahl eingeben.');
  }
  if (!istAnzahl(aufwaerts, 0)) {
    errors.push('Bitte die Anzahl der Aufwärtstore als ganze Zahl eingeben (0 ist erlaubt).');
  }
  if (laenge === null || laenge <= 0) {
    errors.push('Bitte die Länge der Strecke in Metern eingeben.');
  }
  if (zielabstand === null || zielabstand < 0) {
    errors.push('Bitte den Abstand des letzten Tores zum Ziel in Metern eingeben.');
  }
  if (errors.length === 0 && (aufwaerts as number) > (tore as number)) {
    errors.push('Es kann nicht mehr Aufwärtstore als Tore geben.');
  }
  if (errors.length === 0 && competition.strecke.richtungen.length > 0) {
    const richtungen = competition.strecke.richtungen;
    if (richtungen.length !== (tore as number)) {
      errors.push(`Die Torliste hat ${richtungen.length} Einträge, die Strecke aber ${tore} Tore. Bitte die Torliste anpassen.`);
    } else if (richtungen.filter((richtung) => richtung === 'auf').length !== (aufwaerts as number)) {
      errors.push('Die Zahl der Aufwärtstore stimmt nicht mit der Torliste überein.');
    }
  }
  if (errors.length === 0 && competition.strecke.sektoren.some((ende) => ende < 1 || ende > (tore as number))) {
    errors.push('Ein Abschnittsende liegt außerhalb der Strecke.');
  }
  if (errors.length > 0) {
    return { errors, hints };
  }

  const t = tore as number;
  const a = aufwaerts as number;
  const l = laenge as number;
  const z = zielabstand as number;
  const profil = competition.regelprofil;

  if (profil === 'dkv-veranstaltung' || profil === 'dkv-dm') {
    if (t < 18 || t > 25) {
      hints.push(`DKV-Veranstaltung: 18 bis 25 Tore vorgesehen (WR-KSL 1.10.2.1.5), eingegeben sind ${t}.`);
    }
    if (a !== 6 && a !== 8) {
      hints.push(`DKV-Veranstaltung: 6 oder 8 Aufwärtstore vorgesehen (WR-KSL 1.10.2.1.5), eingegeben sind ${a}.`);
    }
  } else if (profil === 'dkv-allgemein') {
    if (t < 15 || t > 25) {
      hints.push(`Allgemeine Veranstaltung: 15 bis 25 Tore vorgesehen (WR-KSL 7.4.1), eingegeben sind ${t}.`);
    }
    if (a < 4) {
      hints.push(`Allgemeine Veranstaltung: mindestens 4 Aufwärtstore vorgesehen (WR-KSL 7.4.1), eingegeben sind ${a}.`);
    }
  } else if (profil === 'dkv-schuelerspiele') {
    if (t < 12 || t > 18) {
      hints.push(`Schülerspiele: 12 bis 18 Tore vorgesehen (WR-KSL 8.3.2), eingegeben sind ${t}.`);
    }
    if (a > 4) {
      hints.push(`Schülerspiele: höchstens 4 Aufwärtstore vorgesehen (WR-KSL 8.3.2), eingegeben sind ${a}.`);
    }
  } else if (profil) {
    hints.push('Für dieses Regelprofil ist die Streckenprüfung noch nicht hinterlegt.');
  } else {
    hints.push('Ohne Regelprofil gibt es keine Regelprüfung. Das Profil wählst du im Schritt Veranstaltung.');
  }

  if (profil?.startsWith('dkv-')) {
    if (l < 150 || l > 400) {
      hints.push(`Länge 150 bis 400 m vorgesehen (WR-KSL 1.10.2.1.4), eingegeben sind ${l} m.`);
    }
    if (z < 10) {
      hints.push(`Das letzte Tor soll mindestens 10 m vor dem Ziel stehen (WR-KSL 1.10.2.1.6), eingegeben sind ${z} m.`);
    }
  }

  if (competition.strecke.richtungen.length === 0) {
    hints.push('Richtung je Tor und Abschnitte sind noch nicht erfasst. Torrichter-Geräte können dann keinen Abschnitt wählen.');
  }

  return { errors, hints };
}
