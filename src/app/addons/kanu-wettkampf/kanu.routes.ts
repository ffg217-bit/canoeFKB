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
  {
    path: 'rennen/:id',
    title: 'Rennbetrieb – Kanu-Wettkampf',
    loadComponent: () => import('./pages/race-page').then((m) => m.RacePage),
  },
  {
    path: 'startuhr/:id',
    title: 'Startuhr – Kanu-Wettkampf',
    loadComponent: () => import('./pages/clock-page').then((m) => m.ClockPage),
  },
  {
    path: 'ergebnisse/:id',
    title: 'Ergebnisse – Kanu-Wettkampf',
    loadComponent: () => import('./pages/results-page').then((m) => m.ResultsPage),
  },
  {
    path: 'live/:id',
    title: 'Liveanzeige – Kanu-Wettkampf',
    loadComponent: () => import('./pages/live-page').then((m) => m.LivePage),
  },
  {
    path: 'ausgabe/:id',
    title: 'Startnummernausgabe – Kanu-Wettkampf',
    loadComponent: () => import('./pages/ausgabe-page').then((m) => m.AusgabePage),
  },
  {
    path: 'geraet/:id',
    title: 'Gerät – Kanu-Wettkampf',
    loadComponent: () => import('./pages/device-page').then((m) => m.DevicePage),
  },
];
