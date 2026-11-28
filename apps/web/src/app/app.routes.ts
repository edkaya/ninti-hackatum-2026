import type { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'cases' },
  {
    path: 'cases',
    title: 'Choose a case',
    loadComponent: () => import('./features/library/library').then((m) => m.Library),
  },
  {
    path: 'consultation/:caseId',
    title: 'Consultation room',
    loadComponent: () => import('./features/interview/interview').then((m) => m.Interview),
  },
];
