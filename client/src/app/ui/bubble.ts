import { Component } from '@angular/core';

/** What somebody says. The bubble points to the avatar next to it. */
@Component({
  selector: 'app-bubble',
  template: `<ng-content />`,
  styles: `
    :host {
      position: relative;
      display: block;
      min-width: 0;
      padding: 0.625rem 1rem;
      border-radius: 0.25rem 1.125rem 1.125rem;
      background: color-mix(in srgb, var(--accent) 9%, var(--surface));
      overflow-wrap: anywhere;
    }

    :host::before {
      position: absolute;
      top: 0;
      left: -0.5rem;
      width: 0.75rem;
      height: 0.875rem;
      background: inherit;
      clip-path: polygon(0 0, 100% 0, 100% 100%);
      content: '';
    }

    /* The avatar is on the other side. */
    :host(.is-mirrored) {
      border-radius: 1.125rem 0.25rem 1.125rem 1.125rem;
    }

    :host(.is-mirrored)::before {
      right: -0.5rem;
      left: auto;
      clip-path: polygon(0 0, 100% 0, 0 100%);
    }
  `,
})
export class Bubble {}
