import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

export const routes: Routes = [
  {
    path: '',
    loadComponent: () =>
      import('./features/home/home-page.component').then((module) => module.HomePageComponent),
    title: 'Darna | Location immobilière en Tunisie',
  },
  {
    path: 'rentals',
    loadComponent: () =>
      import('./features/properties/pages/rentals-page.component').then(
        (module) => module.RentalsPageComponent,
      ),
    title: 'Location | Darna',
  },
  {
    path: 'colocation',
    loadComponent: () =>
      import('./features/properties/pages/rentals-page.component').then(
        (module) => module.RentalsPageComponent,
      ),
    data: { propertyType: 'colocation' },
    title: 'Colocation | Darna',
  },
  {
    path: 'login',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/login-page.component').then(
        (module) => module.LoginPageComponent,
      ),
    title: 'Connexion | Darna',
  },
  {
    path: 'register',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/registration-page.component').then(
        (module) => module.RegistrationPageComponent,
      ),
    title: 'Créer un compte | Darna',
  },
  {
    path: 'forgot-password',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/pages/forgot-password-page.component').then(
        (module) => module.ForgotPasswordPageComponent,
      ),
    title: 'Récupération du compte | Darna',
  },
  {
    path: 'profile',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/auth/pages/user-profile-page.component').then(
        (module) => module.UserProfilePageComponent,
      ),
    title: 'Mon profil | Darna',
  },
  {
    path: 'properties/create',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/properties/pages/property-create-page.component').then(
        (module) => module.PropertyCreatePageComponent,
      ),
    title: 'Déposer une annonce | Darna',
  },
  {
    path: 'property/:id',
    loadComponent: () =>
      import('./features/properties/pages/property-detail-page.component').then(
        (module) => module.PropertyDetailPageComponent,
      ),
    title: 'Darna | Détail du bien',
  },
  {
    path: 'properties/:id',
    loadComponent: () =>
      import('./features/properties/pages/property-detail-page.component').then(
        (module) => module.PropertyDetailPageComponent,
      ),
    title: 'Darna | Détail du bien',
  },
  {
    path: 'my-properties',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/properties/pages/my-properties-page.component').then(
        (module) => module.MyPropertiesPageComponent,
      ),
    title: 'Mes annonces | Darna',
  },
  {
    path: 'favorites',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/properties/pages/favorites-page.component').then(
        (module) => module.FavoritesPageComponent,
      ),
    title: 'Mes favoris | Darna',
  },
  {
    path: 'contact',
    loadComponent: () =>
      import('./features/info/info-page.component').then((module) => module.InfoPageComponent),
    title: 'Contact | Darna',
  },
  {
    path: 'support',
    loadComponent: () =>
      import('./features/info/info-page.component').then((module) => module.InfoPageComponent),
    title: 'Assistance | Darna',
  },
  {
    path: 'faq',
    loadComponent: () =>
      import('./features/info/info-page.component').then((module) => module.InfoPageComponent),
    title: 'FAQ | Darna',
  },
  {
    path: 'terms',
    loadComponent: () =>
      import('./features/info/info-page.component').then((module) => module.InfoPageComponent),
    title: 'Conditions générales | Darna',
  },
  {
    path: 'privacy',
    loadComponent: () =>
      import('./features/info/info-page.component').then((module) => module.InfoPageComponent),
    title: 'Confidentialité | Darna',
  },
  {
    path: 'cookies',
    loadComponent: () =>
      import('./features/info/info-page.component').then((module) => module.InfoPageComponent),
    title: 'Cookies | Darna',
  },
  {
    path: 'agencies',
    loadComponent: () =>
      import('./features/agencies/agency-page.component').then(
        (module) => module.AgencyPageComponent,
      ),
    title: 'Agences immobilières | Darna',
  },
  {
    path: 'agencies/:id',
    loadComponent: () =>
      import('./features/agencies/agency-page.component').then(
        (module) => module.AgencyPageComponent,
      ),
    title: 'Agence immobilière | Darna',
  },
  {
    path: 'agency',
    canActivate: [authGuard],
    loadComponent: () =>
      import('./features/agencies/agency-page.component').then(
        (module) => module.AgencyPageComponent,
      ),
    title: 'Mon agence | Darna',
  },
  { path: '**', redirectTo: '' },
];
