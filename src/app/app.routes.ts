import { Routes } from '@angular/router';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home-page.component').then((module) => module.HomePageComponent),
    title: 'Darna | Trouvez votre bien en Tunisie',
  },
  {
    path: 'properties/:id',
    loadComponent: () =>
      import('./features/properties/pages/property-detail-page.component').then(
        (module) => module.PropertyDetailPageComponent,
      ),
    title: 'Darna | Détail du bien',
  },
  { path: '**', redirectTo: '' },
];
