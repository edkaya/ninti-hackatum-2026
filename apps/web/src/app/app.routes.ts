import type { Routes } from '@angular/router';

const doorNote = () => import('./features/door-note/door-note').then((module) => module.DoorNote);
const feedback = () => import('./features/feedback/feedback').then((module) => module.Feedback);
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
    path: 'home',
    title: 'Home · Ninti',
    data: { crumb: 'Home' },
    loadComponent: () => import('./features/home/home').then((module) => module.Home),
  },
  {
    path: 'core',
    title: 'How Ninti works',
    data: { fullScreen: true },
    loadComponent: () => import('./features/core-overview/core-overview').then((module) => module.CoreOverview),
  },
  {
    path: 'thanks',
    title: 'Thank you · Ninti',
    data: { fullScreen: true },
    loadComponent: () => import('./features/thanks/thanks').then((module) => module.Thanks),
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
  {
    path: 'history',
    title: 'History · Ninti',
    data: { crumb: 'History' },
    loadComponent: () => import('./features/history/history').then((module) => module.History),
  },
  { path: 'consultation/:caseId', title: 'Door note · Ninti', data: { phase: 0 }, loadComponent: doorNote },
  { path: 'consultation', title: 'Door note · Ninti', data: { phase: 0 }, loadComponent: doorNote },
  { path: 'door-note', pathMatch: 'full', redirectTo: 'consultation' },
  { path: 'interview/:caseId', title: 'Interview · Ninti', data: { phase: 1 }, loadComponent: interview },
  { path: 'interview', title: 'Interview · Ninti', data: { phase: 1 }, loadComponent: interview },
  { path: 'feedback', title: 'Feedback · Ninti', data: { phase: 2 }, loadComponent: feedback },
  { path: 'feedback/:interviewId', title: 'Past interview · Ninti', data: { crumb: 'Past interview' }, loadComponent: feedback },
  { path: '**', redirectTo: 'cases' },
];
