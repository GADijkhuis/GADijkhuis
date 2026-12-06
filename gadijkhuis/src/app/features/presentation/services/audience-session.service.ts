import { Injectable, computed, inject, signal } from '@angular/core';
import { InMessage, LiveState, MAX_NICK, isQuestion } from '../models/presentation.model';
import { RealtimeService, TokenError, fetchToken, inChannel, stateChannel } from './realtime.service';

const randomHex = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join('');

interface Me {
  pid: string; // random, also the Ably clientId: this is the phone's identity, so it is never shown to others
  tag: string; // random, public: the presenter publishes this phone's score under it
  nick: string;
  votes: Record<string, number>; // slideId -> option, so a reload keeps your vote locked
}

/** Phone side: renders purely from the latest state snapshot, sends hello + votes. */
@Injectable()
export class AudienceSessionService {
  readonly realtime = inject(RealtimeService);

  private id = '';
  private started = false;
  readonly me = signal<Me | null>(null);
  readonly state = signal<LiveState | null>(null);
  readonly ended = signal(false);
  readonly error = signal<'not-configured' | 'failed' | null>(null);

  readonly currentVote = computed(() => {
    const slide = this.state()?.slide;
    return slide ? this.me()?.votes[slide.id] : undefined;
  });

  readonly myResult = computed(() => {
    const state = this.state();
    const me = this.me();
    if (!state || !me || state.phase !== 'revealed' || state.slide.type !== 'quiz') return null;
    const vote = this.currentVote();
    return {
      correct: vote !== undefined && vote === state.correct,
      voted: vote !== undefined,
      last: state.scores?.[me.tag]?.last ?? 0,
      total: state.scores?.[me.tag]?.total ?? 0,
    };
  });

  init(id: string): void {
    this.id = id;
  }

  /** Browser-only, after hydration: a returning phone rejoins by itself. */
  loadFromStorage(): void {
    try {
      const saved: Me | null = JSON.parse(localStorage.getItem(this.key()) ?? 'null');
      this.me.set(saved && { ...saved, tag: saved.tag ?? randomHex() });
    } catch {
      this.me.set(null);
    }
    void this.connect();
  }

  join(nickname: string): void {
    const nick = nickname.trim().slice(0, MAX_NICK);
    if (!nick) return;
    const pid = this.me()?.pid ?? randomHex();
    const tag = this.me()?.tag ?? randomHex();
    this.save({ pid, tag, nick, votes: this.me()?.votes ?? {} });
    if (this.started) this.hello();
    else void this.connect();
  }

  vote(option: number): void {
    const me = this.me();
    const state = this.state();
    if (!me || !state || state.phase !== 'open' || !isQuestion(state.slide) || this.currentVote() !== undefined) return;
    this.save({ ...me, votes: { ...me.votes, [state.slide.id]: option } });
    this.send({ type: 'vote', slideId: state.slide.id, option });
  }

  /** Nothing connects until the visitor has chosen a nickname. */
  private async connect(): Promise<void> {
    const me = this.me();
    if (this.started || !me) return;
    this.started = true;
    try {
      await this.realtime.connect(async () => (await fetchToken('/api/audience-token', { clientId: me.pid })).token);
      await this.realtime.channel(stateChannel(this.id), true).subscribe((message) => this.onState(message.data as LiveState));
    } catch (error) {
      this.started = false;
      this.error.set(error instanceof TokenError && error.status === 503 ? 'not-configured' : 'failed');
      return;
    }
    // Every (re)connect: introduce ourselves so the presenter republishes the current state.
    this.realtime.onConnected(() => this.hello());
    this.hello();
  }

  private hello(): void {
    const me = this.me();
    if (me) this.send({ type: 'hello', nick: me.nick, tag: me.tag });
  }

  private send(message: InMessage): void {
    try {
      this.realtime.channel(inChannel(this.id)).publish('in', message).catch(() => undefined);
    } catch {
      // not connected yet: the connected handler sends hello again
    }
  }

  private onState(state: LiveState): void {
    if (!state || typeof state !== 'object') return;
    const current = this.state();
    if (current && state.v < current.v && state.phase !== 'ended') return; // stale or out of order
    this.state.set(state);
    if (state.phase === 'ended') this.finish();
  }

  /** The presenter ended the session: delete everything this phone stored. */
  private finish(): void {
    this.ended.set(true);
    localStorage.removeItem(this.key());
    this.me.set(null);
    this.realtime.close();
  }

  private save(me: Me): void {
    localStorage.setItem(this.key(), JSON.stringify(me));
    this.me.set(me);
  }

  private key(): string {
    return `pres:${this.id}:me`;
  }
}
