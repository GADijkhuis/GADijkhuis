import { NgTemplateOutlet } from '@angular/common';
import { Component, DestroyRef, HostListener, afterNextRender, computed, effect, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ContentService } from '../../../../core/services/content.service';
import { ButtonComponent } from '../../../../shared/components/button/button.component';
import { TagComponent } from '../../../../shared/components/tag/tag.component';
import { NOTES_CHANNEL, NotesMessage, Presentation, isQuestion, parseNotesMessage } from '../../models/presentation.model';
import { PresentationContent } from '../../presentation.content';
import { PresenterSessionService } from '../../services/presenter-session.service';
import { RealtimeService, TokenError } from '../../services/realtime.service';

@Component({
  selector: 'app-presenter-page',
  imports: [ButtonComponent, TagComponent, NgTemplateOutlet],
  providers: [RealtimeService, PresenterSessionService],
  templateUrl: './presenter.page.html',
  styleUrls: ['./presenter.page.scss', './slide-kit.scss'],
})
export class PresenterPage {
  readonly session = inject(PresenterSessionService);
  readonly content = inject(ContentService);
  private readonly destroyRef = inject(DestroyRef);
  readonly T = PresentationContent;

  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly id = this.route.paramMap.get('id') ?? '';
  /** /presentations/:id/view: the same page without login, websocket, QR or vote counts. */
  readonly viewOnly = this.route.data['view'] === true;

  readonly joinUrl = signal('');
  readonly qr = signal<string | null>(null);
  readonly loginError = signal<'invalid' | 'unavailable' | null>(null);
  readonly busy = signal(false);
  readonly controlsVisible = signal(true);
  private hideTimer: ReturnType<typeof setTimeout> | null = null;

  /** One slide, tracked by id: the page re-creates it (and its fade-in) when the slide changes, not on a vote. */
  readonly stage = computed(() => {
    const slide = this.session.currentSlide();
    return slide ? [slide] : [];
  });
  readonly progress = computed(() => ((this.session.slideIndex() + 1) / Math.max(this.session.slides().length, 1)) * 100);

  /** Speaker notes window: local BroadcastChannel only (no network, no Ably). */
  private notesChannel: BroadcastChannel | null = null;
  private readonly notesReady = signal(false);

  readonly contentSlide = computed(() => {
    const slide = this.session.currentSlide();
    return slide?.type === 'content' ? slide : null;
  });
  readonly isDark = computed(() => this.contentSlide()?.layout === 'statement');
  readonly questionSlide = computed(() => {
    const slide = this.session.currentSlide();
    return slide && isQuestion(slide) ? slide : null;
  });
  readonly correctIndex = computed(() => {
    const slide = this.questionSlide();
    return slide?.type === 'quiz' && this.session.phase() === 'revealed' ? slide.correct : undefined;
  });
  readonly isQuiz = computed(() => this.questionSlide()?.type === 'quiz');
  readonly rows = computed(() => {
    const slide = this.questionSlide();
    const counts = this.session.counts();
    const total = counts.reduce((sum, n) => sum + n, 0);
    return (slide?.options ?? []).map((label, i) => ({ label, count: counts[i] ?? 0, percent: total ? Math.round(((counts[i] ?? 0) / total) * 100) : 0 }));
  });
  readonly secondsLeft = computed(() => Math.ceil((this.session.timeLeftMs() ?? 0) / 1000));
  readonly timePercent = computed(() => {
    const seconds = this.questionSlide()?.timerSeconds;
    return seconds ? ((this.session.timeLeftMs() ?? 0) / (seconds * 1000)) * 100 : 0;
  });
  readonly isFirst = computed(() => this.session.slideIndex() === 0);
  readonly isLast = computed(() => this.session.slideIndex() >= this.session.slides().length - 1);
  readonly canOpen = computed(() => !!this.questionSlide() && (this.session.phase() === 'idle' || this.session.phase() === 'closed'));
  readonly canClose = computed(() => this.session.phase() === 'open');
  readonly canReveal = computed(() => !!this.questionSlide() && (this.session.phase() === 'open' || this.session.phase() === 'closed'));
  /** The QR is on question slides, and on the first two slides so people can join early. */
  readonly showJoin = computed(() => !!this.joinUrl() && (!!this.questionSlide() || this.session.slideIndex() < 2));
  readonly shortUrl = computed(() => this.joinUrl().replace(/^https?:\/\//, ''));
  readonly statusLabel = computed(() => {
    const status = this.session.realtime.status();
    return status === 'connected' ? this.T.connected : status === 'offline' ? this.T.offline : this.T.reconnecting;
  });

  constructor() {
    this.session.init(this.id, this.route.data['presentation'] as Presentation, this.viewOnly);

    afterNextRender(() => {
      this.openNotesChannel();
      if (this.viewOnly) return; // no join URL (so no QR), no stored session, no connection
      this.joinUrl.set(`${location.origin}/presentations/${this.id}/join`);
      this.session.loadFromStorage();
      void this.session.start();
    });

    // Tell the notes window where we are (only while logged in: a logged-out page shows no slide).
    effect(() => {
      if (!this.notesReady() || !this.session.loggedIn()) return;
      this.postSlide(this.session.slideIndex());
    });

    // The QR is drawn locally: no network request, and the CSP already allows `img-src data:`.
    effect(() => {
      const url = this.joinUrl();
      if (!url) return;
      import('qrcode')
        .then((module) => {
          // qrcode is CommonJS: the API is on `.default` or on the namespace depending on the bundler.
          const qrcode = (module as unknown as { default?: typeof module }).default ?? module;
          return qrcode.toDataURL(url, { margin: 1, width: 480, color: { dark: '#000000', light: '#F9F8F6' } });
        })
        .then((data) => this.qr.set(data));
    });
  }

  private openNotesChannel(): void {
    if (typeof BroadcastChannel === 'undefined') return;
    const channel = new BroadcastChannel(NOTES_CHANNEL);
    channel.onmessage = (event: MessageEvent) => this.onNotesMessage(parseNotesMessage(event.data));
    this.notesChannel = channel;
    this.destroyRef.onDestroy(() => channel.close());
    this.notesReady.set(true);
  }

  private postSlide(index: number): void {
    const message: NotesMessage = { type: 'slide', id: this.id, index };
    this.notesChannel?.postMessage(message);
  }

  private onNotesMessage(message: NotesMessage | null): void {
    if (!message || message.id !== this.id || !this.session.loggedIn()) return; // a logged-out presenter can't be steered
    if (message.type === 'where') this.postSlide(this.session.slideIndex());
    else if (message.type === 'go') message.dir === 'next' ? this.session.next() : this.session.prev();
  }

  openNotes(): void {
    window.open(`/presentations/${this.id}/notes`, `pres-notes-${this.id}`, 'popup,noopener,width=1000,height=760');
  }

  async signIn(code: string): Promise<void> {
    this.loginError.set(null);
    this.busy.set(true);
    try {
      await this.session.signIn(code.trim());
      await this.session.start();
    } catch (error) {
      this.loginError.set(error instanceof TokenError && error.status === 401 ? 'invalid' : 'unavailable');
    } finally {
      this.busy.set(false);
    }
  }

  /** View mode: R shows the correct answer of a quiz, R again hides it. */
  toggleAnswer(): void {
    if (!this.isQuiz()) return;
    if (this.session.phase() === 'revealed') this.session.phase.set('idle');
    else this.session.reveal();
  }

  async end(): Promise<void> {
    if (confirm(this.content.resolve(this.T.ctrl_end_confirm))) await this.session.end();
  }

  @HostListener('window:mousemove')
  showControls(): void {
    this.controlsVisible.set(true);
    if (this.hideTimer) clearTimeout(this.hideTimer);
    this.hideTimer = setTimeout(() => this.controlsVisible.set(false), 3000);
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    const target = event.target as HTMLElement | null;
    if (target && ['INPUT', 'TEXTAREA'].includes(target.tagName)) return;
    if (!this.session.loggedIn() || event.metaKey || event.ctrlKey || event.altKey) return;

    switch (event.key) {
      case 'ArrowRight':
      case ' ':
      case 'PageDown':
        event.preventDefault();
        this.session.next();
        break;
      case 'ArrowLeft':
      case 'PageUp':
        event.preventDefault();
        this.session.prev();
        break;
      case 'o':
      case 'O':
        if (!this.viewOnly) this.session.open();
        break;
      case 'c':
      case 'C':
        if (!this.viewOnly) this.session.close();
        break;
      case 'r':
      case 'R':
        if (this.viewOnly) this.toggleAnswer();
        else this.session.reveal();
        break;
      case 'n':
      case 'N':
        this.openNotes();
        break;
      case 'f':
      case 'F':
        if (document.fullscreenElement) void document.exitFullscreen();
        else void document.documentElement.requestFullscreen?.();
        break;
      case 'e':
      case 'E':
        if (!this.viewOnly) void this.end();
        break;
    }
  }
}
