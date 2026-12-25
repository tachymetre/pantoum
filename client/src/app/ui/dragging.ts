/** Until the pointer has moved this far, it may still become a click, in pixels. */
const CLICK = 5;

/** Closer than this to the edge of the window, dragging scrolls the page, in pixels. */
const EDGE = 90;

/** The upper and lower edge of something. */
export interface Extent {
  readonly top: number;
  readonly bottom: number;
}

/** The gap between things in a column that is closest to a height. Gap 0 is above the first one. */
export function gapAt(y: number, things: readonly Extent[]): number {
  return things.filter(({ top, bottom }) => (top + bottom) / 2 < y).length;
}

/** Where to draw the line that shows a gap. */
export function middleOf(gap: number, things: readonly Extent[]): number {
  const above = things[gap - 1]?.bottom;
  const below = things[gap]?.top;
  if (above === undefined) return (below ?? 0) - 6;
  return below === undefined ? above + 6 : (above + below) / 2;
}

/** Scrolls the page a little if the pointer is close to an edge of the window. */
export function scrollAtEdge(y: number): void {
  const beyondTop = y - EDGE;
  const beyondBottom = y - (innerHeight - EDGE);
  if (beyondTop < 0) scrollBy(0, beyondTop / 6);
  else if (beyondBottom > 0) scrollBy(0, beyondBottom / 6);
}

/** Something that is on its way with the pointer. */
export interface Drag {
  /** Where the pointer is in the window. */
  move(x: number, y: number): void;
  /** The visitor can also change their mind. */
  end(isDropped: boolean): void;
}

/** Follows a pointer that has just grabbed a handle. As long as it hardly moves, this is still a click. */
export function followPointer(event: PointerEvent, begin: () => Drag): void {
  if (event.button !== 0) return;
  const handle = event.currentTarget as HTMLElement;
  const start = { x: event.clientX, y: event.clientY };
  const listening = new AbortController();
  const { signal } = listening;
  let drag: Drag | undefined;

  const end = (isDropped: boolean) => {
    listening.abort();
    if (!drag) return;
    drag.end(isDropped);
    // Otherwise, the click that comes right after this would open the menu.
    const clicks = new AbortController();
    const ignore = (click: Event) => {
      click.preventDefault();
    };
    handle.addEventListener('click', ignore, { signal: clicks.signal });
    setTimeout(() => {
      clicks.abort();
      handle.blur();
    });
  };

  handle.setPointerCapture(event.pointerId);
  handle.addEventListener(
    'pointermove',
    ({ clientX: x, clientY: y }) => {
      if (!drag && Math.hypot(x - start.x, y - start.y) > CLICK) drag = begin();
      drag?.move(x, y);
    },
    { signal },
  );
  handle.addEventListener('pointerup', () => end(true), { signal });
  handle.addEventListener('pointercancel', () => end(false), { signal });
  handle.ownerDocument.addEventListener(
    'keydown',
    ({ key }) => {
      if (key === 'Escape') end(false);
    },
    { signal },
  );
}
