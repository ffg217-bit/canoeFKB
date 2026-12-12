import { Competition } from '../data/competition-library';
import { validateKlassen } from './klassen-rules';
import { validateMeldungen } from './meldungen-rules';
import { PruefErgebnis } from './pruef-ergebnis';
import { validateStartlisten } from './startlisten';
import { validateStrecke } from './strecke-rules';
import { validateVeranstaltung } from './veranstaltung-validation';
import { validateZeitplan } from './zeitplan-rules';
import { WIZARD_STEPS, WizardStepKey } from './wizard-steps';

export function pruefeSchritt(key: WizardStepKey, competition: Competition | undefined): PruefErgebnis {
  switch (key) {
    case 'veranstaltung':
      return { errors: validateVeranstaltung(competition), hints: [] };
    case 'strecke':
      return validateStrecke(competition);
    case 'klassen':
      return validateKlassen(competition);
    case 'meldungen':
      return validateMeldungen(competition);
    case 'zeitplan':
      return validateZeitplan(competition);
    case 'startlisten':
      return validateStartlisten(competition);
  }
}

export function stepErrors(key: WizardStepKey, competition: Competition | undefined): string[] {
  return pruefeSchritt(key, competition).errors;
}

/** Der erste Schritt mit Fehlern oder null, wenn alles in Ordnung ist. */
export function firstInvalidStep(competition: Competition | undefined): WizardStepKey | null {
  for (const step of WIZARD_STEPS) {
    if (stepErrors(step.key, competition).length > 0) {
      return step.key;
    }
  }
  return null;
}
