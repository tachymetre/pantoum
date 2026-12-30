import {
  afterRenderEffect,
  Component,
  computed,
  ElementRef,
  inject,
  input,
  signal,
} from '@angular/core';
import type { Sticker } from '../document/document';
import { Icon } from '../ui/icon';
import type { Editor } from './editor';
import { editorIcons } from './editor-icons';
import {
  blockFor,
  type Box,
  changeSticker,
  closestBox,
  removeSticker,
  type StickerId,
} from './stickers';

/** A sticker, and where its middle is on the layer, in pixels. */
interface Placed extends StickerId {
  readonly sticker: Sticker;
  readonly left: number;
  readonly top: number;
}

/** The arrow keys move a sticker this far, in pixels. */
const STEP = 8;

/**
 * Lies on top of the text while somebody is writing, so that stickers can be grabbed and moved. Readers do not need it:
 * for them, the stickers are inside of their blocks.
 */
@Component({
  selector: 'app-sticker-layer',
  imports: [Icon],
  template: `
    @for (placed of places(); track $index) {
      <button
        type="button"
        class="sticker"
        [class.is-selected]="placed === selected()"
        [attr.data-id]="placed.block + '/' + placed.index"
        [attr.aria-label]="placed.sticker.emoji + ' sticker'"
        aria-description="The arrow keys move it, plus and minus change its size, the comma and the period turn it, and the delete key removes it."
        [style.left.px]="placed.left"
        [style.top.px]="placed.top"
        [style.--size]="placed.sticker.size"
        [style.rotate.deg]="placed.sticker.tilt"
        (pointerdown)="grab($event, placed)"
        (focus)="chosen.set(placed)"
        (keydown)="press($event, placed)"
      >
        {{ placed.sticker.emoji }}
      </button>
    }
    @if (selected(); as placed) {
      <!-- The keys on the sticker itself do the same. -->
      <div
        class="grips"
        aria-hidden="true"
        [style.left.px]="placed.left"
        [style.top.px]="placed.top"
      >
        <span
          class="grip"
          title="Pull to turn it and to change its size"
          [style.translate]="gripAt(placed.sticker)"
          (pointerdown)="turn($event, placed)"
        ></span>
        <span
          class="cross"
          title="Remove"
          [style.translate]="crossAt(placed.sticker)"
          (pointerdown)="$event.preventDefault(); remove(placed)"
        >
          <app-icon [path]="icons.close" />
        </span>
      </div>
    }
  `,
  styleUrl: './sticker-layer.css',
  host: { '(document:pointerdown)': 'leave($event)' },
})
export class StickerLayer {
  private readonly host = inject<ElementRef<HTMLElement>>(ElementRef);

  readonly editor = input.required<Editor>();

  protected readonly icons = editorIcons;
  protected readonly chosen = signal<StickerId | null>(null);
  /** The sticker that gets the keyboard as soon as it is there. */
  private readonly awaited = signal<StickerId | null>(null);
  /** What a pointer is doing right now. It only counts when the pointer lets go. */
  private readonly change = signal<(StickerId & Partial<Placed>) | null>(null);
  private readonly resting = signal<readonly Placed[]>([]);
  private readonly size = signal(0);

  protected readonly places = computed(() => {
    const change = this.change();
    return this.resting().map((placed) =>
      change && isSame(change, placed) ? { ...placed, ...change } : placed,
    );
  });
  protected readonly selected = computed(() => {
    const chosen = this.chosen();
    return chosen && this.places().find((placed) => isSame(chosen, placed));
  });

  constructor() {
    afterRenderEffect((onCleanup) => {
      // Pictures and fonts that arrive later push the blocks around.
      const observer = new ResizeObserver(([entry]) => {
        this.size.set((entry?.contentRect.width ?? 0) + (entry?.contentRect.height ?? 0));
      });
      observer.observe(this.editor().root);
      onCleanup(() => {
        observer.disconnect();
      });
    });

    afterRenderEffect(() => {
      this.size();
      this.resting.set(this.measure());
    });

    afterRenderEffect(() => {
      const awaited = this.awaited();
      const place = this.places().findIndex((placed) => awaited && isSame(awaited, placed));
      if (place === -1) return;
      this.host.nativeElement.querySelectorAll<HTMLElement>('.sticker')[place]?.focus();
      this.awaited.set(null);
    });
  }

  protected gripAt({ size, tilt }: Sticker): string {
    return corner(size, tilt + 45);
  }

  protected crossAt({ size, tilt }: Sticker): string {
    return corner(size, tilt - 45);
  }

  protected grab(event: PointerEvent, placed: Placed): void {
    if (event.button !== 0) return;
    const { block, index, left, top } = placed;
    this.chosen.set(placed);
    this.track(
      event,
      ({ clientX, clientY }) => {
        this.change.set({
          block,
          index,
          left: left + clientX - event.clientX,
          top: top + clientY - event.clientY,
        });
      },
      () => {
        const change = this.change();
        if (change?.left !== undefined && change.top !== undefined) {
          this.put(placed, change.left, change.top);
        }
      },
    );
  }

  /** One grip for two things: how far away it is sets the size, and in which direction it is sets the tilt. */
  protected turn(event: PointerEvent, placed: Placed): void {
    event.preventDefault();
    const origin = this.host.nativeElement.getBoundingClientRect();
    const { block, index, sticker, left, top } = placed;
    this.track(
      event,
      ({ clientX, clientY }) => {
        const [dx, dy] = [clientX - origin.left - left, clientY - origin.top - top];
        const size = Math.min(160, Math.max(24, Math.hypot(dx, dy) / DIAGONAL / scale()));
        const angle = (Math.atan2(dx, -dy) * 180) / Math.PI - 45;
        this.change.set({ block, index, sticker: { ...sticker, size, tilt: Math.round(angle) } });
      },
      () => {
        const change = this.change()?.sticker;
        if (change) this.editor().run(changeSticker(placed, change));
      },
    );
  }

  protected press(event: KeyboardEvent, id: StickerId): void {
    // The next key can be faster than the screen, so this does not rely on what is shown.
    const placed = this.measure().find((other) => isSame(id, other));
    if (!placed) return;
    const { left, top, sticker } = placed;
    const keys: Record<string, () => void> = {
      ArrowLeft: () => this.put(placed, left - STEP, top),
      ArrowRight: () => this.put(placed, left + STEP, top),
      ArrowUp: () => this.put(placed, left, top - STEP),
      ArrowDown: () => this.put(placed, left, top + STEP),
      '+': () => this.alter(placed, { size: sticker.size + STEP }),
      '-': () => this.alter(placed, { size: sticker.size - STEP }),
      ',': () => this.alter(placed, { tilt: sticker.tilt - 5 }),
      '.': () => this.alter(placed, { tilt: sticker.tilt + 5 }),
      Delete: () => this.remove(placed),
      Backspace: () => this.remove(placed),
    };
    const act = keys[event.key];
    if (!act) return;
    event.preventDefault();
    act();
  }

  protected remove(placed: StickerId): void {
    this.chosen.set(null);
    this.editor().run(removeSticker(placed));
  }

  protected leave({ target }: Event): void {
    if (this.chosen() && !this.host.nativeElement.contains(target as Node)) this.chosen.set(null);
  }

  /** Finds out where all stickers are. */
  private measure(): Placed[] {
    const editor = this.editor();
    return editor.stickers().map(({ block, index, sticker }) => {
      const box = boxOf(editor.elementOf(block));
      return {
        block,
        index,
        sticker,
        left: box.left + (box.width * sticker.x) / 100,
        top: box.top + (box.height * sticker.y) / 100,
      };
    });
  }

  /** Sticks it onto the closest block. */
  private put(placed: Placed, left: number, top: number): void {
    const editor = this.editor();
    const boxes = editor.elements().map(boxOf);
    const wanted = closestBox(boxes, left, top);
    const block = wanted === placed.block ? wanted : blockFor(editor.content, wanted);
    const box = block === null ? undefined : boxes[block];
    if (block === null || !box) return;
    const place = {
      x: (100 * (left - box.left)) / box.width,
      y: (100 * (top - box.top)) / box.height,
    };
    editor.apply(changeSticker(placed, place, block));
    const isNew = block !== placed.block;
    const last = editor.stickers().filter((other) => other.block === block).length - 1;
    this.keep({ block, index: isNew ? last : placed.index });
  }

  private alter(placed: Placed, change: Partial<Sticker>): void {
    this.editor().apply(changeSticker(placed, change));
    this.keep(placed);
  }

  /** The keyboard stays with the sticker, wherever it goes. */
  private keep({ block, index }: StickerId): void {
    this.chosen.set({ block, index });
    this.awaited.set({ block, index });
  }

  private track(down: PointerEvent, move: (event: PointerEvent) => void, end: () => void): void {
    const element = down.currentTarget as HTMLElement;
    const listening = new AbortController();
    const { signal } = listening;
    const stop = (isDone: boolean) => () => {
      listening.abort();
      if (isDone) end();
      this.change.set(null);
    };
    element.setPointerCapture(down.pointerId);
    element.addEventListener('pointermove', move, { signal });
    element.addEventListener('pointerup', stop(true), { signal });
    element.addEventListener('pointercancel', stop(false), { signal });
    // Another window has come to the front.
    element.addEventListener('lostpointercapture', stop(false), { signal });
  }
}

/** From the middle of a sticker to the grips at its corners, compared to its size. */
const DIAGONAL = 0.8;

/** Stickers are smaller on small screens, as in `story.css`. */
const scale = () => Math.min(1, innerWidth * 0.002);

const isSame = (a: StickerId, b: StickerId) => a.block === b.block && a.index === b.index;

function corner(size: number, angle: number): string {
  const radians = (angle * Math.PI) / 180;
  const distance = size * DIAGONAL * scale();
  return `${distance * Math.sin(radians)}px ${-distance * Math.cos(radians)}px`;
}

function boxOf(element: HTMLElement | null): Box {
  return {
    left: element?.offsetLeft ?? 0,
    top: element?.offsetTop ?? 0,
    width: element?.offsetWidth ?? 0,
    height: element?.offsetHeight ?? 0,
  };
}
