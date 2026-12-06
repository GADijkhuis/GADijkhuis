import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import type { Message } from '@ably/pubsub-device';
import { InMessage, LiveState, MAX_NICK, Phase, Presentation, QuizSlide, Score, Slide, isQuestion, toPublicSlide } from '../models/presentation.model';
import { RealtimeService, fetchToken, inChannel, stateChannel } from './realtime.service';

const STATE_THROTTLE_MS = 500;
const TOKEN_KEY = 'pres:token'; // sessionStorage: gone when the tab closes
const hostKey = (id: string) => `pres:${id}:host`; // localStorage: lets a refresh recover the session

interface Login {
  token: string;
  expiresAt: number;
}
type Votes = Map<string, Map<string, { option: number; at: number }>>; // slideId -> clientId -> vote

/** The single source of truth for a live session. Runs in the presenter's browser. */
@Injectable()
export class PresenterSessionService {
  readonly realtime = inject(RealtimeService);

  private id = '';
  private presentation!: Presentation;

  // ---- login (authenticator code, checked by the server) ----
  readonly login = signal<Login | null>(null);
  readonly loggedIn = computed(() => (this.login()?.expiresAt ?? 0) > Date.now());

  // ---- session state ----
  readonly slideIndex = signal(0);
  readonly phase = signal<Phase>('idle');
  readonly openedAt = signal<number | undefined>(undefined);
  readonly now = signal(Date.now());
  private readonly votes = signal<Votes>(new Map());
  private readonly players = signal<Map<string, { nick: string; tag: string }>>(new Map()); // clientId -> nickname + public tag
  private readonly scores = signal<Record<string, Score>>({});
  private scoredSlides = new Set<string>();

  readonly slides = computed(() => this.presentation?.slides ?? []);
  readonly currentSlide = computed<Slide>(() => this.slides()[this.slideIndex()]);
  readonly participants = computed(() => this.players().size);
  readonly counts = computed(() => {
    const slide = this.currentSlide();
    if (!slide || !isQuestion(slide)) return [];
    const counts = new Array<number>(slide.options.length).fill(0);
    for (const vote of this.votes().get(slide.id)?.values() ?? []) counts[vote.option]++;
    return counts;
  });
  readonly timeLeftMs = computed(() => {
    const slide = this.currentSlide();
    const opened = this.openedAt();
    if (!slide || slide.type !== 'quiz' || opened === undefined || this.phase() !== 'open') return null;
    return Math.max(0, slide.timerSeconds * 1000 - (this.now() - opened));
  });

  private connected = false;
  private restored = false;
  private ending = false;
  private lastVersion = 0;
  private lastPublish = 0;
  private publishTimer: ReturnType<typeof setTimeout> | null = null;
  private tickTimer: ReturnType<typeof setInterval> | null = null;

  constructor() {
    inject(DestroyRef).onDestroy(() => {
      this.stopTick();
      if (this.publishTimer) clearTimeout(this.publishTimer);
    });
    // A refresh mid-session must not lose the votes.
    effect(() => {
      this.slideIndex();
      this.phase();
      this.openedAt();
      this.votes();
      this.players();
      this.scores();
      this.persist();
    });
  }

  init(id: string, presentation: Presentation): void {
    this.id = id;
    this.presentation = presentation;
  }

  /** Browser-only, after hydration: reading storage earlier would differ from the prerendered HTML. */
  loadFromStorage(): void {
    try {
      this.login.set(JSON.parse(sessionStorage.getItem(TOKEN_KEY) ?? 'null'));
    } catch {
      this.login.set(null);
    }
    this.restore();
    this.restored = true;
    this.persist();
  }

  /** Throws TokenError: 401 = wrong code, 503 = server env vars missing. */
  async signIn(code: string): Promise<void> {
    const { token, expiresAt } = await fetchToken('/api/presenter-token', { code });
    const login = { token, expiresAt: expiresAt ?? Date.now() + 3_600_000 };
    sessionStorage.setItem(TOKEN_KEY, JSON.stringify(login));
    this.login.set(login);
  }

  signOut(): void {
    sessionStorage.removeItem(TOKEN_KEY);
    this.login.set(null);
    this.realtime.close();
    this.connected = false;
  }

  async start(): Promise<void> {
    if (!this.loggedIn() || this.connected) return;
    try {
      await this.realtime.connect(async () => {
        const login = this.login();
        if (!login || login.expiresAt <= Date.now()) {
          this.signOut();
          throw new Error('Login expired');
        }
        return login.token;
      });
      await this.realtime.channel(inChannel(this.id)).subscribe((message) => this.onMessage(message));
    } catch {
      return; // the status dot shows "offline"; signing out and in again retries
    }
    this.connected = true;
    // A phone that reconnects says hello, so it gets the current state; this covers our own reconnects.
    this.realtime.onConnected(() => this.publishNow());
    this.publishNow();
  }

  // ---- presenter actions ----

  next(): void {
    this.goTo(this.slideIndex() + 1);
  }

  prev(): void {
    this.goTo(this.slideIndex() - 1);
  }

  open(): void {
    const slide = this.currentSlide();
    if (!slide || !isQuestion(slide) || this.phase() === 'ended') return;
    // Reopening wipes this question's votes so a question can be re-run cleanly.
    this.votes.update((map) => new Map(map).set(slide.id, new Map()));
    this.openedAt.set(Date.now());
    this.phase.set('open');
    this.startTick();
    this.publishNow();
  }

  close(): void {
    if (this.phase() !== 'open') return;
    this.phase.set('closed');
    this.stopTick();
    this.publishNow();
  }

  reveal(): void {
    const slide = this.currentSlide();
    if (!slide || !isQuestion(slide)) return;
    if (this.phase() === 'open') this.close();
    if (slide.type === 'quiz') this.award(slide);
    this.phase.set('revealed');
    this.publishNow();
  }

  /** Publishes `ended`, then wipes everything held on this device. Nothing persists at Ably. */
  async end(): Promise<void> {
    if (this.ending) return;
    this.ending = true;
    this.stopTick();
    this.phase.set('ended');
    this.publishNow();
    await new Promise((resolve) => setTimeout(resolve, 800)); // let the final message leave
    this.votes.set(new Map());
    this.players.set(new Map());
    this.scores.set({});
    this.scoredSlides.clear();
    this.realtime.close();
    this.connected = false;
    localStorage.removeItem(hostKey(this.id));
  }

  // ---- internals ----

  private goTo(index: number): void {
    if (this.phase() === 'ended') return;
    const clamped = Math.max(0, Math.min(this.slides().length - 1, index));
    if (clamped === this.slideIndex()) return;
    this.stopTick();
    this.slideIndex.set(clamped);
    this.phase.set('idle');
    this.openedAt.set(undefined);
    this.publishNow();
  }

  /** The sender is the Ably clientId set by our token endpoint, so a phone can't vote as someone else. */
  private onMessage(message: Message): void {
    const from = message.clientId;
    const data = message.data as InMessage | null;
    if (!from || from === 'presenter' || !data || typeof data !== 'object') return;

    if (data.type === 'hello') {
      const nick = String(data.nick ?? '').trim().slice(0, MAX_NICK) || '?';
      // The tag is what a phone's score is published under (the clientId must never be broadcast: it is the
      // phone's identity). It must be unique, or a phone could overwrite another phone's score display.
      const tag = String(data.tag ?? '');
      if (!/^[a-f0-9]{16,32}$/.test(tag) || [...this.players()].some(([id, player]) => id !== from && player.tag === tag)) return;
      const known = this.players().get(from);
      if (known?.nick !== nick || known.tag !== tag) this.players.update((map) => new Map(map).set(from, { nick, tag }));
      this.schedulePublish(); // the new (or reconnected) phone gets the current state
    } else if (data.type === 'vote') {
      this.onVote(from, data.slideId, data.option);
    }
  }

  private onVote(from: string, slideId: string, option: number): void {
    const slide = this.currentSlide();
    if (this.phase() !== 'open' || !slide || !isQuestion(slide) || slideId !== slide.id) return;
    if (!Number.isInteger(option) || option < 0 || option >= slide.options.length) return;
    if (!this.players().has(from)) return; // must have joined first
    const forSlide = this.votes().get(slide.id) ?? new Map();
    if (forSlide.has(from)) return; // first vote wins
    const at = Date.now();
    const opened = this.openedAt();
    if (slide.type === 'quiz' && opened !== undefined && at - opened > slide.timerSeconds * 1000 + 1000) return; // 1 s grace for latency
    this.votes.update((map) => new Map(map).set(slide.id, new Map(forSlide).set(from, { option, at })));
  }

  /** Full points for an instant answer, falling linearly to half at the deadline; wrong or late = 0. */
  private award(slide: QuizSlide): void {
    if (this.scoredSlides.has(slide.id)) return;
    this.scoredSlides.add(slide.id);
    const opened = this.openedAt() ?? Date.now();
    const windowMs = slide.timerSeconds * 1000;
    const slideVotes = this.votes().get(slide.id) ?? new Map();
    const next: Record<string, Score> = {};
    for (const [id, { tag }] of this.players()) {
      const vote = slideVotes.get(id);
      const elapsed = vote ? vote.at - opened : -1;
      const earned = vote && vote.option === slide.correct && elapsed >= 0 && elapsed <= windowMs ? Math.round(slide.points * (1 - 0.5 * (elapsed / windowMs))) : 0;
      next[tag] = { last: earned, total: (this.scores()[tag]?.total ?? 0) + earned };
    }
    this.scores.set(next);
  }

  private snapshot(): LiveState {
    const slide = this.currentSlide();
    const phase = this.phase();
    const state: LiveState = {
      // Timestamp-based so it stays increasing across a presenter refresh.
      v: (this.lastVersion = Math.max(this.lastVersion + 1, Date.now())),
      slide: toPublicSlide(slide),
      phase,
    };
    if (phase === 'revealed') {
      if (slide.type === 'quiz') state.correct = slide.correct; // the answer only leaves this laptop on reveal
      state.scores = this.scores();
    }
    return state;
  }

  /** Phones (re)connect in bursts and each says hello: coalesce into one publish per 500 ms (Ably allows 50/s per channel). */
  private schedulePublish(): void {
    if (this.publishTimer) return;
    const wait = Math.max(0, STATE_THROTTLE_MS - (Date.now() - this.lastPublish));
    this.publishTimer = setTimeout(() => this.publishNow(), wait);
  }

  private publishNow(): void {
    if (this.publishTimer) clearTimeout(this.publishTimer);
    this.publishTimer = null;
    if (!this.connected || !this.presentation) return;
    this.lastPublish = Date.now();
    this.realtime
      .channel(stateChannel(this.id))
      .publish('state', this.snapshot())
      .catch(() => undefined); // the next change republishes
  }

  private startTick(): void {
    this.stopTick();
    this.now.set(Date.now());
    this.tickTimer = setInterval(() => {
      this.now.set(Date.now());
      const slide = this.currentSlide();
      const opened = this.openedAt();
      if (this.phase() === 'open' && slide?.type === 'quiz' && opened !== undefined && Date.now() - opened >= slide.timerSeconds * 1000) this.close();
    }, 250);
  }

  private stopTick(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
  }

  private persist(): void {
    // Only a logged-in presenter keeps session state: merely opening the page stores nothing.
    if (!this.presentation || !this.restored || this.ending || !this.loggedIn() || this.phase() === 'ended') return;
    const votes: Record<string, Record<string, { option: number; at: number }>> = {};
    for (const [slideId, map] of this.votes()) votes[slideId] = Object.fromEntries(map);
    localStorage.setItem(
      hostKey(this.id),
      JSON.stringify({
        slideIndex: this.slideIndex(),
        phase: this.phase(),
        openedAt: this.openedAt(),
        votes,
        players: Object.fromEntries(this.players()),
        scores: this.scores(),
        scoredSlides: [...this.scoredSlides],
      }),
    );
  }

  private restore(): void {
    let saved;
    try {
      saved = JSON.parse(localStorage.getItem(hostKey(this.id)) ?? 'null');
    } catch {
      return;
    }
    if (!saved || saved.phase === 'ended') return;
    this.slideIndex.set(Math.min(Math.max(saved.slideIndex ?? 0, 0), this.slides().length - 1));
    this.phase.set(saved.phase);
    this.openedAt.set(saved.openedAt);
    this.votes.set(new Map(Object.entries(saved.votes ?? {}).map(([id, m]) => [id, new Map(Object.entries(m as object))]) as [string, Map<string, { option: number; at: number }>][]));
    this.players.set(new Map(Object.entries(saved.players ?? {})));
    this.scores.set(saved.scores ?? {});
    this.scoredSlides = new Set(saved.scoredSlides ?? []);
    if (saved.phase === 'open') this.startTick();
  }
}
