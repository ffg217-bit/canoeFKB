export type WizardStepKey =
  | 'veranstaltung'
  | 'strecke'
  | 'klassen'
  | 'meldungen'
  | 'zeitplan'
  | 'startlisten';

export interface WizardStep {
  key: WizardStepKey;
  label: string;
  hint: string;
}

/** Reihenfolge nach dem roten Faden des Gesamtkonzepts (Abschnitt 2). */
export const WIZARD_STEPS: readonly WizardStep[] = [
  { key: 'veranstaltung', label: 'Veranstaltung', hint: 'Titel, Ort, Zeitraum und Regelprofil festlegen.' },
  { key: 'strecke', label: 'Strecke', hint: 'Tore, Aufwärtstore und Sektoren anlegen, Prüfung nach Regelprofil.' },
  { key: 'klassen', label: 'Klassen', hint: 'Bootsklassen, Geschlecht und Altersklassen auswählen.' },
  { key: 'meldungen', label: 'Meldungen', hint: 'Vereine und Athleten erfassen oder per Tabelle importieren.' },
  { key: 'zeitplan', label: 'Zeitplan', hint: 'Phasen und Läufe mit Startintervall planen.' },
  { key: 'startlisten', label: 'Startlisten', hint: 'Startlisten erzeugen und prüfen, danach den Wettkampf starten.' },
];
