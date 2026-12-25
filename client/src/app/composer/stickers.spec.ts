import * as fc from 'fast-check';
import { splitBlockAs } from 'prosemirror-commands';
import { type Command, EditorState, TextSelection } from 'prosemirror-state';
import type { Block, Sticker } from '../document/document';
import { moveBlocks, positionOf } from './blocks';
import { setBlock, toggleList } from './formats';
import { toDocument, toEditor } from './schema';
import {
  addSticker,
  blockFor,
  changeSticker,
  closestBox,
  keepStickersOutside,
  neat,
  removeSticker,
  stickersIn,
} from './stickers';

const unicorn: Sticker = { emoji: '🦄', x: 50, y: 50, size: 64, tilt: 0 };

function stateOf(...blocks: Block[]): EditorState {
  return EditorState.create({
    doc: toEditor({ type: 'doc', content: blocks }),
    plugins: [keepStickersOutside],
  });
}

const paragraph = (text: string, ...stickers: Sticker[]): Block => ({
  type: 'paragraph',
  ...(stickers.length > 0 && { attrs: { stickers } }),
  content: [{ type: 'text', text }],
});

function run(state: EditorState, ...commands: Command[]): EditorState {
  return commands.reduce((state, command) => {
    let next = state;
    command(state, (tr) => (next = state.apply(tr)));
    return next;
  }, state);
}

/** The emoji of every block. */
const emojiOf = ({ doc }: EditorState) =>
  doc.children.map((_, block) =>
    stickersIn(doc)
      .filter((sticker) => sticker.block === block)
      .map(({ sticker }) => sticker.emoji)
      .join(''),
  );

describe('stickers', () => {
  it('are put next to each other', () => {
    const state = run(stateOf(paragraph('one')), addSticker('🦄'), addSticker('🌈'));
    expect(emojiOf(state)).toEqual(['🦄🌈']);
    const [first, second] = stickersIn(state.doc);
    expect(first?.sticker.x).not.toBe(second?.sticker.x);
  });

  it('look for the closest block with enough room', () => {
    const full = paragraph('full', ...Array.from({ length: 12 }, () => unicorn));
    const { doc } = stateOf({ type: 'divider' }, full, paragraph('one'), { type: 'divider' });
    expect(blockFor(doc, 0)).toBe(2);
    expect(blockFor(doc, 1)).toBe(2);
    expect(blockFor(doc, 3)).toBe(2);
    expect(blockFor(stateOf({ type: 'divider' }).doc, 0)).toBeNull();
  });

  it('go to another block, change, and disappear', () => {
    const star: Sticker = { ...unicorn, emoji: '⭐' };
    const state = stateOf(paragraph('one', unicorn, star), paragraph('two'));
    const moved = run(state, changeSticker({ block: 0, index: 0 }, { x: 10 }, 1));
    expect(emojiOf(moved)).toEqual(['⭐', '🦄']);
    expect(stickersIn(moved.doc)[1]?.sticker).toEqual({ ...unicorn, x: 10 });

    const turned = run(moved, changeSticker({ block: 0, index: 0 }, { tilt: 30, size: 100 }));
    expect(stickersIn(turned.doc)[0]?.sticker).toEqual({ ...star, tilt: 30, size: 100 });

    const removed = run(turned, removeSticker({ block: 0, index: 0 }));
    // Nothing is left behind, not even an empty list.
    expect(toDocument(removed.doc).content[0]).toEqual(paragraph('one'));
  });

  it('never leave the range that the server allows', async () => {
    const number = fc.double({ min: -1e4, max: 1e4, noNaN: true });
    await fc.assert(
      fc.property(number, number, number, number, (x, y, size, tilt) => {
        const sticker = neat({ emoji: '🦄', x, y, size, tilt });
        for (const value of Object.values(sticker).slice(1))
          expect(value).toSatisfy(Number.isInteger);
        expect(sticker.x).toBeGreaterThanOrEqual(-20);
        expect(sticker.x).toBeLessThanOrEqual(120);
        expect(sticker.y).toBeGreaterThanOrEqual(-200);
        expect(sticker.y).toBeLessThanOrEqual(300);
        expect(sticker.size).toBeGreaterThanOrEqual(24);
        expect(sticker.size).toBeLessThanOrEqual(160);
        expect(Math.abs(sticker.tilt)).toBeLessThanOrEqual(180);
      }),
    );
    expect(neat({ ...unicorn, tilt: 190 }).tilt).toBe(-170);
  });

  it.each([
    ['above everything', 10, -50, 0],
    ['on the first line', 10, 10, 0],
    ['in the upper half of the gap', 10, 24, 0],
    ['in the lower half of the gap', 10, 36, 1],
    ['on a picture with text around it', 380, 60, 2],
    ['next to that picture', 100, 60, 1],
    ['below everything', 10, 999, 1],
  ])('belong to the closest block: %s', (_, x, y, block) => {
    const boxes = [
      { left: 0, top: 0, width: 400, height: 20 },
      { left: 0, top: 40, width: 400, height: 100 },
      { left: 300, top: 40, width: 100, height: 60 },
    ];
    expect(closestBox(boxes, x, y)).toBe(block);
  });

  it('stay with their block, whatever happens to it', () => {
    let state = stateOf(paragraph('one'), paragraph('two', unicorn));
    state = state.apply(moveBlocks(state, { start: 1, end: 2 }, 0));
    expect(emojiOf(state)).toEqual(['🦄', '']);

    const inside = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 2)));
    expect(emojiOf(run(inside, setBlock('heading2')))).toEqual(['🦄', '']);
    const list = run(inside, toggleList('bulletList'));
    expect(toDocument(list.doc).content[0]).toMatchObject({
      type: 'bulletList',
      attrs: { stickers: [unicorn] },
    });
    expect(emojiOf(list)).toEqual(['🦄', '']);
  });

  it('are not doubled when a paragraph is split', () => {
    const state = stateOf(paragraph('onetwo', unicorn));
    const cursor = state.apply(
      state.tr.setSelection(TextSelection.create(state.doc, positionOf(state.doc, 0) + 4)),
    );
    // The same as in `editor.ts`
    const split = splitBlockAs(({ type, attrs }, isAtEnd) =>
      isAtEnd ? null : { type, attrs: { ...attrs, stickers: null } },
    );
    expect(emojiOf(run(cursor, split))).toEqual(['🦄', '']);
  });
});
