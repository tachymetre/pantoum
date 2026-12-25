import { computed, Directive, input } from '@angular/core';
import { paperStyle } from './styles';
import type { Theme } from './theme';

/** Makes an element the paper of a story. It belongs on an `app-backdrop`, which has the styles. */
@Directive({
  selector: '[appPaper]',
  host: { class: 'paper', '[class]': 'texture()', '[style]': 'style()' },
})
export class Paper {
  readonly theme = input.required<Theme | null>({ alias: 'appPaper' });

  protected readonly texture = computed(() => this.theme()?.texture ?? '');
  protected readonly style = computed(() => paperStyle(this.theme()));
}
