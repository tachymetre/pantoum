import * as fc from 'fast-check';
import { history, undo } from 'prosemirror-history';
import { type Command, EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import {
  duplicateBlock,
  insertBlocks,
  moveBlocks,
  moveSelected,
  positionOf,
  removeBlock,
  selectedBlocks,
} from './blocks';
import { schema } from './schema';

/** Every word is a paragraph, and "---" is a divider. */
function stateOf(...words: string[]): EditorState {
  const blocks = words.map((word) =>
    word === '---'
      ? schema.node('divider')
      : schema.node('paragraph', null, word ? schema.text(word) : undefined),
  );
  return EditorState.create({ doc: schema.node('doc', null, blocks) });
}

const wordsOf = ({ doc }: EditorState) =>
  doc.children.map((block) => (block.type.name === 'divider' ? '---' : block.textContent));

/** Selects from a letter of one block to a letter of another. */
function select(state: EditorState, from: [number, number], to = from): EditorState {
  const at = ([block, letter]: [number, number]) => positionOf(state.doc, block) + 1 + letter;
  return state.apply(state.tr.setSelection(TextSelection.create(state.doc, at(from), at(to))));
}

function run(state: EditorState, command: Command): EditorState {
  let next = state;
  command(state, (tr) => (next = state.apply(tr)));
  return next;
}

const selectedText = ({ doc, selection }: EditorState) =>
  doc.textBetween(selection.from, selection.to, '|');

describe('blocks', () => {
  it('move to where they are dropped, and nothing gets lost', async () => {
    const words = fc.array(fc.constantFrom('one', 'two', 'three', '', '---'), { minLength: 1 });
    await fc.assert(
      fc.property(words, fc.nat(), fc.nat(), fc.nat(), (words, a, b, c) => {
        const start = a % words.length;
        const end = start + 1 + (b % (words.length - start));
        const gap = c % (words.length + 1);
        const state = stateOf(...words);
        const moved = state.apply(moveBlocks(state, { start, end }, gap));

        const marked = words.map((word, i) => ({ word, isMoving: i >= start && i < end }));
        const moving = marked.filter(({ isMoving }) => isMoving);
        const expected = [
          ...marked.slice(0, gap).filter(({ isMoving }) => !isMoving),
          ...(gap >= start && gap <= end ? [] : moving),
          ...marked.slice(gap).filter(({ isMoving }) => !isMoving),
        ];
        expect(wordsOf(moved)).toEqual(
          gap >= start && gap <= end ? words : expected.map(({ word }) => word),
        );
      }),
    );
  });

  it('take the selection along', () => {
    let state = select(stateOf('one', 'two', 'three'), [1, 1], [1, 3]);
    expect(selectedText(state)).toBe('wo');
    state = run(state, moveSelected(-1));
    expect(wordsOf(state)).toEqual(['two', 'one', 'three']);
    expect(selectedText(state)).toBe('wo');
    state = run(run(state, moveSelected(1)), moveSelected(1));
    expect(wordsOf(state)).toEqual(['one', 'three', 'two']);
    expect(selectedText(state)).toBe('wo');
  });

  it('move back when that is undone, and nothing else changes', () => {
    const { doc } = stateOf('one', 'two');
    let state = EditorState.create({ doc, plugins: [history()] });
    state = select(state, [1, 3]);
    state = state.apply(state.tr.insertText('!'));
    state = run(state, moveSelected(-1));
    expect(wordsOf(state)).toEqual(['two!', 'one']);
    expect(wordsOf(run(state, undo))).toEqual(['one', 'two!']);
  });

  it('move together when several are selected', () => {
    const state = select(stateOf('one', 'two', 'three', 'four'), [1, 2], [2, 1]);
    expect(selectedBlocks(state)).toEqual({ start: 1, end: 3 });
    const moved = run(state, moveSelected(1));
    expect(wordsOf(moved)).toEqual(['one', 'four', 'two', 'three']);
    expect(selectedText(moved)).toBe('o|t');
  });

  it('stay when there is nowhere to go', () => {
    const state = select(stateOf('one', 'two'), [0, 0]);
    expect(moveSelected(-1)(state)).toBe(false);
    expect(moveSelected(1)(select(state, [1, 0]))).toBe(false);
  });

  it('can be selected as a whole', () => {
    const state = stateOf('one', '---', 'two');
    const position = positionOf(state.doc, 1);
    const divider = state.apply(state.tr.setSelection(NodeSelection.create(state.doc, position)));
    expect(selectedBlocks(divider)).toEqual({ start: 1, end: 2 });
    const moved = run(divider, moveSelected(-1));
    expect(wordsOf(moved)).toEqual(['---', 'one', 'two']);
    expect(moved.selection).toBeInstanceOf(NodeSelection);
  });

  it('can be copied and deleted, but the last one leaves an empty line', () => {
    let state = run(stateOf('one', 'two'), duplicateBlock(0));
    expect(wordsOf(state)).toEqual(['one', 'one', 'two']);
    state = run(state, removeBlock(1));
    expect(wordsOf(state)).toEqual(['one', 'two']);
    state = run(run(state, removeBlock(1)), removeBlock(0));
    expect(wordsOf(state)).toEqual(['']);
  });

  it('are inserted below the cursor, or into an empty line', () => {
    const divider = insertBlocks(schema.node('divider'));
    expect(wordsOf(run(select(stateOf('one', 'two'), [0, 1]), divider))).toEqual([
      'one',
      '---',
      'two',
    ]);
    expect(wordsOf(run(select(stateOf('one', '', 'two'), [1, 0]), divider))).toEqual([
      'one',
      '---',
      'two',
    ]);
  });

  it('leave a line to go on writing at the end', () => {
    const state = run(select(stateOf('one'), [0, 3]), insertBlocks(schema.node('divider')));
    expect(wordsOf(state)).toEqual(['one', '---', '']);
    expect(state.selection.$from.index(0)).toBe(2);
  });
});
