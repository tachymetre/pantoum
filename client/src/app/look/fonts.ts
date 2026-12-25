import { DOCUMENT, inject, Service, signal, untracked } from '@angular/core';
import { FONT_FACES } from './font-faces';
import type { Font, Theme } from './theme';

/** Loads fonts when a story needs them. The server puts them into the page, so that they come as early as possible. */
@Service()
export class Fonts {
  private readonly document = inject(DOCUMENT);
  private readonly known = signal<ReadonlySet<Font>>(new Set(this.fromServer()));

  readonly loaded = this.known.asReadonly();

  loadFor(theme: Theme | null | undefined): void {
    this.load(theme?.font);
    this.load(theme?.titleFont);
  }

  load(font: Font | null | undefined): void {
    if (!font || untracked(this.known).has(font)) return;
    const style = this.document.createElement('style');
    style.id = `font-${font}`;
    style.textContent = FONT_FACES[font].css;
    this.document.head.appendChild(style);
    this.known.update((fonts) => new Set(fonts).add(font));
  }

  private fromServer(): Font[] {
    const styles = [...this.document.querySelectorAll('style[id^="font-"]')];
    return styles.map(({ id }) => id.slice('font-'.length) as Font);
  }
}
