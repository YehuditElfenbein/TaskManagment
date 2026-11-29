import { Routes } from '@angular/router';
import { authGuard, guestGuard } from './core/auth/auth.guard';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'teams' },
  {
    path: 'login',
    title: 'Sign in',
    canActivate: [guestGuard],
    loadComponent: () => import('./features/auth/login-page/login-page').then((m) => m.LoginPage),
  },
  {
    path: 'register',
    title: 'Create account',
    canActivate: [guestGuard],
    loadComponent: () =>
      import('./features/auth/register-page/register-page').then((m) => m.RegisterPage),
  },
  {
    // Signed-in area: every child page renders inside the shell (header, navigation, main).
    path: '',
    canActivate: [authGuard],
    canActivateChild: [authGuard],
    loadComponent: () =>
      import('./core/layout/shell-layout/shell-layout').then((m) => m.ShellLayout),
    children: [
      {
        path: 'teams',
        title: 'Teams',
        loadComponent: () => import('./features/teams/teams-page/teams-page').then((m) => m.TeamsPage),
      },
      {
        path: 'teams/:teamId/projects',
        title: 'Projects',
        loadComponent: () =>
          import('./features/projects/projects-page/projects-page').then((m) => m.ProjectsPage),
      },
      {
        path: 'teams/:teamId/projects/:projectId/tasks',
        title: 'Task board',
        loadComponent: () => import('./features/tasks/board-page/board-page').then((m) => m.BoardPage),
      },
    ],
  },
  {
    path: '**',
    title: 'Page not found',
    loadComponent: () =>
      import('./core/layout/not-found-page/not-found-page').then((m) => m.NotFoundPage),
  },
];
