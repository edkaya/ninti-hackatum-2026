import type { Routes } from '@angular/router';

const doorNote = () => import('./features/door-note/door-note').then((module) => module.DoorNote);
const interview = () => import('./features/interview/interview').then((module) => module.Interview);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'cases' },
  {
    path: 'cases',
    title: 'Cases · Ninti',
    loadComponent: () => import('./features/library/library').then((module) => module.Library),
  },
  { path: 'consultation/:caseId', title: 'Door note · Ninti', data: { phase: 0 }, loadComponent: doorNote },
  { path: 'consultation', title: 'Door note · Ninti', data: { phase: 0 }, loadComponent: doorNote },
  { path: 'door-note', pathMatch: 'full', redirectTo: 'consultation' },
  { path: 'interview/:caseId', title: 'Interview · Ninti', data: { phase: 1 }, loadComponent: interview },
  { path: 'interview', title: 'Interview · Ninti', data: { phase: 1 }, loadComponent: interview },
  {
    path: 'feedback',
    title: 'Feedback · Ninti',
    data: { phase: 2 },
    loadComponent: () => import('./features/feedback/feedback').then((module) => module.Feedback),
  },
  { path: '**', redirectTo: 'cases' },
];
