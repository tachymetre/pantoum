import { Component, input } from '@angular/core';
import type { Picture } from '../api/types';
import { Lightbox } from './lightbox';

/** Photos that somebody has pinned to a wall, never quite straight. */
@Component({
  selector: 'app-photo-wall',
  imports: [Lightbox],
  template: `
    <ul [class.is-single]="pictures().length === 1">
      @for (picture of pictures(); track picture.id) {
        <li>
          <button
            type="button"
            [attr.aria-label]="'Show photo ' + ($index + 1) + ' of ' + pictures().length"
            (click)="lightbox.open($index)"
          >
            <img
              alt=""
              [attr.loading]="isUrgent() && $index < 4 ? 'eager' : 'lazy'"
              decoding="async"
              sizes="(width < 60rem) 50vw, 18rem"
              [attr.width]="picture.width"
              [attr.height]="picture.height"
              [attr.srcset]="picture.srcset"
              [src]="picture.still ?? picture.src"
              [style.background-image]="'url(' + picture.placeholder + ')'"
            />
          </button>
        </li>
      }
    </ul>
    <app-lightbox #lightbox [pictures]="pictures()" />
  `,
  styles: `
    ul {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(min(7rem, 45%), 1fr));
      gap: 0.875rem;
    }

    ul:not(.is-single) li {
      max-width: 15rem;
    }

    .is-single {
      grid-template-columns: 1fr;
    }

    button {
      display: block;
      width: 100%;
      padding: 0.375rem;
      border: 0;
      border-radius: 0.125rem;
      background: #fff;
      box-shadow: 0 0.125rem 0.5rem rgb(0 0 0 / 28%);
      rotate: -2deg;
      cursor: zoom-in;
    }

    li:nth-child(3n + 2) button {
      rotate: 1.5deg;
    }

    li:nth-child(3n) button {
      rotate: -0.5deg;
    }

    img {
      display: block;
      width: 100%;
      height: auto;
      aspect-ratio: 1;
      background-size: cover;
      object-fit: cover;
    }

    .is-single img {
      aspect-ratio: auto;
    }

    @media (prefers-reduced-motion: no-preference) {
      button {
        transition:
          rotate 160ms ease-out,
          scale 160ms ease-out;
      }

      button:hover {
        rotate: 0deg;
        scale: 1.04;
      }
    }
  `,
})
export class PhotoWall {
  readonly pictures = input.required<readonly Picture[]>();
  /** Whether visitors see the first of them at once, without scrolling. */
  readonly isUrgent = input(false);
}
