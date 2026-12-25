import { Component, inject, input } from '@angular/core';
import type { BoxOf } from '../api/types';
import { Fonts } from '../look/fonts';

/** A piece of paper that sticks to the page. It is as bright at night as it is during the day. */
@Component({
  selector: 'app-note',
  host: { '[class]': 'note().color' },
  template: `{{ note().text }}`,
  styles: `
    :host {
      position: relative;
      display: block;
      padding: 1.75rem 1.375rem 1.375rem;
      background: linear-gradient(rgb(255 255 255 / 40%), transparent 45%) var(--sheet);
      box-shadow: 0 0.375rem 1rem rgb(0 0 0 / 22%);
      color: #23242f;
      font-family: 'Patrick Hand', var(--sans);
      font-size: 1.25rem;
      line-height: 1.4;
      overflow-wrap: anywhere;
      rotate: -1.25deg;
      white-space: pre-line;
    }

    /* Something has to hold it. */
    :host::before {
      position: absolute;
      top: -0.625rem;
      left: calc(50% - 2.75rem);
      width: 5.5rem;
      height: 1.375rem;
      background: rgb(255 255 255 / 55%);
      box-shadow: 0 1px 3px rgb(0 0 0 / 18%);
      content: '';
      rotate: 2.5deg;
    }

    :host(.red) {
      --sheet: #ffc9c4;
    }

    :host(.orange) {
      --sheet: #ffd8a8;
    }

    :host(.yellow) {
      --sheet: #fff09a;
    }

    :host(.green) {
      --sheet: #cdf2bd;
    }

    :host(.teal) {
      --sheet: #b9f0e8;
    }

    :host(.blue) {
      --sheet: #c5e2ff;
    }

    :host(.purple) {
      --sheet: #e2d3ff;
    }

    :host(.pink) {
      --sheet: #ffcfe5;
    }

    :host(.gray) {
      --sheet: #e6e6ec;
    }
  `,
})
export class Note {
  readonly note = input.required<BoxOf<'note'>>();

  constructor() {
    inject(Fonts).load('hand');
  }
}
