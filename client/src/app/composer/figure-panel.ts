import { Component, computed, input } from '@angular/core';
import {
  type Figure,
  type Frame,
  FRAMES,
  MAX_TILT,
  MIN_WIDTH,
  type Placed,
  PLAYER_LOOKS,
  type PlayerLook,
} from '../document/document';
import { Icon } from '../ui/icon';
import type { Editor } from './editor';
import { editorIcons } from './editor-icons';
import { changeLook } from './new-player';
import { ToolMenu } from './tool-menu';

/** What there is to say about figures in words: the name of the field, what to call it, and a hint inside of it. */
const FIELDS = {
  picture: [
    { name: 'caption', label: 'Caption', hint: 'Caption', max: 300 },
    {
      name: 'alt',
      label: 'Description for people who cannot see it',
      hint: 'What is to be seen?',
      max: 300,
    },
  ],
  player: [
    { name: 'title', label: 'Name of the song or video', hint: 'What is it called?', max: 100 },
    { name: 'artist', label: 'Artist', hint: 'Who is it by?', max: 100 },
  ],
} as const;

type Look = Frame | PlayerLook | null;

const NAMES: Partial<Record<PlayerLook, string>> = { turntable: 'record player' };

/** Another row of the toolbar, for the picture or the player that is selected. */
@Component({
  selector: 'app-figure-panel',
  imports: [Icon, ToolMenu],
  templateUrl: './figure-panel.html',
  styleUrl: './figure-panel.css',
  host: { role: 'group', '[attr.aria-label]': 'name()', class: 'toolbar' },
})
export class FigurePanel {
  readonly editor = input.required<Editor>();
  readonly figure = input.required<Figure>();

  protected readonly icons = editorIcons;
  protected readonly maxTilt = MAX_TILT;
  protected readonly places = [
    { align: 'left', icon: 'left', name: 'On the left, with text next to it' },
    { align: null, icon: 'center', name: 'In the middle' },
    { align: 'right', icon: 'right', name: 'On the right, with text next to it' },
  ] as const;

  protected readonly attrs = computed<Placed>(() => this.figure().attrs);
  protected readonly isPicture = computed(() => this.figure().type === 'picture');
  protected readonly name = computed(() => (this.isPicture() ? 'Picture' : 'Music or video'));
  protected readonly looks = computed<readonly Look[]>(() =>
    this.isPicture() ? [null, ...FRAMES] : PLAYER_LOOKS,
  );
  protected readonly look = computed<Look>(() => {
    const { type, attrs } = this.figure();
    return type === 'picture' ? (attrs.frame ?? null) : attrs.look;
  });
  protected readonly minWidth = computed(() => MIN_WIDTH[this.figure().type]);
  protected readonly fields = computed(() => {
    const { type, attrs } = this.figure();
    const texts = type === 'picture' ? [attrs.caption, attrs.alt] : [attrs.title, attrs.artist];
    return FIELDS[type].map((field, i) => ({ ...field, value: texts[i] ?? '' }));
  });

  protected nameOf(look: Look): string {
    return look === null ? 'no frame' : (NAMES[look as PlayerLook] ?? look);
  }

  protected setLook(look: Look): void {
    const { type, attrs } = this.figure();
    this.editor().dress(
      type === 'picture' ? { frame: look as Frame | null } : changeLook(attrs, look as PlayerLook),
    );
  }

  protected setAlign(align: Placed['align']): void {
    const { width } = this.attrs();
    // Next to a figure as wide as the text, there would be no place for the text.
    const isTooWide = align !== null && (width ?? 100) > 60;
    this.editor().dress(isTooWide ? { align, width: 45 } : { align });
  }

  /** Sliders and fields show at once what they do, but only the result counts. */
  protected change(event: Event): void {
    const field = event.target as HTMLInputElement;
    const change = this.read(field);
    if (event.type === 'input') this.editor().preview(change);
    else this.editor().dress(change);
  }

  protected remove(): void {
    this.editor().deleteSelected();
  }

  private read({ name, value }: HTMLInputElement): Partial<Figure['attrs']> {
    switch (name) {
      case 'width':
        return { width: value === '100' ? null : Number(value) };
      case 'tilt':
        return { tilt: Number(value) || null };
      default:
        return { [name]: value.trim() || null };
    }
  }
}
