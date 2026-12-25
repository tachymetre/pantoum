import { Component, computed, type ElementRef, input, signal, viewChild } from '@angular/core';
import type { Picture } from '../api/types';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';

/** Shows photos as large as the window allows. */
@Component({
  selector: 'app-lightbox',
  imports: [Icon],
  host: { '(keydown.arrowLeft)': 'step(-1)', '(keydown.arrowRight)': 'step(1)' },
  template: `
    <dialog #dialog closedby="any" aria-label="Photos" (close)="index.set(null)">
      @if (picture(); as picture) {
        <img
          sizes="100vw"
          [alt]="'Photo ' + ((index() ?? 0) + 1) + ' of ' + pictures().length"
          [attr.width]="picture.width"
          [attr.height]="picture.height"
          [attr.srcset]="picture.srcset"
          [src]="picture.src"
          [style.background-image]="'url(' + picture.placeholder + ')'"
        />
        @if (pictures().length > 1) {
          <button type="button" aria-label="Previous photo" (click)="step(-1)">
            <app-icon [path]="icons.older" />
          </button>
          <button type="button" class="next" aria-label="Next photo" (click)="step(1)">
            <app-icon [path]="icons.newer" />
          </button>
        }
        <button type="button" class="close" aria-label="Close" (click)="dialog.close()">
          <app-icon [path]="icons.close" />
        </button>
      }
    </dialog>
  `,
  styles: `
    dialog {
      max-width: none;
      max-height: none;
      padding: 0;
      border: 0;
      background: none;
      overscroll-behavior: contain;
    }

    dialog::backdrop {
      background: rgb(10 10 20 / 88%);
    }

    img {
      display: block;
      width: auto;
      max-width: calc(100vw - 1.5rem);
      height: auto;
      max-height: calc(100dvh - 1.5rem);
      border-radius: 0.5rem;
      background-size: cover;
    }

    button {
      position: fixed;
      top: calc(50% - 1.5rem);
      left: 0.75rem;
      display: grid;
      width: 3rem;
      height: 3rem;
      padding: 0;
      border: 1px solid rgb(255 255 255 / 35%);
      border-radius: 50%;
      background: rgb(20 20 35 / 75%);
      color: #fff;
      font-size: 1.125rem;
      place-items: center;
    }

    button:hover {
      background: #353866;
    }

    button:focus-visible {
      outline-color: #fff;
    }

    .next {
      right: 0.75rem;
      left: auto;
    }

    .close {
      top: 0.75rem;
      right: 0.75rem;
      left: auto;
    }
  `,
})
export class Lightbox {
  private readonly dialog = viewChild.required<ElementRef<HTMLDialogElement>>('dialog');

  readonly pictures = input.required<readonly Picture[]>();

  protected readonly icons = icons;
  protected readonly index = signal<number | null>(null);
  protected readonly picture = computed(() => this.pictures()[this.index() ?? -1]);

  open(index: number): void {
    this.index.set(index);
    this.dialog().nativeElement.showModal();
  }

  /** After the last one comes the first one. */
  protected step(by: -1 | 1): void {
    const { length } = this.pictures();
    this.index.update((index) => ((index ?? 0) + by + length) % length);
  }
}
