import type { Editor } from './editor';

/** Closer than this to the edge of the window, dragging scrolls the page, in pixels. */
const EDGE = 90;

/** The upper and lower edge of a block. */
export interface Extent {
  readonly top: number;
  readonly bottom: number;
}

/** The gap between blocks that is closest to a height. Gap 0 is above the first block. */
export function gapAt(y: number, blocks: readonly Extent[]): number {
  return blocks.filter(({ top, bottom }) => (top + bottom) / 2 < y).length;
}

/** Where to draw the line that shows a gap. */
export function middleOf(gap: number, blocks: readonly Extent[]): number {
  const above = blocks[gap - 1]?.bottom;
  const below = blocks[gap]?.top;
  if (above === undefined) return (below ?? 0) - 6;
  return below === undefined ? above + 6 : (above + below) / 2;
}

/** Carries a copy of a block along with the pointer, and finds out where it would go. */
export class BlockDrag {
  /** Nothing changes its place before the end, so once is enough. All heights are relative to the area. */
  private readonly extents: readonly Extent[];
  private readonly ghost: HTMLElement;
  private frame = 0;
  private pointer: number;

  gap: number;

  constructor(
    private readonly editor: Editor,
    private readonly area: HTMLElement,
    private readonly block: number,
    private readonly start: number,
    private readonly onMove: (line: number) => void,
  ) {
    const { top: origin } = area.getBoundingClientRect();
    this.extents = editor.elements().map((element) => {
      const { top, bottom } = element.getBoundingClientRect();
      return { top: top - origin, bottom: bottom - origin };
    });
    this.start = start - origin;
    this.pointer = start;
    this.gap = block;

    this.ghost = area.ownerDocument.createElement('div');
    this.ghost.className = 'ghost story';
    this.ghost.ariaHidden = 'true';
    this.ghost.append(editor.elementOf(block)?.cloneNode(true) ?? '');
    this.ghost.style.top = `${this.extents[block]?.top ?? 0}px`;
    area.append(this.ghost);
    editor.lift(block);
    this.follow();
  }

  /** @param pointer The height of the pointer in the window. */
  move(pointer: number): void {
    this.pointer = pointer;
  }

  /** Puts the block where the pointer is, unless the visitor has changed their mind. */
  end(isDropped: boolean): void {
    cancelAnimationFrame(this.frame);
    this.ghost.remove();
    this.editor.lift(null);
    if (isDropped) this.editor.move({ start: this.block, end: this.block + 1 }, this.gap);
  }

  /** Once per frame, whether the pointer moves or the page scrolls below it. */
  private readonly follow = (): void => {
    const { innerHeight } = window;
    const beyondTop = this.pointer - EDGE;
    const beyondBottom = this.pointer - (innerHeight - EDGE);
    if (beyondTop < 0) scrollBy(0, beyondTop / 6);
    else if (beyondBottom > 0) scrollBy(0, beyondBottom / 6);

    const y = this.pointer - this.area.getBoundingClientRect().top;
    this.gap = gapAt(y, this.extents);
    this.ghost.style.transform = `translateY(${y - this.start}px) rotate(-1deg) scale(1.02)`;
    this.onMove(middleOf(this.gap, this.extents));
    this.frame = requestAnimationFrame(this.follow);
  };
}

/** Lets blocks glide to their new places instead of jumping there. */
export function glide(editor: Editor, change: () => void): void {
  const heightOf = (element: HTMLElement) => element.getBoundingClientRect().top;
  const before = new Map(
    editor.elements().map((element, i) => [editor.keyOf(i), heightOf(element)]),
  );
  change();
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  for (const [i, element] of editor.elements().entries()) {
    const from = before.get(editor.keyOf(i));
    const distance = from === undefined ? 0 : from - heightOf(element);
    if (Math.abs(distance) < 1) continue;
    element.animate([{ transform: `translateY(${distance}px)` }, { transform: 'none' }], {
      duration: 220,
      easing: 'cubic-bezier(0.2, 0.8, 0.3, 1)',
    });
  }
}
