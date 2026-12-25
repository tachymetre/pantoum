import { Component, input } from '@angular/core';

/** An outline icon in the color and size of the text around it. It is only a decoration: the text says it all. */
@Component({
  selector: 'app-icon',
  host: { 'aria-hidden': 'true' },
  template: `<svg viewBox="0 0 24 24"><path [attr.d]="path()" /></svg>`,
  styles: `
    :host {
      display: inline-flex;
      flex: none;
      font-size: 1.15em;
      vertical-align: -0.15em;
    }

    svg {
      width: 1em;
      height: 1em;
      fill: var(--fill, none);
      stroke: currentColor;
      stroke-width: 2;
      stroke-linecap: round;
      stroke-linejoin: round;
    }
  `,
})
export class Icon {
  readonly path = input.required<string>();
}
