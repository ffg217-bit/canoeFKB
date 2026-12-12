import { Competition } from '../data/competition-library';

/** Liefert alle Probleme des Schritts "Veranstaltung". Leere Liste heißt: alles in Ordnung. */
export function validateVeranstaltung(competition: Competition | undefined): string[] {
  if (!competition) {
    return ['Wettkampf nicht gefunden.'];
  }

  const errors: string[] = [];

  if (!competition.titel.trim()) {
    errors.push('Bitte einen Titel eingeben.');
  }
  if (!competition.von) {
    errors.push('Bitte ein Startdatum wählen.');
  }
  if (!competition.bis) {
    errors.push('Bitte ein Enddatum wählen.');
  }
  if (competition.von && competition.bis && competition.bis < competition.von) {
    errors.push('Das Ende darf nicht vor dem Start liegen.');
  }
  if (!competition.regelprofil) {
    errors.push('Bitte ein Regelprofil wählen.');
  }

  return errors;
}
