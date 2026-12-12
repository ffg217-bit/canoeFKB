export interface PruefErgebnis {
  /** Fehlende oder unsinnige Eingaben. Sie sperren "Weiter". */
  errors: string[];
  /** Abweichungen von Regeln oder Empfehlungen. Sie sperren nichts. */
  hints: string[];
}

/** Kürzt eine Aufzählung: "A, B, C und 2 weitere". */
export function kurz(eintraege: string[], maximal = 3): string {
  if (eintraege.length <= maximal) return eintraege.join(', ');
  return `${eintraege.slice(0, maximal).join(', ')} und ${eintraege.length - maximal} weitere`;
}
