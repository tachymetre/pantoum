import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  input,
  linkedSignal,
  viewChild,
} from '@angular/core';
import type { BoxOf } from '../api/types';
import { isWebAddress } from '../document/elements';
import { playerFor } from '../document/player';

/** A song on a turntable. If it is from a service that we know, it plays right here. */
@Component({
  selector: 'app-record-player',
  template: `
    <div class="turntable" [class.is-playing]="isPlaying()" aria-hidden="true">
      <div class="record"></div>
      <div class="arm"></div>
    </div>
    <div class="about">
      <p class="song">{{ music().song }}</p>
      @if (music().artist; as artist) {
        <p class="artist">{{ artist }}</p>
      }
      @if (player(); as player) {
        <button type="button" class="button plain" (click)="isPlaying.set(!isPlaying())">
          {{ isPlaying() ? 'Stop' : 'Play from ' + player.service }}
        </button>
      } @else if (music().href; as href) {
        @if (isWebAddress(href)) {
          <a class="button plain" [href]="href" target="_blank" rel="noopener nofollow ugc">
            Listen
          </a>
        }
      }
    </div>
    <!-- Nothing comes from there before somebody asks for it. So nobody gets to know who is on this page. -->
    @if (isPlaying()) {
      <iframe
        #frame
        [class]="player()?.service"
        [title]="music().song"
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerpolicy="strict-origin-when-cross-origin"
      ></iframe>
    }
  `,
  styles: `
    :host {
      display: grid;
      grid-template-columns: 6.5rem minmax(0, 1fr);
      align-items: center;
      gap: 1rem 1.25rem;
    }

    .turntable {
      position: relative;
    }

    .record {
      aspect-ratio: 1;
      border-radius: 50%;
      background:
        radial-gradient(circle, var(--surface) 0 3%, transparent 3.75%),
        radial-gradient(circle, var(--accent) 0 21%, transparent 21.75%),
        conic-gradient(
          rgb(255 255 255 / 0%) 8%,
          rgb(255 255 255 / 22%) 14%,
          rgb(255 255 255 / 0%) 20% 56%,
          rgb(255 255 255 / 16%) 64%,
          rgb(255 255 255 / 0%) 72%
        ),
        repeating-radial-gradient(circle, #18181d 0 1.5px, #2b2b33 1.5px 3px);
      box-shadow: 0 0.25rem 0.75rem rgb(0 0 0 / 35%);
    }

    .arm {
      position: absolute;
      top: -4%;
      right: -4%;
      width: 6%;
      height: 62%;
      border-radius: 1rem;
      background: linear-gradient(90deg, #e9e9ef, #a9a9b6);
      box-shadow: 0 1px 3px rgb(0 0 0 / 50%);
      rotate: -6deg;
      transform-origin: 50% 6%;
    }

    /* The needle goes down on the record. */
    .is-playing .arm {
      rotate: 24deg;
    }

    @media (prefers-reduced-motion: no-preference) {
      .arm {
        transition: rotate 500ms ease-in-out;
      }

      .is-playing .record {
        animation: spin 1.8s linear infinite;
      }
    }

    @keyframes spin {
      to {
        rotate: 1turn;
      }
    }

    .about {
      display: grid;
      gap: 0.125rem;
      justify-items: start;
      overflow-wrap: anywhere;
    }

    .song {
      font-size: 1.125rem;
      font-weight: 700;
      line-height: 1.3;
    }

    .artist {
      color: var(--ink-soft);
    }

    .button {
      min-height: 2.25rem;
      margin-top: 0.5rem;
      padding-inline: 0.875rem;
    }

    iframe {
      grid-column: 1 / -1;
      width: 100%;
      border: 0;
      border-radius: 0.75rem;
    }

    .YouTube {
      aspect-ratio: 16 / 9;
    }

    .Spotify {
      height: 9.5rem;
    }
  `,
})
export class RecordPlayer {
  private readonly frame = viewChild<ElementRef<HTMLIFrameElement>>('frame');

  readonly music = input.required<BoxOf<'music'>>();

  protected readonly player = computed(() => playerFor({ source: this.music().href ?? '' }));
  /** With another song, it is quiet again. */
  protected readonly isPlaying = linkedSignal({
    source: () => this.player()?.src,
    computation: () => false,
  });

  protected readonly isWebAddress = isWebAddress;

  constructor() {
    afterRenderEffect(() => {
      const frame = this.frame()?.nativeElement;
      // Angular would only do this with an address that is marked as safe, and with 8 kB more for everybody. This one is
      // safe, because `playerFor` takes over nothing from the author but an id.
      if (frame) frame.src = this.player()?.src ?? '';
    });
  }
}
