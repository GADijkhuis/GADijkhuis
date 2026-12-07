import { Component, afterNextRender, computed, inject } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { ContentService } from '../../../../core/services/content.service';
import { ButtonComponent } from '../../../../shared/components/button/button.component';
import { LanguageToggleComponent } from '../../../../shared/components/language-toggle/language-toggle.component';
import { TagComponent } from '../../../../shared/components/tag/tag.component';
import { MAX_NICK, isQuestion } from '../../models/presentation.model';
import { PresentationContent } from '../../presentation.content';
import { AudienceSessionService } from '../../services/audience-session.service';
import { RealtimeService } from '../../services/realtime.service';

@Component({
  selector: 'app-join-page',
  imports: [ButtonComponent, LanguageToggleComponent, TagComponent],
  providers: [RealtimeService, AudienceSessionService],
  templateUrl: './join.page.html',
  styleUrl: './join.page.scss',
})
export class JoinPage {
  readonly session = inject(AudienceSessionService);
  readonly content = inject(ContentService);
  readonly T = PresentationContent;
  readonly maxNick = MAX_NICK;

  /** The question to answer, or null while the presenter is on a content slide. */
  readonly question = computed(() => {
    const slide = this.session.state()?.slide;
    return slide && isQuestion(slide) ? slide : null;
  });
  readonly phase = computed(() => this.session.state()?.phase ?? 'idle');
  /** A question is only shown once the presenter has opened it. */
  readonly showQuestion = computed(() => !!this.question() && this.phase() !== 'idle');
  readonly correctIndex = computed(() => {
    const state = this.session.state();
    return state?.slide.type === 'quiz' && state.phase === 'revealed' ? state.correct : undefined;
  });
  readonly statusLabel = computed(() => {
    const status = this.session.realtime.status();
    return status === 'connected' ? this.T.connected : status === 'offline' ? this.T.offline : this.T.reconnecting;
  });

  constructor() {
    this.session.init(inject(ActivatedRoute).snapshot.paramMap.get('id') ?? '');
    afterNextRender(() => this.session.loadFromStorage());
  }
}
