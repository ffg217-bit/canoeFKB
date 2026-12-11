import { AddOn } from '../../core/addons/addon.model';

export const kanuWettkampfAddOn: AddOn = {
  id: 'kanu-wettkampf',
  title: 'Kanu-Wettkampf',
  description: 'Wettkämpfe anlegen, durchführen und in der Bibliothek ansehen.',
  path: 'kanu',
  loadRoutes: () => import('./kanu.routes').then((m) => m.KANU_ROUTES),
};
