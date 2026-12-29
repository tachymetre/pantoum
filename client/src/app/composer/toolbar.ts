import {
  Component,
  computed,
  ElementRef,
  inject,
  input,
  output,
  signal,
  ViewEncapsulation,
} from '@angular/core';
import { redo, undo } from 'prosemirror-history';
import type { Command } from 'prosemirror-state';
import {
  type Align,
  type Color,
  COLORS,
  DIVIDER_LOOKS,
  type DividerLook,
  type Effect,
  EFFECTS,
  HIGHLIGHT_LOOKS,
  type HighlightLook,
  type Size,
  SIZES,
} from '../document/document';
import { Icon } from '../ui/icon';
import { AddressForm } from './address-form';
import { insertBlocks } from './blocks';
import type { Editor } from './editor';
import { editorIcons } from './editor-icons';
import { EmojiPicker } from './emoji-picker';
import {
  type BlockKind,
  clearFormats,
  type Formats,
  type ListKind,
  setAlign,
  setBlock,
  setLink,
  setMark,
  toggle,
  toggleList,
} from './formats';
import { newPlayer } from './new-player';
import { schema } from './schema';
import { PICTURE_TYPES } from './shrink';
import { addSticker } from './stickers';
import { ToolMenu } from './tool-menu';

const NO_FORMATS: Partial<Formats> = {};

const isMac = typeof navigator !== 'undefined' && /Mac|iPhone|iPad/.test(navigator.userAgent);

/** All that an author can do to a text. Until the editor is there, everything is disabled. */
@Component({
  selector: 'app-toolbar',
  imports: [AddressForm, EmojiPicker, Icon, ToolMenu],
  templateUrl: './toolbar.html',
  // The menus have the same buttons.
  styleUrl: './toolbar.css',
  encapsulation: ViewEncapsulation.None,
  host: {
    role: 'toolbar',
    'aria-label': 'Formats',
    class: 'toolbar',
    '(mousedown)': 'keepSelection($event)',
    '(focusin)': 'remember($event)',
    '(keydown.arrowRight)': 'walk($event, 1)',
    '(keydown.arrowLeft)': 'walk($event, -1)',
  },
})
export class Toolbar {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly editor = input<Editor>();
  readonly pictures = output<File[]>();

  protected readonly formats = computed(() => this.editor()?.formats() ?? NO_FORMATS);
  protected readonly isOff = computed(() => !this.editor());
  protected readonly icons = editorIcons;
  protected readonly pictureTypes = PICTURE_TYPES.join();

  protected readonly kinds: readonly { readonly kind: BlockKind; readonly name: string }[] = [
    { kind: 'paragraph', name: 'Text' },
    { kind: 'heading2', name: 'Big heading' },
    { kind: 'heading3', name: 'Small heading' },
    { kind: 'quote', name: 'Quote' },
  ];
  protected readonly kindName = computed(
    () => this.kinds.find(({ kind }) => kind === this.formats().block)?.name ?? 'Text',
  );
  protected readonly basics = [
    { name: 'bold', label: `Bold (${shortcut('B')})` },
    { name: 'italic', label: `Italic (${shortcut('I')})` },
    { name: 'underline', label: `Underlined (${shortcut('U')})` },
    { name: 'strike', label: 'Crossed out' },
  ] as const;
  protected readonly alignments = [
    { align: null, icon: 'left', name: 'Left' },
    { align: 'center', icon: 'center', name: 'Center' },
    { align: 'right', icon: 'right', name: 'Right' },
  ] as const;
  protected readonly lists: readonly { readonly kind: ListKind; readonly label: string }[] = [
    { kind: 'bulletList', label: 'List' },
    { kind: 'orderedList', label: 'Numbered list' },
  ];
  protected readonly undoLabel = `Undo (${shortcut('Z')})`;
  protected readonly redoLabel = `Redo (${shortcut('Z', true)})`;

  protected readonly colors = COLORS;
  protected readonly looks = HIGHLIGHT_LOOKS;
  protected readonly sizes = SIZES;
  protected readonly effects = EFFECTS;
  protected readonly dividers = DIVIDER_LOOKS;

  protected readonly isPlayable = (address: string) => newPlayer(address) !== null;

  /** The last pen is still in the hand. */
  private readonly pen = signal<{ readonly color: Color; readonly look: HighlightLook }>({
    color: 'yellow',
    look: 'marker',
  });
  protected readonly highlight = computed(() => this.formats().highlight ?? this.pen());

  protected toggle(name: (typeof this.basics)[number]['name']): void {
    this.run(toggle(name));
  }

  protected setBlock(kind: BlockKind): void {
    this.run(setBlock(kind));
  }

  protected setAlign(align: Align | null): void {
    this.run(setAlign(align));
  }

  protected toggleList(kind: ListKind): void {
    this.run(toggleList(kind));
  }

  protected setColor(color: Color | null): void {
    this.run(setMark('color', color && { color }));
  }

  protected setHighlight(change: { color?: Color; look?: HighlightLook } | null): void {
    if (change) this.pen.set({ ...this.highlight(), ...change });
    this.run(setMark('highlight', change && this.pen()));
  }

  protected setSize(size: Size | null): void {
    this.run(setMark('size', size && { size }));
  }

  protected setEffect(effect: Effect | null): void {
    this.run(setMark('effect', effect && { effect }));
  }

  protected setLink(address: string): void {
    this.run(setLink(address));
  }

  protected insertDivider(look: DividerLook | null): void {
    this.run(insertBlocks(schema.node('divider', { look })));
  }

  protected insertText(text: string): void {
    this.run(({ tr }, dispatch) => {
      dispatch?.(tr.insertText(text).scrollIntoView());
      return true;
    });
  }

  protected addSticker(emoji: string): void {
    this.run(addSticker(emoji));
  }

  protected choosePictures(event: Event): void {
    const field = event.target as HTMLInputElement;
    this.pictures.emit([...(field.files ?? [])]);
    // Otherwise, nothing would happen when the same picture is chosen again.
    field.value = '';
  }

  protected addPlayer(address: string): void {
    this.editor()?.addPlayer(address);
  }

  protected clear(): void {
    this.run(clearFormats);
  }

  protected undo(): void {
    this.run(undo);
  }

  protected redo(): void {
    this.run(redo);
  }

  private run(command: Command): void {
    this.editor()?.run(command);
  }

  /** A click on a button must not take the selection away from the text. */
  protected keepSelection(event: Event): void {
    if (!(event.target instanceof HTMLInputElement)) event.preventDefault();
  }

  /** The tab key stops at the toolbar only once, at the button that was used last. */
  protected remember({ target }: Event): void {
    const tools = this.tools();
    if (!tools.includes(target as HTMLElement)) return;
    for (const tool of tools) tool.tabIndex = tool === target ? 0 : -1;
  }

  protected walk(event: Event, step: number): void {
    const tools = this.tools();
    const current = tools.indexOf(event.target as HTMLElement);
    if (current === -1) return;
    event.preventDefault();
    tools.at((current + step) % tools.length)?.focus();
  }

  private tools(): HTMLElement[] {
    return [...this.host.nativeElement.querySelectorAll<HTMLElement>('.tool:enabled')];
  }
}

function shortcut(key: string, shift = false): string {
  return isMac ? `${shift ? '⇧' : ''}⌘${key}` : `Ctrl+${shift ? 'Shift+' : ''}${key}`;
}
