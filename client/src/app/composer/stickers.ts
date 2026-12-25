import type { Node as EditorNode } from 'prosemirror-model';
import { type Command, Plugin } from 'prosemirror-state';
import { MAX_STICKERS, type Sticker } from '../document/document';
import { positionOf, selectedBlocks } from './blocks';

/** Where a sticker is: the number of its block, and its number on that block. */
export interface StickerId {
  readonly block: number;
  readonly index: number;
}

/** Stickers can stick out of their block, in percent. A line of text is not high, so there is more room above and below. */
const ACROSS = { min: -20, max: 120 };
const DOWN = { min: -200, max: 300 };

const SIZE = { min: 24, max: 160 };

const between = (min: number, value: number, max: number) => Math.min(max, Math.max(min, value));

const on = (block: EditorNode) => (block.attrs['stickers'] as readonly Sticker[] | null) ?? [];

const canHaveStickers = (block: EditorNode) => 'stickers' in block.attrs;

export function stickersIn(doc: EditorNode): (StickerId & { readonly sticker: Sticker })[] {
  return doc.children.flatMap((node, block) =>
    on(node).map((sticker, index) => ({ block, index, sticker })),
  );
}

/** Keeps all numbers within what the server allows. */
export function neat({ emoji, x, y, size, tilt }: Sticker): Sticker {
  const within = ({ min, max }: typeof SIZE, value: number) => Math.round(between(min, value, max));
  // -190° is the same as 170°.
  const turned = Math.round(((((tilt + 180) % 360) + 360) % 360) - 180);
  return {
    emoji,
    x: within(ACROSS, x),
    y: within(DOWN, y),
    size: within(SIZE, size),
    tilt: turned,
  };
}

export interface Box {
  readonly left: number;
  readonly top: number;
  readonly width: number;
  readonly height: number;
}

/** The number of the box that is closest to a point. If they lie on top of each other, the smallest one wins. */
export function closestBox(boxes: readonly Box[], x: number, y: number): number {
  const ranked = boxes.map(({ left, top, width, height }, i) => ({
    i,
    distance: Math.hypot(
      Math.max(left - x, 0, x - left - width),
      Math.max(top - y, 0, y - top - height),
    ),
    area: width * height,
  }));
  ranked.sort((a, b) => a.distance - b.distance || a.area - b.area);
  return ranked[0]?.i ?? 0;
}

/** Finds the closest block that can have another sticker. */
export function blockFor(doc: EditorNode, wanted: number): number | null {
  const isPossible = (block: number) => {
    const node = doc.maybeChild(block);
    return node !== null && canHaveStickers(node) && on(node).length < MAX_STICKERS;
  };
  for (let distance = 0; distance < doc.childCount; distance++) {
    if (isPossible(wanted - distance)) return wanted - distance;
    if (isPossible(wanted + distance)) return wanted + distance;
  }
  return null;
}

/** Puts a sticker on the block with the cursor. */
export function addSticker(emoji: string): Command {
  return ({ doc, selection, tr }, dispatch) => {
    const block = blockFor(doc, selectedBlocks({ selection }).start);
    if (block === null) return false;
    const others = on(doc.child(block));
    // Next to each other, and as if somebody had put them there by hand.
    const n = others.length;
    const sticker = neat({
      emoji,
      x: 90 - (n % 5) * 14,
      y: 50,
      size: 72,
      tilt: [-10, 8, -4, 12][n % 4] ?? 0,
    });
    dispatch?.(tr.setNodeAttribute(positionOf(doc, block), 'stickers', [...others, sticker]));
    return true;
  };
}

/** Changes a sticker, and takes it to another block if there is a new one. */
export function changeSticker(
  { block, index }: StickerId,
  change: Partial<Sticker>,
  target = block,
): Command {
  return ({ doc, tr }, dispatch) => {
    const stickers = on(doc.child(block));
    const old = stickers[index];
    if (!old) return false;
    const sticker = neat({ ...old, ...change });
    const others = stickers.filter((_, i) => i !== index);
    if (target === block) {
      const changed = stickers.map((other, i) => (i === index ? sticker : other));
      tr.setNodeAttribute(positionOf(doc, block), 'stickers', changed);
    } else {
      tr.setNodeAttribute(positionOf(doc, block), 'stickers', others.length > 0 ? others : null);
      const there = [...on(doc.child(target)), sticker];
      tr.setNodeAttribute(positionOf(doc, target), 'stickers', there);
    }
    dispatch?.(tr);
    return true;
  };
}

export function removeSticker({ block, index }: StickerId): Command {
  return ({ doc, tr }, dispatch) => {
    const others = on(doc.child(block)).filter((_, i) => i !== index);
    dispatch?.(
      tr.setNodeAttribute(positionOf(doc, block), 'stickers', others.length > 0 ? others : null),
    );
    return true;
  };
}

/** When a paragraph becomes a part of a list, its stickers belong to the list. */
export const keepStickersOutside = new Plugin({
  appendTransaction(transactions, _old, { doc, tr }) {
    if (!transactions.some(({ docChanged }) => docChanged)) return null;
    doc.forEach((block, position) => {
      if (block.isTextblock) return;
      const inside: Sticker[] = [];
      block.descendants((node, offset) => {
        if (on(node).length === 0) return;
        inside.push(...on(node));
        tr.setNodeAttribute(position + 1 + offset, 'stickers', null);
      });
      if (inside.length === 0) return;
      const all = [...on(block), ...inside].slice(0, MAX_STICKERS);
      tr.setNodeAttribute(position, 'stickers', all);
    });
    return tr.docChanged ? tr : null;
  },
});
