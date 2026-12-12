import { Competition } from '../data/competition-library';
import { PruefErgebnis } from './pruef-ergebnis';

export function validateKlassen(competition: Competition | undefined): PruefErgebnis {
  if (!competition) {
    return { errors: ['Wettkampf nicht gefunden.'], hints: [] };
  }

  const errors: string[] = [];
  if (competition.klassen.boote.length === 0) {
    errors.push('Bitte mindestens eine Bootsklasse wählen.');
  }
  if (competition.klassen.alter.length === 0) {
    errors.push('Bitte mindestens eine Altersklasse wählen.');
  }

  return { errors, hints: [] };
}
