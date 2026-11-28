import type { Routes } from '@angular/router';

const doorNote = () => import('./features/door-note/door-note').then((module) => module.DoorNote);
const interview = () => import('./features/interview/interview').then((module) => module.Interview);

export const routes: Routes = [
  { path: '', pathMatch: 'full', redirectTo: 'homepage' },
  {
    path: 'homepage',
    title: 'Ninti · Virtual Interview Patient',
    data: { crumb: 'Home', fullScreen: true },
    loadComponent: () => import('./features/homepage/homepage').then((module) => module.Homepage),
  },
  {
    path: 'cases',
    title: 'Cases · Ninti',
    loadComponent: () => import('./features/library/library').then((module) => module.Library),
  },
  {
    path: 'personalities',
    title: 'Personalities · Ninti',
    data: { crumb: 'Personalities' },
    loadComponent: () => import('./features/personalities/personality-library').then((module) => module.PersonalityLibrary),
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
