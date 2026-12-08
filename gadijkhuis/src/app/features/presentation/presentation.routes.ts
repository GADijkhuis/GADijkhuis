import { inject } from '@angular/core';
import { RedirectCommand, ResolveFn, Router, Routes } from '@angular/router';
import { loadPresentation } from './data/presentations.registry';
import { Presentation } from './models/presentation.model';

/** The beamer page needs the slides; an unknown id goes home. Phones never load the JSON (it has the answers). */
const presentation: ResolveFn<Presentation | RedirectCommand> = async (route) => {
  const router = inject(Router);
  return (await loadPresentation(route.paramMap.get('id') ?? '')) ?? new RedirectCommand(router.parseUrl('/'));
};

export const PRESENTATION_ROUTES: Routes = [
  // There is no index of presentations: a bare /presentations goes home.
  { path: '', pathMatch: 'full', redirectTo: '/' },
  { path: ':id/join', loadComponent: () => import('./pages/join/join.page').then((m) => m.JoinPage) },
  // View mode: the same page without login, websocket or QR. It only shows the slides.
  { path: ':id/view', resolve: { presentation }, data: { view: true }, loadComponent: () => import('./pages/presenter/presenter.page').then((m) => m.PresenterPage) },
  // Speaker notes window: reads the notes from the JSON and follows the slides tab over BroadcastChannel. No websocket, no login.
  { path: ':id/notes', resolve: { presentation }, loadComponent: () => import('./pages/notes/notes.page').then((m) => m.NotesPage) },
  { path: ':id', resolve: { presentation }, loadComponent: () => import('./pages/presenter/presenter.page').then((m) => m.PresenterPage) },
];
