import { type Corner, type Drag, type Extent, gapAt, middleOf, scrollAtEdge } from '../ui/dragging';
import { type Column, COLUMNS, type Place } from './arrangement';

/** A column with its boxes. All numbers are relative to the desk. */
export interface Area extends Extent {
  readonly column: Column;
  readonly left: number;
  readonly right: number;
  readonly boxes: readonly Extent[];
}

/** Shows where a box would go. */
export interface DropLine extends Corner {
  readonly width: number;
}

/** Where a box would go if it was dropped at a certain point. */
export function placeAt(x: number, y: number, [side, main]: readonly [Area, Area]): Place {
  const isStacked = side.right > main.left && main.right > side.left;
  const isSide = isStacked
    ? y < (side.bottom + main.top) / 2
    : // Next to each other, both go on for ever, although one of them has fewer boxes.
      x < (side.right + main.left) / 2;
  const { column, boxes } = isSide ? side : main;
  return { column, gap: gapAt(y, boxes) };
}

export function lineAt({ column, gap }: Place, areas: readonly [Area, Area]): DropLine {
  const { left, right, top, bottom, boxes } = areas[COLUMNS.indexOf(column)] ?? areas[0];
  return {
    left,
    top: boxes.length > 0 ? middleOf(gap, boxes) : (top + bottom) / 2,
    width: right - left,
  };
}

/** Carries a copy of a box along with the pointer, and finds out where it would go. */
export class BoxDrag implements Drag {
  /** Nothing changes its place before the end, so once is enough. */
  private readonly areas: readonly [Area, Area];
  private readonly ghost: HTMLElement;
  /** From the pointer to the corner of the box */
  private readonly offset: { readonly x: number; readonly y: number };
  private pointer: { readonly x: number; readonly y: number };
  private frame = 0;

  place: Place | null = null;

  constructor(
    private readonly desk: HTMLElement,
    box: HTMLElement,
    start: PointerEvent,
    private readonly onMove: (line: DropLine) => void,
  ) {
    const [side, main] = COLUMNS.map((column) => this.measure(column));
    if (!side || !main) throw new Error('There have to be two columns.');
    this.areas = [side, main];

    const { left, top, width } = box.getBoundingClientRect();
    this.pointer = { x: start.clientX, y: start.clientY };
    this.offset = { x: left - start.clientX, y: top - start.clientY };
    this.ghost = this.copy(box);
    this.ghost.style.width = `${width}px`;
    desk.append(this.ghost);
    this.follow();
  }

  /** Where the box is in the window right now. */
  get corner(): Corner {
    return { left: this.pointer.x + this.offset.x, top: this.pointer.y + this.offset.y };
  }

  move(x: number, y: number): void {
    this.pointer = { x, y };
  }

  end(): void {
    cancelAnimationFrame(this.frame);
    this.ghost.remove();
  }

  /** Once per frame, whether the pointer moves or the page scrolls below it. */
  private readonly follow = (): void => {
    scrollAtEdge(this.pointer.y);
    const { left, top } = this.corner;
    this.ghost.style.transform = `translate(${left}px, ${top}px) rotate(-1.5deg)`;

    const origin = this.desk.getBoundingClientRect();
    this.place = placeAt(this.pointer.x - origin.left, this.pointer.y - origin.top, this.areas);
    this.onMove(lineAt(this.place, this.areas));
    this.frame = requestAnimationFrame(this.follow);
  };

  private measure(column: Column): Area {
    const origin = this.desk.getBoundingClientRect();
    const within = (element: Element) => {
      const { left, right, top, bottom } = element.getBoundingClientRect();
      return {
        left: left - origin.left,
        right: right - origin.left,
        top: top - origin.top,
        bottom: bottom - origin.top,
      };
    };
    const area = this.desk.querySelector(`[data-column="${column}"]`);
    if (!area) throw new Error(`There is no column called ${column}.`);
    return { column, ...within(area), boxes: [...area.querySelectorAll('[data-box]')].map(within) };
  }

  private copy(box: HTMLElement): HTMLElement {
    const copy = box.cloneNode(true) as HTMLElement;
    copy.classList.add('ghost');
    copy.inert = true;
    delete copy.dataset['box'];
    // Nothing can be there twice.
    for (const element of copy.querySelectorAll('[id]')) element.removeAttribute('id');
    return copy;
  }
}
