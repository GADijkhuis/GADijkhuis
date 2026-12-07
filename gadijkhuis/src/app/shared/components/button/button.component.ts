import { NgTemplateOutlet } from '@angular/common';
import { Component, Input } from '@angular/core';

/** An external link when `to` is set, otherwise a plain action button (use `(click)` on the host). */
@Component({
  selector: 'app-button',
  imports: [NgTemplateOutlet],
  templateUrl: './button.component.html',
  styleUrl: './button.component.scss',
})
export class ButtonComponent {
  @Input() to?: string
  @Input() dark: boolean = false
  @Input() disabled: boolean = false
}
