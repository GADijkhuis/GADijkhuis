import { DestroyRef, Injectable, computed, effect, inject, signal } from '@angular/core';
import type { Message } from '@ably/pubsub-device';
import { InMessage, LiveState, MAX_NICK, Phase, Presentation, Slide, isQuestion, toPublicSlide } from '../models/presentation.model';
import { RealtimeService, fetchToken, inChannel, stateChannel } from './realtime.service';

const STATE_THROTTLE_MS = 500;
const TOKEN_KEY = 'pres:token'; // sessionStorage: gone when the tab closes
const hostKey = (id: string) => `pres:${id}:host`; // localStorage: lets a refresh recover the session

interface Login {
  token: string;
  expiresAt: number;
}
type Votes = Map<string, Map<string, number>>; // slideId -> clientId -> chosen option

/** The single source of truth for a live session. Runs in the presenter's browser. */
@Injectable()
export class PresenterSessionService {
  readonly realtime = inject(RealtimeService);

  private id = '';
  private presentation!: Presentation;

  // ---- login (authenticator code, checked by the server) ----
  readonly login = signal<Login | null>(null);
  /** View mode: just show the slides. No login, no Ably connection, nothing stored. */
  readonly viewOnly = signal(false);
  readonly loggedIn = computed(() => this.viewOnly() || (this.login()?.expiresAt ?? 0) > Date.now());

  // ---- session state ----
  readonly slideIndex = signal(0);
  readonly phase = signal<Phase>('idle');
  readonly openedAt = signal<number | undefined>(undefined);
  readonly now = signal(Date.now());
  private readonly votes = signal<Votes>(new Map());
  private readonly nicknames = signal<Map<string, string>>(new Map()); // clientId -> nickname

  readonly slides = computed(() => this.presentation?.slides ?? []);
  readonly currentSlide = computed<Slide>(() => this.slides()[this.slideIndex()]);
  readonly participants = computed(() => this.nicknames().size);
  readonly counts = computed(() => {
    const slide = this.currentSlide();
    if (!slide || !isQuestion(slide)) return [];
    const counts = new Array<number>(slide.options.length).fill(0);
    for (const option of this.votes().get(slide.id)?.values() ?? []) counts[option]++;
    return counts;
  });
  readonly timeLeftMs = computed(() => {
    const slide = this.currentSlide();
    const opened = this.openedAt();
    const seconds = slide && isQuestion(slide) ? slide.timerSeconds : undefined;
    if (!seconds || opened === undefined || this.phase() !== 'open') return null; // no timerSeconds = no timer
    return Math.max(0, seconds * 1000 - (this.now() - opened));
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
      this.nicknames();
      this.persist();
    });
  }

  init(id: string, presentation: Presentation, viewOnly = false): void {
    this.id = id;
    this.viewOnly.set(viewOnly);
    this.presentation = presentation;
  }

  /** Browser-only, after hydration: reading storage earlier would differ from the prerendered HTML. */
  loadFromStorage(): void {
    if (this.viewOnly()) return; // never read (or write) a live session's state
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
    if (this.viewOnly() || !this.loggedIn() || this.connected) return;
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
    this.nicknames.set(new Map());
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
      if (this.nicknames().get(from) !== nick) this.nicknames.update((map) => new Map(map).set(from, nick));
      this.schedulePublish(); // the new (or reconnected) phone gets the current state
    } else if (data.type === 'vote') {
      this.onVote(from, data.slideId, data.option);
    }
  }

  private onVote(from: string, slideId: string, option: number): void {
    const slide = this.currentSlide();
    if (this.phase() !== 'open' || !slide || !isQuestion(slide) || slideId !== slide.id) return;
    if (!Number.isInteger(option) || option < 0 || option >= slide.options.length) return;
    if (!this.nicknames().has(from)) return; // must have joined first
    const forSlide = this.votes().get(slide.id) ?? new Map();
    if (forSlide.has(from)) return; // first vote wins
    const at = Date.now();
    const opened = this.openedAt();
    if (slide.timerSeconds && opened !== undefined && at - opened > slide.timerSeconds * 1000 + 1000) return; // 1 s grace for latency
    this.votes.update((map) => new Map(map).set(slide.id, new Map(forSlide).set(from, option)));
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
    if (phase === 'revealed' && slide.type === 'quiz') state.correct = slide.correct; // the answer only leaves this laptop on reveal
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
      const seconds = slide && isQuestion(slide) ? slide.timerSeconds : undefined;
      if (this.phase() === 'open' && seconds && opened !== undefined && Date.now() - opened >= seconds * 1000) this.close();
    }, 250);
  }

  private stopTick(): void {
    if (this.tickTimer) clearInterval(this.tickTimer);
    this.tickTimer = null;
  }

  private persist(): void {
    // Only a logged-in presenter keeps session state: merely opening the page stores nothing.
    if (!this.presentation || !this.restored || this.ending || !this.loggedIn() || this.phase() === 'ended') return;
    const votes: Record<string, Record<string, number>> = {};
    for (const [slideId, map] of this.votes()) votes[slideId] = Object.fromEntries(map);
    localStorage.setItem(
      hostKey(this.id),
      JSON.stringify({
        slideIndex: this.slideIndex(),
        phase: this.phase(),
        openedAt: this.openedAt(),
        votes,
        nicknames: Object.fromEntries(this.nicknames()),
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
    this.votes.set(new Map(Object.entries(saved.votes ?? {}).map(([id, m]) => [id, new Map(Object.entries(m as object))]) as [string, Map<string, number>][]));
    this.nicknames.set(new Map(Object.entries(saved.nicknames ?? {})));
    if (saved.phase === 'open') this.startTick();
  }
}
