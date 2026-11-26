import { Routes } from '@angular/router';
import { adminGuard } from './core/guards/admin.guard';

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    loadComponent: () => import('./pages/home/home.component').then((m) => m.HomeComponent),
  },
  {
    path: 'home',
    redirectTo: '',
    pathMatch: 'full',
  },
  {
    path: 'practice',
    loadComponent: () =>
      import('./pages/practice/practice.component').then((m) => m.PracticeComponent),
  },
  {
    path: 'practice/:id',
    loadComponent: () =>
      import('./pages/practice/scenario-detail/scenario-detail.component').then(
        (m) => m.ScenarioDetailComponent
      ),
  },
  {
    path: 'theory',
    loadComponent: () =>
      import('./pages/theory/theory.component').then((m) => m.TheoryComponent),
  },
  {
    path: 'glossary',
    loadComponent: () =>
      import('./pages/glossary/glossary.component').then((m) => m.GlossaryComponent),
  },
  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.component').then((m) => m.LoginComponent),
  },
  {
    path: 'register',
    loadComponent: () =>
      import('./pages/register/register.component').then((m) => m.RegisterComponent),
  },
  {
    path: 'privacy',
    loadComponent: () =>
      import('./pages/privacy/privacy.component').then((m) => m.PrivacyComponent),
  },
  {
    path: 'admin',
    canActivate: [adminGuard],
    loadComponent: () =>
      import('./pages/admin/admin.component').then((m) => m.AdminComponent),
  },
  {
    path: '**',
    redirectTo: '',
    pathMatch: 'full',
  },
];
