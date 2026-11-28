import type { Routes } from '@angular/router';

const consultation = () => import('./features/interview/interview').then((m) => m.Interview);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'cases' },
  {
    path: 'cases',
    title: 'Choose a case',
    loadComponent: () => import('./features/library/library').then((m) => m.Library),
  },
  { path: 'consultation/:caseId', title: 'Consultation room', loadComponent: consultation },
  { path: 'consultation', title: 'Consultation room', loadComponent: consultation },
];
