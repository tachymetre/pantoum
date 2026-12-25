import * as fc from 'fast-check';
import {
  across,
  type Arrangement,
  COLUMNS,
  find,
  type Item,
  moved,
  stepped,
  withBox,
  without,
} from './arrangement';

const item = (id: number): Item => ({ id, box: { kind: 'note', text: `${id}`, color: 'blue' } });
const arrange = (side: number[], main: number[]): Arrangement => ({
  side: side.map(item),
  main: main.map(item),
});
const ids = ({ side, main }: Arrangement) => [side.map(({ id }) => id), main.map(({ id }) => id)];

/** Two columns with at least one box, and the number of one of them. */
const cases = fc
  .tuple(fc.nat(5), fc.nat(5))
  .filter(([side, main]) => side + main > 0)
  .chain(([side, main]) => {
    const all = Array.from({ length: side + main }, (_, i) => i + 1);
    const start = arrange(all.slice(0, side), all.slice(side));
    return fc.record({ start: fc.constant(start), id: fc.constantFrom(...all) });
  });

describe('arranging boxes', () => {
  it.each([
    [1, 'side', 0, [[1, 2, 3], [4]]],
    [1, 'side', 1, [[1, 2, 3], [4]]],
    [1, 'side', 2, [[2, 1, 3], [4]]],
    [1, 'side', 3, [[2, 3, 1], [4]]],
    [3, 'side', 0, [[3, 1, 2], [4]]],
    [
      2,
      'main',
      0,
      [
        [1, 3],
        [2, 4],
      ],
    ],
    [
      2,
      'main',
      1,
      [
        [1, 3],
        [4, 2],
      ],
    ],
    [4, 'side', 1, [[1, 4, 2, 3], []]],
  ] as const)('puts box %i into column %s, gap %i', (id, column, gap, result) => {
    expect(ids(moved(arrange([1, 2, 3], [4]), id, { column, gap }))).toEqual(result);
  });

  it('goes from column to column step by step', () => {
    const walk: number[][][] = [];
    let arrangement = arrange([1, 9], [2]);
    for (let i = 0; i < 4; i++) {
      arrangement = stepped(arrangement, 9, 1);
      walk.push(ids(arrangement));
    }
    // At the very end, it stays where it is.
    expect(walk).toEqual([
      [[1], [9, 2]],
      [[1], [2, 9]],
      [[1], [2, 9]],
      [[1], [2, 9]],
    ]);
  });

  it('goes to the other side at about the same height', () => {
    expect(ids(across(arrange([1, 2, 3], [4]), 3, 'main'))).toEqual([
      [1, 2],
      [4, 3],
    ]);
    expect(ids(across(arrange([1], [4, 5]), 4, 'side'))).toEqual([[4, 1], [5]]);
    const already = arrange([1], [2]);
    expect(across(already, 1, 'side')).toBe(already);
  });

  it('never loses a box, and never makes a new one', async () => {
    const place = fc.record({ column: fc.constantFrom(...COLUMNS), gap: fc.nat(5) });
    await fc.assert(
      fc.property(cases, place, fc.constantFrom(-1, 1), ({ start, id }, to, step) => {
        const gap = Math.min(to.gap, start[to.column].length);
        for (const result of [
          moved(start, id, { ...to, gap }),
          stepped(start, id, step),
          across(start, id, to.column),
        ]) {
          expect(ids(result).flat().sort()).toEqual(ids(start).flat().sort());
        }
        expect(find(moved(start, id, { ...to, gap }), id).column).toBe(to.column);
      }),
    );
  });

  it('keeps the order of all others', async () => {
    await fc.assert(
      fc.property(cases, ({ start, id }) => {
        expect(ids(without(stepped(start, id, 1), id))).toEqual(ids(without(start, id)));
        expect(ids(without(across(start, id, 'main'), id))).toEqual(ids(without(start, id)));
        expect(ids(without(across(start, id, 'side'), id))).toEqual(ids(without(start, id)));
      }),
    );
  });

  it('can be undone with a step back', async () => {
    await fc.assert(
      fc.property(cases, ({ start, id }) => {
        const there = stepped(start, id, 1);
        if (there !== start) expect(ids(stepped(there, id, -1))).toEqual(ids(start));
      }),
    );
  });

  it('is the same as before if a box is dropped where it was', () => {
    const start = arrange([1, 2], [3]);
    expect(moved(start, 2, { column: 'side', gap: 1 })).toBe(start);
    expect(moved(start, 2, { column: 'side', gap: 2 })).toBe(start);
  });

  it('changes what is in a box, and nothing else', () => {
    const start = arrange([1, 2], [3]);
    const changed = withBox(start, 2, (box) => ({ ...box, title: 'New' }));
    expect(changed.side).toEqual([item(1), { id: 2, box: { ...item(2).box, title: 'New' } }]);
    expect(changed.main).toBe(start.main);
    expect(() => find(start, 4)).toThrow('There is no box 4.');
  });
});
