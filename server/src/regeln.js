/**
 * Fristen und Kontrollregeln als Parameter des Regelprofils (Gesamtkonzept, Kapitel 10 und 16).
 * Die Werte sind eine vereinfachte Fassung und beim Einsatz gegen die gültigen Regelwerke zu prüfen.
 */

/** Einspruchsfrist nach der Kontrolle in Minuten. DKV: 15 min, ICF: 5 min nach Aushang. */
export function fristMinuten(regelprofil) {
  if (typeof regelprofil === 'string' && regelprofil.startsWith('icf-')) return 5;
  return 15;
}

/** Zum Testen: CANOE_FRIST_SEKUNDEN überschreibt die Frist. */
export function fristMillisekunden(regelprofil) {
  const test = Number(process.env.CANOE_FRIST_SEKUNDEN);
  if (Number.isFinite(test) && test >= 0 && process.env.CANOE_FRIST_SEKUNDEN !== undefined) return test * 1000;
  return fristMinuten(regelprofil) * 60_000;
}

/** Bei DKV-Veranstaltungen prüfen mindestens zwei Kampfrichter aus verschiedenen Landesverbänden. */
export function landesverbandPflicht(regelprofil) {
  return regelprofil === 'dkv-veranstaltung' || regelprofil === 'dkv-dm';
}
