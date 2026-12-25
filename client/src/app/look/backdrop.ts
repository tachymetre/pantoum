import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { Fonts } from './fonts';
import { backdropStyle } from './styles';
import type { Theme } from './theme';

/** Lies below the paper of a story, in the color and with the pattern of its theme. */
@Component({
  selector: 'app-backdrop',
  template: `
    @if (pattern(); as pattern) {
      <div class="pattern" [class]="pattern" aria-hidden="true"></div>
    }
    <ng-content />
  `,
  styleUrl: './backdrop.css',
  // The preview of a look in the editor has the same patterns.
  encapsulation: ViewEncapsulation.None,
  host: { class: 'backdrop', '[class.is-themed]': 'theme() !== null', '[style]': 'style()' },
})
export class Backdrop {
  readonly theme = input.required<Theme | null>();
  /** Loads the fonts only when somebody is about to see them. */
  readonly isLazy = input(false);

  protected readonly style = computed(() => backdropStyle(this.theme()));
  protected readonly pattern = computed(() => this.theme()?.backdrop);

  constructor() {
    const fonts = inject(Fonts);
    const { nativeElement: host } = inject<ElementRef<HTMLElement>>(ElementRef);
    effect(() => {
      if (!this.isLazy()) fonts.loadFor(this.theme());
    });
    afterRenderEffect((onCleanup) => {
      const theme = this.theme();
      if (!this.isLazy() || !(theme?.font ?? theme?.titleFont)) return;
      const observer = new IntersectionObserver(
        ([entry]) => {
          if (!entry?.isIntersecting) return;
          fonts.loadFor(theme);
          observer.disconnect();
        },
        { rootMargin: '600px' },
      );
      observer.observe(host);
      onCleanup(() => {
        observer.disconnect();
      });
    });
  }
}
