import { Component, DestroyRef, HostListener, afterNextRender, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ContentService } from '../../../../core/services/content.service';
import { NOTES_CHANNEL, NotesMessage, Presentation, Slide, parseNotesMessage } from '../../models/presentation.model';
import { PresentationContent } from '../../presentation.content';

/**
 * Speaker notes window. The notes come from the presentation JSON (via the route resolver).
 * It follows the slides tab over a BroadcastChannel: local to this browser, no websocket, no Ably, no network.
 * Deliberately does not inject RealtimeService or PresenterSessionService.
 */
@Component({
  selector: 'app-notes-page',
  templateUrl: './notes.page.html',
  styleUrl: './notes.page.scss',
})
export class NotesPage {
  readonly content = inject(ContentService);
  readonly T = PresentationContent;

  private readonly route = inject(ActivatedRoute).snapshot;
  private readonly id = this.route.paramMap.get('id') ?? '';
  private readonly slides = (this.route.data['presentation'] as Presentation).slides;
  private channel: BroadcastChannel | null = null;
  private readonly destroyRef = inject(DestroyRef);

  /** null until the slides tab has told us where it is. */
  readonly index = signal<number | null>(null);
  readonly total = this.slides.length;
  readonly current = computed(() => this.slides[this.index() ?? -1] ?? null);
  readonly next = computed(() => this.slides[(this.index() ?? -1) + 1] ?? null);

  constructor() {
    afterNextRender(() => {
      if (typeof BroadcastChannel === 'undefined') return;
      const channel = new BroadcastChannel(NOTES_CHANNEL);
      channel.onmessage = (event: MessageEvent) => this.onMessage(parseNotesMessage(event.data));
      this.channel = channel;
      this.destroyRef.onDestroy(() => channel.close());
      this.send({ type: 'where', id: this.id }); // "where are we?", so the opening order doesn't matter
    });
  }

  label(slide: Slide): string {
    return slide.type === 'content' ? slide.title : slide.question;
  }

  private send(message: NotesMessage): void {
    this.channel?.postMessage(message);
  }

  private onMessage(message: NotesMessage | null): void {
    if (message?.type === 'slide' && message.id === this.id && message.index >= 0 && message.index < this.total) this.index.set(message.index);
  }

  @HostListener('window:keydown', ['$event'])
  onKeydown(event: KeyboardEvent): void {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    const dir = ['ArrowRight', ' ', 'PageDown'].includes(event.key) ? 'next' : ['ArrowLeft', 'PageUp'].includes(event.key) ? 'prev' : null;
    if (!dir) return;
    event.preventDefault();
    this.send({ type: 'go', id: this.id, dir });
  }
}
