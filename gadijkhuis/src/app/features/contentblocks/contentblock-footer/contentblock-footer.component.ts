import { Component, inject } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Content } from '../../../core/models/content/content';
import { ContentService } from '../../../core/services/content.service';

@Component({
  selector: 'app-contentblock-footer',
  imports: [RouterLink],
  templateUrl: './contentblock-footer.component.html',
  styleUrl: './contentblock-footer.component.scss',
})
export class ContentblockFooterComponent {
  readonly Content = Content;
  readonly contentService = inject(ContentService);
  localYear = new Date().getFullYear()
}
