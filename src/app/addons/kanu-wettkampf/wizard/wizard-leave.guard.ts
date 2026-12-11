import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { WizardLeaveService } from './wizard-leave.service';

/**
 * Greift nur, wenn der Wizard verlassen wird. Ein Wechsel zwischen den Schritten
 * bleibt in derselben Route und löst den Guard nicht aus.
 */
export const wizardLeaveGuard: CanDeactivateFn<unknown> = (_component, _route, _state, nextState) => {
  const leave = inject(WizardLeaveService);

  if (leave.consumeAllowed()) {
    return true;
  }

  leave.request(nextState?.url ?? '/apps/kanu');
  return false;
};
