import {
  Component,
  DOCUMENT,
  effect,
  ElementRef,
  inject,
  input,
  ViewEncapsulation,
} from '@angular/core';
import { messageOf } from '../api/errors';
import type { Picture } from '../api/types';
import { Fonts } from '../look/fonts';
import { Notice } from '../ui/notice';
import type { Block, StoryDocument } from './document';
import { hasPlayers, Players } from './players';
import { Renderer } from './renderer';

/** People write by hand below their polaroids, and on their cassettes. */
export function isHandwritten({ type, attrs }: Block): boolean {
  return (
    (type === 'picture' && attrs.frame === 'polaroid' && !!attrs.caption) ||
    (type === 'player' && attrs.look === 'cassette')
  );
}

export function hasNotes({ content }: StoryDocument): boolean {
  return content.some(isHandwritten);
}

/** Shows the text of a post, just as it looks in the editor. */
@Component({
  selector: 'app-story',
  template: '',
  // The editor uses the same styles, for elements that Angular does not know about.
  styleUrl: './story.css',
  encapsulation: ViewEncapsulation.None,
  host: { class: 'story', '(click)': 'play($event)' },
})
export class Story {
  private readonly notice = inject(Notice);
  private readonly players = inject(Players);

  readonly document = input.required<StoryDocument>();
  readonly pictures = input<readonly Picture[]>([]);

  constructor() {
    const { nativeElement: host } = inject<ElementRef<HTMLElement>>(ElementRef);
    const dom = inject(DOCUMENT);
    const fonts = inject(Fonts);
    let isThere = host.hasChildNodes();

    effect(() => {
      const story = this.document();
      const pictures = this.pictures();
      if (hasNotes(story)) fonts.load('hand');
      // The first time, the story may have come with the page.
      if (isThere) {
        isThere = false;
        this.watch(host.querySelectorAll('.player'));
        return;
      }
      host.textContent = '';
      const needsKit = hasPlayers(story);
      const kit = needsKit ? this.players.kit() : undefined;
      if (needsKit && !kit) {
        // As soon as it is there, this runs again.
        void this.players.load();
        return;
      }
      host.appendChild(new Renderer(dom, kit?.make).render(story, pictures));
    });
  }

  /** A click anywhere on a player starts it. But nothing stops it by accident, there is a button for that. */
  protected async play({ target }: Event): Promise<void> {
    const element = target as Element;
    const figure = element.closest<HTMLElement>('.player');
    const isOn = figure?.classList.contains('is-on');
    if (!figure || element.closest('a') || (isOn && !element.closest('button'))) return;
    try {
      const kit = await this.players.load();
      kit.toggle(figure);
    } catch (error) {
      this.notice.show(messageOf(error));
    }
  }

  /** When somebody points at a player, a click is likely to follow. */
  private watch(players: Iterable<Element>): void {
    // If this does not work, nobody has to know. The click tries it again.
    const prepare = () => void this.players.load().catch(() => undefined);
    for (const player of players) {
      player.addEventListener('pointerenter', prepare, { once: true });
      player.addEventListener('focusin', prepare, { once: true });
    }
  }
}
