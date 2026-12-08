// ---- slides (what the JSON files contain) ----

interface ContentSlide {
  id: string;
  type: 'content';
  title: string;
  /** HTML (sanitised by Angular when rendered). Plain text works too. */
  body?: string;
  layout?: 'statement' | 'split';
  /** Speaker notes: shown only in the notes window, never on the slides page or on phones. */
  notes?: string;
}

export interface QuizSlide {
  id: string;
  type: 'quiz';
  question: string;
  options: string[];
  correct: number;
  timerSeconds?: number; // optional: with it a countdown runs and voting closes by itself; without it there is no timer
  notes?: string;
}

interface PollSlide {
  id: string;
  type: 'poll';
  question: string;
  options: string[];
  timerSeconds?: number;
  notes?: string;
}

export type Slide = ContentSlide | QuizSlide | PollSlide;

export interface Presentation {
  slides: Slide[];
}

/** A slide as sent to phones: no correct answer, no notes, and a content slide is just its id (phones never show slide text). */
type PublicQuizSlide = Omit<QuizSlide, 'correct' | 'notes'>;
type PublicPollSlide = Omit<PollSlide, 'notes'>;
type PublicContentSlide = Pick<ContentSlide, 'id' | 'type'>;
type PublicSlide = PublicContentSlide | PublicQuizSlide | PublicPollSlide;

export function toPublicSlide(slide: Slide): PublicSlide {
  if (slide.type === 'quiz') {
    const { correct: _correct, notes: _notes, ...rest } = slide;
    return rest;
  }
  if (slide.type === 'poll') {
    const { notes: _notes, ...rest } = slide;
    return rest;
  }
  return { id: slide.id, type: slide.type };
}

export function isQuestion(slide: { type: string }): slide is QuizSlide | PollSlide | PublicQuizSlide | PublicPollSlide {
  return slide.type === 'quiz' || slide.type === 'poll';
}

// ---- live session (what travels over Ably) ----

export type Phase = 'idle' | 'open' | 'closed' | 'revealed' | 'ended';

/** Snapshot published by the presenter on every slide/phase change. Phones render purely from this. */
export interface LiveState {
  v: number;
  slide: PublicSlide;
  phase: Phase;
  /** Only present once phase is 'revealed'. */
  correct?: number;
}

/** Phone -> presenter. Who sent it is the Ably `clientId`, which the server put in the token. */
export type InMessage = { type: 'hello'; nick: string } | { type: 'vote'; slideId: string; option: number };

export const MAX_NICK = 20;

// ---- notes window (BroadcastChannel: local to this browser, nothing goes over the network) ----

export const NOTES_CHANNEL = 'pres:notes';

/** Slides tab -> notes tab, and notes tab -> slides tab. Always checked with `parseNotesMessage`. */
export type NotesMessage =
  | { type: 'slide'; id: string; index: number } // slides tab: where we are
  | { type: 'where'; id: string } // notes tab: "where are we?"
  | { type: 'go'; id: string; dir: 'next' | 'prev' }; // notes tab: move the slides

export function parseNotesMessage(data: unknown): NotesMessage | null {
  if (!data || typeof data !== 'object') return null;
  const m = data as Record<string, unknown>;
  if (typeof m['id'] !== 'string') return null;
  if (m['type'] === 'slide' && Number.isInteger(m['index'])) return { type: 'slide', id: m['id'], index: m['index'] as number };
  if (m['type'] === 'where') return { type: 'where', id: m['id'] };
  if (m['type'] === 'go' && (m['dir'] === 'next' || m['dir'] === 'prev')) return { type: 'go', id: m['id'], dir: m['dir'] };
  return null;
}
