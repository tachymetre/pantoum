import {
  afterNextRender,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
  untracked,
} from '@angular/core';
import type { Box } from '../api/types';
import { PAPERS } from '../boxes/papers';
import { titleOf } from '../boxes/titles';
import { EmojiPicker } from '../composer/emoji-picker';
import { PICTURE_TYPES } from '../composer/shrink';
import { COLORS } from '../document/document';
import { isCalm } from '../ui/dragging';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import type { Item } from './arrangement';
import { MAX_ADDRESS, MAX_NOTE, MAX_PHOTOS, MAX_SONG, MAX_TITLE } from './limits';
import { itemsOf, textOf } from './list-text';
import { type BoxChange, Workbench } from './workbench';

/** Changes what is in a box. Everything can be seen in the box below at once. */
@Component({
  selector: 'app-box-form',
  imports: [EmojiPicker, Icon],
  templateUrl: './box-form.html',
  styleUrls: ['./frame.css', './box-form.css'],
  host: { '(keydown.enter)': 'finish($event)' },
})
export class BoxForm {
  protected readonly bench = inject(Workbench);

  readonly item = input.required<Item>();

  protected readonly icons = icons;
  protected readonly colors = COLORS;
  protected readonly pictureTypes = PICTURE_TYPES.join();
  protected readonly papers = PAPERS;
  protected readonly max = {
    title: MAX_TITLE,
    note: MAX_NOTE,
    photos: MAX_PHOTOS,
    song: MAX_SONG,
    address: MAX_ADDRESS,
  };
  protected readonly itemsOf = itemsOf;
  protected readonly isChoosing = signal(false);
  /** What the box is called without a title of its own. */
  protected readonly usualTitle = computed(() => titleOf({ kind: this.item().box.kind } as Box));
  /** Only what the list was like at the beginning. While somebody types, the field must not be tidied up. */
  protected readonly text = computed(() =>
    untracked(() => {
      const { box } = this.item();
      return box.kind === 'list' ? textOf(box.items) : '';
    }),
  );
  protected readonly photos = computed(() => {
    const { box } = this.item();
    if (box.kind !== 'photos') return [];
    const known = new Map(this.bench.pictures().map((picture) => [picture.id, picture]));
    return box.pictures.flatMap((id) => known.get(id) ?? []);
  });

  constructor() {
    const { nativeElement: form } = inject<ElementRef<HTMLElement>>(ElementRef);
    afterNextRender(() => {
      form.querySelector<HTMLElement>('input, textarea')?.focus({ preventScroll: true });
      form.scrollIntoView({ block: 'nearest', behavior: isCalm() ? 'instant' : 'smooth' });
    });
  }

  protected set(changes: BoxChange): void {
    this.bench.change(this.item().id, changes);
  }

  /** Like `set`, but for something that comes letter by letter. */
  protected type(changes: BoxChange): void {
    this.bench.change(this.item().id, changes, true);
  }

  protected setAddress(href: string): void {
    this.type({ href });
    void this.bench.nameSong(this.item().id);
  }

  protected choosePhotos(event: Event): void {
    const field = event.target as HTMLInputElement;
    void this.bench.addPhotos(this.item().id, [...(field.files ?? [])]);
    // Otherwise, nobody could choose the same file again.
    field.value = '';
  }

  /** In a single line of text, the enter key means that somebody is done, unless they have just picked an emoji. */
  protected finish(event: Event): void {
    const isLine = event.target instanceof HTMLInputElement;
    const isTaken = event.defaultPrevented || (event as KeyboardEvent).isComposing;
    if (isLine && !isTaken) this.bench.edit(null);
  }

  protected valueOf(event: Event): string {
    return (event.target as HTMLInputElement | HTMLTextAreaElement).value;
  }
}
