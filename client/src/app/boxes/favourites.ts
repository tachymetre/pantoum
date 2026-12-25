import { Component, input } from '@angular/core';
import type { BoxOf } from '../api/types';
import { isWebAddress } from '../document/elements';

/** The best films, the worst jokes, or whatever else belongs into a list. */
@Component({
  selector: 'app-favourites',
  template: `
    <ol [class.has-marker]="list().marker">
      @for (item of list().items; track $index) {
        <li>
          @if (list().marker; as marker) {
            <span aria-hidden="true">{{ marker }}</span>
          }
          @if (item.href && isWebAddress(item.href)) {
            <a [href]="item.href" target="_blank" rel="noopener nofollow ugc">{{ item.text }}</a>
          } @else {
            {{ item.text }}
          }
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: grid;
      gap: 0.5rem;
      margin: 0;
      padding: 0 0 0 1.5rem;
      overflow-wrap: anywhere;
    }

    li {
      padding-inline-start: 0.25rem;
    }

    li::marker {
      color: var(--accent);
      font-weight: 700;
    }

    .has-marker {
      padding: 0;
      list-style: none;
    }

    .has-marker li {
      position: relative;
      padding-inline-start: 2rem;
    }

    span {
      position: absolute;
      left: 0;
    }

    a {
      text-decoration: underline;
      text-underline-offset: 0.15em;
    }
  `,
})
export class Favourites {
  readonly list = input.required<BoxOf<'list'>>();

  protected readonly isWebAddress = isWebAddress;
}
