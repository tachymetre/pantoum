import type { Node as EditorNode } from 'prosemirror-model';
import type { EditorView, NodeView } from 'prosemirror-view';
import type { Picture } from '../api/types';
import { MAX_TILT, MIN_WIDTH, type PictureAttrs } from '../document/document';
import { dressFigure, makeFigure } from '../document/figure';

const SELECTED = 'ProseMirror-selectednode';

const between = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

/** How wide a picture gets, in percent of the text, when its corner is pulled to a place. */
export function widthAt(x: number, align: PictureAttrs['align'], picture: DOMRect, text: DOMRect) {
  const middle = (picture.left + picture.right) / 2;
  const width =
    align === 'left'
      ? x - picture.left
      : align === 'right'
        ? picture.right - x
        : Math.abs(x - middle) * 2;
  return Math.round(between(MIN_WIDTH, (100 * width) / text.width, 100));
}

/** How far a picture leans over when its upper edge is pulled to a place. It likes to be straight. */
export function tiltAt(x: number, y: number, picture: DOMRect) {
  const [dx, dy] = [x - (picture.left + picture.right) / 2, y - (picture.top + picture.bottom) / 2];
  const tilt = Math.round((Math.atan2(dx, -dy) * 180) / Math.PI);
  return Math.abs(tilt) < 2 ? 0 : between(-MAX_TILT, tilt, MAX_TILT);
}

/** A picture in the editor: it looks as it does for readers, but has grips to pull it into shape. */
export class PictureView implements NodeView {
  private static readonly all = new WeakMap<Node, PictureView>();

  readonly dom: HTMLElement;

  constructor(
    private node: EditorNode,
    private readonly view: EditorView,
    private readonly getPosition: () => number | undefined,
    picture: Picture | undefined,
  ) {
    const dom = view.dom.ownerDocument;
    this.dom = picture ? makeFigure(dom, picture, true) : dom.createElement('figure');
    PictureView.all.set(this.dom, this);
    dressFigure(this.dom, this.attrs);
    this.dom.querySelector('.frame')?.append(
      this.grip('resize', (event) => {
        const text = this.view.dom.getBoundingClientRect();
        const width = widthAt(
          event.clientX,
          this.attrs.align,
          this.dom.getBoundingClientRect(),
          text,
        );
        return { width: width === 100 ? null : width };
      }),
      this.grip('turn', (event) => ({
        tilt: tiltAt(event.clientX, event.clientY, this.dom.getBoundingClientRect()) || null,
      })),
    );
  }

  static of(element: Node): PictureView | undefined {
    return PictureView.all.get(element);
  }

  private get attrs(): PictureAttrs {
    return this.node.attrs as PictureAttrs;
  }

  update(node: EditorNode): boolean {
    if (node.type !== this.node.type || node.attrs['id'] !== this.node.attrs['id']) return false;
    this.node = node;
    this.preview({});
    return true;
  }

  /** Shows a change before it is final. */
  preview(change: Partial<PictureAttrs>): void {
    const isSelected = this.dom.classList.contains(SELECTED);
    dressFigure(this.dom, { ...this.attrs, ...change });
    this.dom.classList.toggle(SELECTED, isSelected);
  }

  stopEvent({ target }: Event): boolean {
    return target instanceof Element && target.closest('.grip') !== null;
  }

  ignoreMutation(): boolean {
    return true;
  }

  /** The panel can do the same without a pointer, so there is nothing to say about the grips. */
  private grip(name: string, change: (event: PointerEvent) => Partial<PictureAttrs>): HTMLElement {
    const grip = this.dom.ownerDocument.createElement('span');
    grip.className = `grip ${name}`;
    grip.ariaHidden = 'true';
    grip.addEventListener('pointerdown', (down) => {
      down.preventDefault();
      grip.setPointerCapture(down.pointerId);
      const listening = new AbortController();
      const { signal } = listening;
      let latest: Partial<PictureAttrs> | undefined;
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
      // Another window has come to the front.
      grip.addEventListener('lostpointercapture', end, { signal });
    });
    return grip;
  }
}
