import { DOCUMENT, inject, Service } from '@angular/core';
import { FONT_FACES } from './font-faces';
import type { Font, Theme } from './theme';

/** Loads fonts when a story needs them. The server puts them into the page, so that they come as early as possible. */
@Service()
export class Fonts {
  private readonly document = inject(DOCUMENT);

  loadFor(theme: Theme | null | undefined): void {
    this.load(theme?.font);
    this.load(theme?.titleFont);
  }

  load(font: Font | null | undefined): void {
    const id = `font-${font ?? ''}`;
    if (!font || this.document.getElementById(id)) return;
    const style = this.document.createElement('style');
    style.id = id;
    style.textContent = FONT_FACES[font].css;
    this.document.head.appendChild(style);
  }
}
