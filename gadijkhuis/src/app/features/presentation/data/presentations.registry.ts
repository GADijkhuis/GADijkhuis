import { Presentation, Slide } from '../models/presentation.model';

/**
 * Add a presentation: drop a JSON file in this folder and add one line to each of the two lists below.
 * `PRESENTATION_IDS` has no JSON import so server prerendering stays light.
 *
 * A JSON file is just `{ "slides": [ ... ] }`, where each slide is one of:
 *   { "type": "content", "title": "...", "body": "..." }                       (body is optional)
 *   { "type": "poll", "question": "...", "options": ["...", "..."] }
 *   { "type": "quiz", "question": "...", "options": [...], "correct": 0 }      (correct = index into options)
 * A quiz or poll may add "timerSeconds": a countdown shows and live voting closes by itself when it runs out.
 * Without it there is no timer (the presenter closes voting by hand). View mode never shows timers.
 * Slide ids are generated from the position, so reordering slides never needs id bookkeeping.
 */
export const PRESENTATION_IDS = ['if-its-free'];

const loaders: Record<string, () => Promise<{ default: unknown }>> = {
  'if-its-free': () => import('./if-its-free.json'),
};

export async function loadPresentation(id: string): Promise<Presentation | null> {
  const load = loaders[id];
  if (!load) return null;
  const { slides } = (await load()).default as { slides: Record<string, unknown>[] };
  return {
    slides: slides.map((slide, index) => ({
      id: `s${index + 1}`,
      ...slide,
    })) as Slide[],
  };
}
