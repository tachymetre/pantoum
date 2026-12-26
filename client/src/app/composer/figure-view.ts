import type { Node as EditorNode } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';
import { type Figure, MAX_TILT, MIN_WIDTH, type Placed } from '../document/document';

const SELECTED = 'ProseMirror-selectednode';

const between = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

/** How wide a figure gets, in percent of the text, when its corner is pulled to a place. */
export function widthAt(
  x: number,
  align: Placed['align'],
  figure: DOMRect,
  text: DOMRect,
  min: number,
): number {
  const middle = (figure.left + figure.right) / 2;
  const width =
    align === 'left'
      ? x - figure.left
      : align === 'right'
        ? figure.right - x
        : Math.abs(x - middle) * 2;
  return Math.round(between(min, (100 * width) / text.width, 100));
}

/** How far a figure leans over when its upper edge is pulled to a place. It likes to be straight. */
export function tiltAt(x: number, y: number, figure: DOMRect): number {
  const [dx, dy] = [x - (figure.left + figure.right) / 2, y - (figure.top + figure.bottom) / 2];
  const tilt = Math.round((Math.atan2(dx, -dy) * 180) / Math.PI);
  return Math.abs(tilt) < 2 ? 0 : between(-MAX_TILT, tilt, MAX_TILT);
}

/** A picture or a player in the editor: it looks as it does for readers, but has grips to pull it into shape. */
export class FigureView implements NodeView {
  private static readonly all = new WeakMap<Node, FigureView>();

  readonly dom: HTMLElement;
  /** What somebody is changing right now. It is not in the story yet. */
  private draft: Placed = {};

  /**
   * @param figure Without one, there is an empty place, for a picture that is missing.
   * @param dress Gives it its looks.
   */
  constructor(
    private node: EditorNode,
    private readonly view: EditorView,
    private readonly getPosition: () => number | undefined,
    figure: HTMLElement | null | undefined,
    private readonly dress: (figure: HTMLElement, attrs: Placed) => void,
  ) {
    this.dom = figure ?? view.dom.ownerDocument.createElement('figure');
    FigureView.all.set(this.dom, this);
    this.dress(this.dom, this.attrs);
    // Whoever writes wants to change it, and not to play it.
    for (const control of this.dom.querySelectorAll<HTMLElement>('a, button')) {
      control.tabIndex = -1;
    }
    this.dom.querySelector('.frame')?.append(
      this.grip('resize', (event) => {
        const text = this.view.dom.getBoundingClientRect();
        const width = widthAt(
          event.clientX,
          this.attrs.align,
          this.dom.getBoundingClientRect(),
          text,
          MIN_WIDTH[this.node.type.name as Figure['type']],
        );
        return { width: width === 100 ? null : width };
      }),
      this.grip('turn', (event) => ({
        tilt: tiltAt(event.clientX, event.clientY, this.dom.getBoundingClientRect()) || null,
      })),
    );
  }

  static of(element: Node): FigureView | undefined {
    return FigureView.all.get(element);
  }

  /** Whether somebody is writing on it. */
  get isBeingNamed(): boolean {
    return 'title' in this.draft || 'artist' in this.draft;
  }

  private get attrs(): Placed {
    return this.node.attrs;
  }

  update(node: EditorNode): boolean {
    if (node.type !== this.node.type || node.attrs['id'] !== this.node.attrs['id']) return false;
    this.node = node;
    this.preview({});
    return true;
  }

  /** Shows a change before it is final. */
  preview(change: Placed): void {
    this.draft = change;
    const isSelected = this.dom.classList.contains(SELECTED);
    this.dress(this.dom, { ...this.attrs, ...change });
    this.dom.classList.toggle(SELECTED, isSelected);
  }

  stopEvent({ target }: Event): boolean {
    return target instanceof Element && target.closest('.grip') !== null;
  }

  ignoreMutation(): boolean {
    return true;
  }

  /** The panel can do the same without a pointer, so there is nothing to say about the grips. */
  private grip(name: string, change: (event: PointerEvent) => Placed): HTMLElement {
    const grip = this.dom.ownerDocument.createElement('span');
    grip.className = `grip ${name}`;
    grip.ariaHidden = 'true';
    grip.addEventListener('pointerdown', (down) => {
      down.preventDefault();
      grip.setPointerCapture(down.pointerId);
      const listening = new AbortController();
      const { signal } = listening;
      let latest: Placed | undefined;
      const move = (event: PointerEvent) => {
        latest = change(event);
        this.preview(latest);
      };
      const end = () => {
        listening.abort();
        const position = this.getPosition();
        if (!latest || position === undefined) return;
        const { tr } = this.view.state;
        for (const [name, value] of Object.entries(latest)) {
          tr.setNodeAttribute(position, name, value);
        }
        this.view.dispatch(tr);
        // So that the keys to undo this work.
        this.view.focus();
      };
      grip.addEventListener('pointermove', move, { signal });
      grip.addEventListener('pointerup', end, { signal });
      grip.addEventListener('pointercancel', end, { signal });
    });
    return grip;
  }
}
