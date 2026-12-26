import { closeHistory } from 'prosemirror-history';
import { Fragment, type Node as EditorNode } from 'prosemirror-model';
import {
  type Command,
  type EditorState,
  NodeSelection,
  Selection,
  TextSelection,
  type Transaction,
} from 'prosemirror-state';
import { schema } from './schema';

/** Some blocks in a row, by their numbers from the top: from the first one to before `end`. */
export interface BlockRange {
  readonly start: number;
  readonly end: number;
}

/** The blocks that the selection touches. */
export function selectedBlocks({ selection }: Pick<EditorState, 'selection'>): BlockRange {
  const { $from, $to } = selection;
  // Behind a block that is selected as a whole is the next one already.
  const end = $to.depth === 0 && $to.pos > $from.pos ? $to.index(0) : $to.index(0) + 1;
  const start = Math.min($from.index(0), $from.doc.childCount - 1);
  return { start, end: Math.max(start + 1, Math.min(end, $from.doc.childCount)) };
}

export function positionOf(doc: EditorNode, block: number): number {
  let position = 0;
  for (let i = 0; i < block; i++) position += doc.child(i).nodeSize;
  return position;
}

/**
 * Moves blocks to a gap between others. Gap 0 is above the first block, and gap 1 is below it. What was selected stays
 * selected.
 */
export function moveBlocks(
  state: EditorState,
  { start, end }: BlockRange,
  gap: number,
): Transaction {
  const { doc, selection, tr } = state;
  if (gap >= start && gap <= end) return tr;

  const from = positionOf(doc, start);
  const to = positionOf(doc, end);
  const blocks = doc.slice(from, to).content;
  // Moving is a step of its own when it is undone, however quickly it follows after the last letter.
  closeHistory(tr).delete(from, to);
  const target = tr.mapping.map(positionOf(doc, gap));
  tr.insert(target, blocks);

  const follow = (position: number) => position - from + target;
  if (selection.from >= from && selection.to <= to) {
    tr.setSelection(
      selection instanceof NodeSelection
        ? NodeSelection.create(tr.doc, follow(selection.from))
        : TextSelection.between(
            tr.doc.resolve(follow(selection.anchor)),
            tr.doc.resolve(follow(selection.head)),
          ),
    );
  }
  return tr;
}

/** Moves what is selected past the block above or below. */
export function moveSelected(direction: -1 | 1): Command {
  return (state, dispatch) => {
    const range = selectedBlocks(state);
    const gap = direction === -1 ? range.start - 1 : range.end + 1;
    if (gap < 0 || gap > state.doc.childCount) return false;
    dispatch?.(moveBlocks(state, range, gap).scrollIntoView());
    return true;
  };
}

export function duplicateBlock(block: number): Command {
  return ({ doc, tr }, dispatch) => {
    dispatch?.(closeHistory(tr).insert(positionOf(doc, block + 1), doc.child(block)));
    return true;
  };
}

export function removeBlock(block: number): Command {
  return ({ doc, tr }, dispatch) => {
    const from = positionOf(doc, block);
    const to = from + doc.child(block).nodeSize;
    closeHistory(tr);
    // There is always at least one block, so that there is a place to write.
    if (doc.childCount === 1) tr.replaceWith(from, to, schema.node('paragraph'));
    else tr.delete(from, to);
    dispatch?.(
      tr.setSelection(Selection.near(tr.doc.resolve(Math.min(from, tr.doc.content.size)))),
    );
    return true;
  };
}

/** Puts blocks below the one with the cursor, or in its place if there is nothing in it yet. */
export function insertInto(tr: Transaction, ...blocks: EditorNode[]): Transaction {
  const { end } = selectedBlocks(tr);
  const current = tr.doc.child(end - 1);
  const isEmpty = current.isTextblock && current.content.size === 0;
  const from = positionOf(tr.doc, isEmpty ? end - 1 : end);
  const behind = from + Fragment.from(blocks).size;
  // Whoever inserts something at the end wants to go on writing below.
  const isLast = end === tr.doc.childCount;
  closeHistory(tr).replaceWith(
    from,
    isEmpty ? from + current.nodeSize : from,
    isLast ? [...blocks, schema.node('paragraph')] : blocks,
  );
  return tr.setSelection(Selection.near(tr.doc.resolve(behind))).scrollIntoView();
}

/** Puts a figure below the cursor, and selects it: its author probably wants to change its looks now. */
export function insertFigure(figure: EditorNode): Command {
  return ({ tr }, dispatch) => {
    insertInto(tr, figure);
    const block = tr.selection.$from.index(0) - 1;
    tr.setSelection(NodeSelection.create(tr.doc, positionOf(tr.doc, block)));
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

export function insertBlocks(...blocks: EditorNode[]): Command {
  return ({ tr }, dispatch) => {
    dispatch?.(insertInto(tr, ...blocks));
    return true;
  };
}
