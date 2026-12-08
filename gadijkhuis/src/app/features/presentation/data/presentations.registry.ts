import { Presentation, Slide } from '../models/presentation.model';

/**
 * Add a presentation: drop a JSON file in this folder and add one line to each of the two lists below.
 * `PRESENTATION_IDS` has no JSON import so server prerendering stays light.
 *
 * A JSON file is just `{ "slides": [ ... ] }`, where each slide is one of:
 *   { "type": "content", "title": "...", "body": "<p>...</p>", "layout": "statement" }   (body and layout are optional)
 *   { "type": "poll", "question": "...", "options": ["...", "..."] }
 *   { "type": "quiz", "question": "...", "options": [...], "correct": 0 }      (correct = index into options)
 * A quiz or poll may add "timerSeconds": a countdown shows and live voting closes by itself when it runs out.
 * Without it there is no timer (the presenter closes voting by hand). View mode never shows timers.
 * Content `body` is HTML, rendered with Angular's sanitizer on (no script, style, id, iframe, svg or event handlers; `class` is kept).
 * Plain text still works. Building blocks: lead first <p>, <strong>, <mark>, <ul>, <ol>, <ol class="cards">, <blockquote>,
 * <p class="stat">, <div class="cols"><div class="card">, <img>/<figure>/<video>. `layout`: "statement" (full-screen brown, centered)
 * or "split" (body = a text <div> plus a <figure>, side by side). Styles: pages/presenter/slide-kit.scss.
 * Images must be local (public/assets/images/presentations/<id>/, used as /assets/images/...): the CSP only allows same-site images.
 * Any slide may have "notes": speaker notes shown only in the notes window (N on the slides page, or /presentations/<id>/notes).
 * Notes are NOT secret: they ship in the public JSON. They never go to phones (see toPublicSlide).
 * Consistency rules (same kind of text, same kind of block; a body is never bare text, always HTML):
 *   opening / closing / big debate question -> layout "statement": a short <p>, then the question in <strong>
 *   story -> three <p>s: setup, twist, then the question or callback in <strong> (no <br>)
 *   two things compared -> <div class="cols"> with two .card, each starting with a <strong> label
 *   3-4 named parallel items -> <ul class="cards">, <strong> label first; 5 short items -> plain <ul>
 *   reasons or steps -> <ol class="cards">; checklist of questions -> plain <ol>
 *   literal prompt the audience says -> <blockquote>; a hard number -> <p class="stat"> plus one sentence
 *   question to the audience -> its own last <p><strong>; key takeaway -> <mark>, at most one per slide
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
