import { Routes } from '@angular/router';

export const routes: Routes = [
  { path: '', loadComponent: () => import('./features/interview/interview').then((m) => m.Interview) },
];
