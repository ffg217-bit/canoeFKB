export interface Ruleset {
  id: string;
  label: string;
}

/**
 * Regelprofile aus dem Gesamtkonzept (Abschnitt 16).
 * Prototyp: feste Liste. Später kommt sie vom Server (/api/rulesets) und die Kennungen
 * werden mit dem Repo kanu-wettkampf abgeglichen.
 */
export const RULESETS: readonly Ruleset[] = [
  { id: 'dkv-allgemein', label: 'DKV allgemeine Wettkämpfe' },
  { id: 'dkv-veranstaltung', label: 'DKV-Veranstaltung (Rangliste, Cups)' },
  { id: 'dkv-dm', label: 'Deutsche Meisterschaft' },
  { id: 'dkv-schuelerspiele', label: 'Schülerspiele' },
  { id: 'icf-1', label: 'ICF Level 1' },
  { id: 'icf-2', label: 'ICF Level 2' },
  { id: 'icf-3', label: 'ICF Level 3' },
  { id: 'icf-4', label: 'ICF Level 4' },
];
