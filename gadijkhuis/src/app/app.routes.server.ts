import { RenderMode, ServerRoute } from '@angular/ssr';
import { PRESENTATION_IDS } from './features/presentation/data/presentations.registry';

const presentationParams = async () => PRESENTATION_IDS.map((id) => ({ id }));

export const serverRoutes: ServerRoute[] = [
  {
    path: 'presentations/:id',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: presentationParams
  },
  {
    path: 'presentations/:id/join',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: presentationParams
  },
  {
    path: 'presentations/:id/view',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: presentationParams
  },
  {
    path: 'presentations/:id/notes',
    renderMode: RenderMode.Prerender,
    getPrerenderParams: presentationParams
  },
  {
    path: '**',
    renderMode: RenderMode.Prerender
  }
];
