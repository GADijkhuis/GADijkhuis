// ---- slides (what the JSON files contain) ----

interface ContentSlide {
  id: string;
  type: 'content';
  title: string;
  body?: string;
}

export interface QuizSlide {
  id: string;
  type: 'quiz';
  question: string;
  options: string[];
  correct: number;
  timerSeconds: number;
  points: number;
}

interface PollSlide {
  id: string;
  type: 'poll';
  question: string;
  options: string[];
}

export type Slide = ContentSlide | QuizSlide | PollSlide;

export interface Presentation {
  slides: Slide[];
}

/** A slide as sent to phones: a quiz never carries its correct answer. */
type PublicQuizSlide = Omit<QuizSlide, 'correct'>;
type PublicSlide = ContentSlide | PublicQuizSlide | PollSlide;

export function toPublicSlide(slide: Slide): PublicSlide {
  if (slide.type === 'quiz') {
    const { correct: _correct, ...rest } = slide;
    return rest;
  }
  return slide;
}

export function isQuestion(slide: { type: string }): slide is QuizSlide | PollSlide | PublicQuizSlide {
  return slide.type === 'quiz' || slide.type === 'poll';
}

// ---- live session (what travels over Ably) ----

export type Phase = 'idle' | 'open' | 'closed' | 'revealed' | 'ended';

export interface Score {
  last: number;
  total: number;
}

/** Snapshot published by the presenter on every slide/phase change. Phones render purely from this. */
export interface LiveState {
  v: number;
  slide: PublicSlide;
  phase: Phase;
  /** Only present once phase is 'revealed'. */
  correct?: number;
  /** Keyed by each phone's public random tag. Never by nickname, and never by the Ably clientId (that is the phone's identity). */
  scores?: Record<string, Score>;
}

/** Phone -> presenter. Who sent it is the Ably `clientId`, which the server put in the token. */
export type InMessage = { type: 'hello'; nick: string; tag: string } | { type: 'vote'; slideId: string; option: number };

export const MAX_NICK = 20;
