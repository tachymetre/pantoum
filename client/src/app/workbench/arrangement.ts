import type { Box, Boxes } from '../api/types';

export type Column = keyof Boxes;

/** From left to right, and on phones from top to bottom. */
export const COLUMNS: readonly Column[] = ['side', 'main'];

/** A box while its page is arranged. It keeps its number, wherever it goes. */
export interface Item {
  readonly id: number;
  readonly box: Box;
}

export type Arrangement = Readonly<Record<Column, readonly Item[]>>;

/** A gap between boxes. Gap 0 is at the top of the column. */
export interface Place {
  readonly column: Column;
  readonly gap: number;
}

export function find(
  arrangement: Arrangement,
  id: number,
): { column: Column; index: number; item: Item } {
  for (const column of COLUMNS) {
    const index = arrangement[column].findIndex((item) => item.id === id);
    const item = arrangement[column][index];
    if (item) return { column, index, item };
  }
  throw new Error(`There is no box ${id}.`);
}

export function without(arrangement: Arrangement, id: number): Arrangement {
  const { column } = find(arrangement, id);
  return { ...arrangement, [column]: arrangement[column].filter((item) => item.id !== id) };
}

export function withItem(arrangement: Arrangement, item: Item, to: Place): Arrangement {
  const items = arrangement[to.column];
  return { ...arrangement, [to.column]: [...items.slice(0, to.gap), item, ...items.slice(to.gap)] };
}

export function withBox(
  arrangement: Arrangement,
  id: number,
  change: (box: Box) => Box,
): Arrangement {
  const { column } = find(arrangement, id);
  const items = arrangement[column].map((item) =>
    item.id === id ? { id, box: change(item.box) } : item,
  );
  return { ...arrangement, [column]: items };
}

/** Puts a box into a gap. The gaps are counted while the box is still where it was. */
export function moved(arrangement: Arrangement, id: number, to: Place): Arrangement {
  const { column, index, item } = find(arrangement, id);
  const gap = column === to.column && to.gap > index ? to.gap - 1 : to.gap;
  if (column === to.column && gap === index) return arrangement;
  return withItem(without(arrangement, id), item, { column: to.column, gap });
}

/** Moves a box one step up or down. At the end of a column, it goes on in the other one, as they follow on a phone. */
export function stepped(arrangement: Arrangement, id: number, step: -1 | 1): Arrangement {
  const { column, index } = find(arrangement, id);
  const target = index + step;
  if (target >= 0 && target < arrangement[column].length) {
    return moved(arrangement, id, { column, gap: step === 1 ? target + 1 : target });
  }
  if (column === 'main' && step === -1) {
    return moved(arrangement, id, { column: 'side', gap: arrangement.side.length });
  }
  if (column === 'side' && step === 1) return moved(arrangement, id, { column: 'main', gap: 0 });
  return arrangement;
}

/** Moves a box into the other column, to about the same height. */
export function across(arrangement: Arrangement, id: number, to: Column): Arrangement {
  const { column, index } = find(arrangement, id);
  if (column === to) return arrangement;
  return moved(arrangement, id, { column: to, gap: Math.min(index, arrangement[to].length) });
}
