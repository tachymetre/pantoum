import {
  afterRenderEffect,
  Component,
  computed,
  effect,
  type ElementRef,
  inject,
  input,
  output,
  signal,
  untracked,
  viewChild,
  ViewEncapsulation,
} from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { messageOf } from '../api/errors';
import { PicturesApi } from '../api/pictures-api';
import type { Picture } from '../api/types';
import type { StoryDocument } from '../document/document';
import { RecordingNames } from '../document/recording-names';
import { hasNotes, isHandwritten } from '../document/story';
import { Fonts } from '../look/fonts';
import { followPointer } from '../ui/dragging';
import { Icon } from '../ui/icon';
import { Notice } from '../ui/notice';
import { BlockDrag, glideAfter } from './block-drag';
import { duplicateBlock, removeBlock } from './blocks';
import { Editor, picturesIn } from './editor';
import { editorIcons } from './editor-icons';
import { PictureError, shrink } from './shrink';
import { StickerLayer } from './sticker-layer';

/** Where a story is written: the text, and a handle next to it to move its blocks. */
@Component({
  selector: 'app-composer',
  imports: [Icon, StickerLayer],
  templateUrl: './composer.html',
  styleUrls: ['../document/story.css', '../document/player.css', './composer.css'],
  encapsulation: ViewEncapsulation.None,
  host: { class: 'composer' },
})
export class Composer {
  private readonly api = inject(PicturesApi);
  private readonly names = inject(RecordingNames);
  private readonly notice = inject(Notice);
  private readonly area = viewChild.required<ElementRef<HTMLElement>>('area');
  private readonly story = viewChild.required<ElementRef<HTMLElement>>('story');
  private readonly handle = viewChild<ElementRef<HTMLElement>>('handle');
  private readonly menu = viewChild<ElementRef<HTMLElement>>('menu');

  /** What to start with. Another one means to start over. */
  readonly document = input.required<StoryDocument | undefined>();
  /** The pictures that are in the story already. */
  readonly pictures = input<readonly Picture[]>([]);
  readonly changed = output();

  /** Only there in the browser, a moment after the page. */
  readonly editor = signal<Editor | undefined>(undefined);

  protected readonly icons = editorIcons;
  protected readonly line = signal<number | null>(null);
  protected readonly announcement = signal('');

  private readonly pointedAt = signal<number | null>(null);
  protected readonly blocks = computed(() => this.editor()?.blocks());
  /** The block that the handle belongs to: the one below the pointer, or else the one with the cursor. */
  protected readonly block = computed(() => {
    const { count, selected } = this.blocks() ?? { count: 0, selected: { start: 0 } };
    return Math.min(this.pointedAt() ?? selected.start, count - 1);
  });

  constructor() {
    const fonts = inject(Fonts);
    afterRenderEffect((onCleanup) => {
      const document = this.document();
      if (!document) return;
      if (hasNotes(document)) fonts.load('hand');
      const editor = new Editor(this.story().nativeElement, document, {
        label: 'Story',
        placeholder: 'Once upon a time…',
        pictures: untracked(this.pictures),
        onChange: () => {
          this.changed.emit();
        },
        onPictures: (files) => {
          this.addPictures(files);
        },
        onPlayer: (source) => {
          void this.name(source);
        },
      });
      this.editor.set(editor);
      onCleanup(() => {
        this.editor.set(undefined);
        editor.destroy();
      });
    });

    effect(() => {
      const figure = this.editor()?.figure();
      // Next, somebody may write something below their polaroid.
      const isPolaroid = figure?.type === 'picture' && figure.attrs.frame === 'polaroid';
      if (isPolaroid || (figure && isHandwritten(figure))) fonts.load('hand');
    });

    afterRenderEffect({
      earlyRead: () => {
        this.blocks();
        return this.editor()?.elementOf(this.block())?.offsetTop ?? 0;
      },
      write: (top) => {
        const handle = this.handle()?.nativeElement;
        if (handle) handle.style.transform = `translateY(${top()}px)`;
      },
    });
  }

  addPictures(files: readonly File[], gap?: number): void {
    const send = async (file: Blob) => firstValueFrom(this.api.upload(await shrink(file)));
    // The last one goes first, because each of them pushes the others down.
    for (const file of [...files].reverse()) {
      this.editor()
        ?.upload(file, send, gap)
        .catch((error: unknown) => {
          this.notice.show(error instanceof PictureError ? error.message : messageOf(error));
        });
    }
  }

  /** Pictures can be dropped anywhere. Otherwise, the browser would leave the page and open them. */
  drop(event: DragEvent): void {
    if (!event.dataTransfer?.types.includes('Files')) return;
    event.preventDefault();
    if (event.type !== 'drop') return;
    this.addPictures(picturesIn(event.dataTransfer), this.editor()?.gapAt(event.clientY));
  }

  protected follow({ clientY, pointerType }: PointerEvent): void {
    if (pointerType !== 'mouse' || this.line() !== null || this.isMenuOpen()) return;
    const elements = this.editor()?.elements() ?? [];
    const below = elements.findIndex((element) => element.getBoundingClientRect().bottom > clientY);
    this.pointedAt.set(below === -1 ? null : below);
  }

  protected leave(): void {
    if (this.line() === null && !this.isMenuOpen()) this.pointedAt.set(null);
  }

  /** The handle opens a menu when it is clicked, and moves the block when it is dragged. */
  protected grab(event: PointerEvent): void {
    const editor = this.editor();
    if (!editor) return;
    const block = this.block();

    followPointer(event, () => {
      const drag = new BlockDrag(
        editor,
        this.area().nativeElement,
        block,
        event.clientY,
        (line) => {
          this.line.set(line);
        },
      );
      return {
        move: (x, y) => {
          drag.move(x, y);
        },
        end: (isDropped) => {
          const { gap } = drag;
          glideAfter(editor, () => {
            drag.end(isDropped);
          });
          this.line.set(null);
          this.pointedAt.set(null);
          if (isDropped) this.announce(gap > block ? gap - 1 : gap);
        },
      };
    });
  }

  protected moveBy(step: -1 | 1, event?: Event): void {
    const editor = this.editor();
    const block = this.block();
    const target = block + step;
    event?.preventDefault();
    if (!editor || target < 0 || target >= (this.blocks()?.count ?? 0)) return;
    glideAfter(editor, () => {
      editor.move({ start: block, end: block + 1 }, step === 1 ? block + 2 : block - 1);
    });
    this.pointedAt.set(target);
    this.announce(target);
  }

  protected duplicate(): void {
    this.editor()?.run(duplicateBlock(this.block()));
  }

  protected remove(): void {
    this.editor()?.run(removeBlock(this.block()));
    this.pointedAt.set(null);
  }

  protected isMenuOpen(): boolean {
    return this.menu()?.nativeElement.matches(':popover-open') ?? false;
  }

  /** Clicking into the empty space below the text goes on at its end. */
  protected focusEnd(event: Event): void {
    if (event.target === event.currentTarget) this.editor()?.focus();
  }

  /** Writes on a player what it plays, as soon as somebody knows. */
  private async name(source: string): Promise<void> {
    const name = await this.names.find(source);
    if (!name || !this.editor()?.name(source, name)) return;
    this.announcement.set(`This is ${name.title}${name.artist ? ` by ${name.artist}` : ''}.`);
  }

  private announce(block: number): void {
    const { count } = this.blocks() ?? { count: 0 };
    this.announcement.set(`This is now block ${block + 1} of ${count}.`);
  }
}
