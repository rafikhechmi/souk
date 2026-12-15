import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { guestGuard } from './core/guards/guest.guard';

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
  { path: '**', redirectTo: '' },
];
