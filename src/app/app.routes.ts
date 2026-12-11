import { Routes } from '@angular/router';
import { ADDONS } from './addons';

/**
 * Die Hülle (Shell) kennt nur die Startseite und die Add-Ons.
 * Jedes Add-On bringt seine eigenen Routen mit und wird unter /apps/<pfad> eingehängt.
 */
export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Vereinsübersicht – canoeFKB',
    loadComponent: () => import('./shell/home-page').then((m) => m.HomePage),
  },
  ...ADDONS.map((addon) => ({
    path: `apps/${addon.path}`,
    loadChildren: addon.loadRoutes,
  })),
  { path: '**', redirectTo: '' },
];
