import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Content } from '../../../core/models/content/content';
import { Links } from '../../../core/models/links/links';
import { ContentService } from '../../../core/services/content.service';
import { LanguageToggleComponent } from '../../../shared/components/language-toggle/language-toggle.component';
import { ContentblockFooterComponent } from '../../contentblocks/contentblock-footer/contentblock-footer.component';

@Component({
  selector: 'app-privacy-page',
  imports: [RouterLink, LanguageToggleComponent, ContentblockFooterComponent],
  templateUrl: './privacy.page.html',
  styleUrl: './privacy.page.scss',
})
export class PrivacyPage {
  readonly Content = Content;
  readonly Links = Links;
  readonly contentService = inject(ContentService);
}
