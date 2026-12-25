import { gapAt, middleOf } from './block-drag';

const BLOCKS = [
  { top: 0, bottom: 20 },
  { top: 40, bottom: 140 },
  { top: 160, bottom: 180 },
];

describe('dragging', () => {
  it.each([
    [-50, 0],
    [9, 0],
    [11, 1],
    [89, 1],
    [91, 2],
    [169, 2],
    [171, 3],
    [999, 3],
  ])('at %i pixels leads to gap %i', (y, gap) => {
    expect(gapAt(y, BLOCKS)).toBe(gap);
  });

  it('shows a line in the middle of the gap', () => {
    expect([0, 1, 2, 3].map((gap) => middleOf(gap, BLOCKS))).toEqual([-6, 30, 150, 186]);
  });
});
