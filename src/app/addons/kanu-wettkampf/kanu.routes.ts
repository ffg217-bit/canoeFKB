import { Routes } from '@angular/router';
import { wizardLeaveGuard } from './wizard/wizard-leave.guard';

export const KANU_ROUTES: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Bibliothek – Kanu-Wettkampf',
    loadComponent: () => import('./pages/library-page').then((m) => m.LibraryPage),
  },
  { path: 'neu/:eventId', pathMatch: 'full', redirectTo: 'neu/:eventId/veranstaltung' },
  {
    path: 'neu/:eventId/:step',
    title: 'Neuer Wettkampf – Kanu-Wettkampf',
    canDeactivate: [wizardLeaveGuard],
    loadComponent: () => import('./wizard/wizard-page').then((m) => m.WizardPage),
  },
  {
    path: 'uebersicht/:id',
    title: 'Übersicht – Kanu-Wettkampf',
    loadComponent: () => import('./pages/overview-page').then((m) => m.OverviewPage),
  },
];
