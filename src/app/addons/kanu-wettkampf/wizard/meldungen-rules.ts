import {
  ALTERSKLASSEN,
  KlassenEintrag,
  alterDerKlasse,
  bootDerKlasse,
  klassenLabel,
  klassenListe,
  passtZurAltersklasse,
  saisonjahr,
} from '../data/class-catalog';
import { Competition, Meldung, aktiveMeldungen } from '../data/competition-library';
import { PruefErgebnis, kurz } from './pruef-ergebnis';

function vollerName(meldung: Meldung): string {
  return `${meldung.vorname} ${meldung.name}`.trim();
}

export function validateMeldungen(competition: Competition | undefined): PruefErgebnis {
  if (!competition) {
    return { errors: ['Wettkampf nicht gefunden.'], hints: [] };
  }

  const errors: string[] = [];
  const hints: string[] = [];
  const meldungen = aktiveMeldungen(competition);
  const nachmeldungen = meldungen.filter((meldung) => meldung.status === 'nachgemeldet');
  const erlaubt = new Set(klassenListe(competition.klassen).map((klasse) => klasse.key));

  if (meldungen.length === 0) {
    errors.push('Bitte mindestens eine Meldung erfassen (abgemeldete Boote zählen nicht).');
    return { errors, hints };
  }

  const verwaist = meldungen.filter((meldung) => !erlaubt.has(meldung.klasse));
  if (verwaist.length > 0) {
    errors.push(
      `${verwaist.length} Meldung(en) gehören zu Klassen, die nicht mehr ausgewählt sind (${kurz(
        verwaist.map(vollerName),
      )}). Bitte im Schritt Klassen wieder auswählen oder die Meldung löschen.`,
    );
  }

  const saison = saisonjahr(competition.von);
  const unpassend = meldungen.filter((meldung) => {
    const alterId = alterDerKlasse(meldung.klasse);
    return ALTERSKLASSEN.some((klasse) => klasse.id === alterId) && !passtZurAltersklasse(alterId, saison - meldung.geburtsjahr);
  });
  if (unpassend.length > 0) {
    hints.push(
      `${unpassend.length} Meldung(en) passen nicht zur Altersklasse (Alter im Kalenderjahr ${saison}): ${kurz(
        unpassend.map(vollerName),
      )}.`,
    );
  }

  if (nachmeldungen.length > 0) {
    hints.push(
      `${nachmeldungen.length} Nachmeldung(en) ohne Anspruch auf einen leistungsgerechten Startplatz: ${kurz(nachmeldungen.map(vollerName))}.`,
    );
  }

  const gesehen = new Map<string, number>();
  for (const meldung of meldungen) {
    const schluessel = `${meldung.name}|${meldung.vorname}|${meldung.klasse}`.toLowerCase();
    gesehen.set(schluessel, (gesehen.get(schluessel) ?? 0) + 1);
  }
  const doppelte = meldungen.filter(
    (meldung) => (gesehen.get(`${meldung.name}|${meldung.vorname}|${meldung.klasse}`.toLowerCase()) ?? 0) > 1,
  );
  if (doppelte.length > 0) {
    hints.push(`Doppelte Meldungen in derselben Klasse: ${kurz([...new Set(doppelte.map(vollerName))])}.`);
  }

  const proPerson = new Map<string, Meldung[]>();
  for (const meldung of meldungen) {
    const schluessel = `${meldung.name}|${meldung.vorname}|${meldung.geburtsjahr}`.toLowerCase();
    proPerson.set(schluessel, [...(proPerson.get(schluessel) ?? []), meldung]);
  }
  const doppelstart: string[] = [];
  for (const gruppe of proPerson.values()) {
    const erste = gruppe[0];
    if (!erste) continue;
    const verschieden = gruppe.some(
      (andere) =>
        bootDerKlasse(andere.klasse) === bootDerKlasse(erste.klasse) &&
        alterDerKlasse(andere.klasse) !== alterDerKlasse(erste.klasse),
    );
    if (verschieden) doppelstart.push(vollerName(erste));
  }
  if (doppelstart.length > 0) {
    hints.push(
      `Doppelstart in verschiedenen Altersklassen derselben Bootsklasse ist nicht vorgesehen: ${kurz(doppelstart)}.`,
    );
  }

  return { errors, hints };
}

export interface ImportErgebnis {
  meldungen: Omit<Meldung, 'id' | 'status'>[];
  fehler: string[];
}

/**
 * Liest eingefügte Tabellenzeilen (Tab oder Semikolon getrennt).
 * Spalten: Familienname, Vorname, Verein, Geburtsjahr, Klasse (Name wie in der Auswahl).
 */
export function parseMeldungenText(text: string, klassen: KlassenEintrag[], saison: number): ImportErgebnis {
  const meldungen: Omit<Meldung, 'id' | 'status'>[] = [];
  const fehler: string[] = [];
  const zeilen = text.split(/\r?\n/);

  zeilen.forEach((roh, index) => {
    const zeile = roh.trim();
    if (!zeile) return;

    const spalten = (zeile.includes('\t') ? zeile.split('\t') : zeile.split(';')).map((spalte) => spalte.trim());
    const nummer = index + 1;

    if (spalten.length < 5) {
      fehler.push(`Zeile ${nummer}: 5 Spalten erwartet (Familienname; Vorname; Verein; Geburtsjahr; Klasse).`);
      return;
    }

    const [name = '', vorname = '', verein = '', jahrText = '', klasseText = ''] = spalten;

    if (index === 0 && !/^\d{4}$/.test(jahrText)) {
      return;
    }

    const jahr = Number(jahrText);
    if (!/^\d{4}$/.test(jahrText) || jahr < 1900 || jahr > saison) {
      fehler.push(`Zeile ${nummer}: Geburtsjahr "${jahrText}" ist ungültig.`);
      return;
    }
    if (!name || !vorname || !verein) {
      fehler.push(`Zeile ${nummer}: Familienname, Vorname und Verein dürfen nicht leer sein.`);
      return;
    }

    const klasse = klassen.find(
      (eintrag) => eintrag.label.toLowerCase() === klasseText.toLowerCase() || eintrag.key === klasseText,
    );
    if (!klasse) {
      fehler.push(`Zeile ${nummer}: Klasse "${klasseText}" ist nicht ausgewählt (zum Beispiel "${klassenLabel('K1-m|U14')}").`);
      return;
    }

    meldungen.push({ name, vorname, verein, geburtsjahr: jahr, klasse: klasse.key });
  });

  return { meldungen, fehler };
}
