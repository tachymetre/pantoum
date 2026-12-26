import { tiltAt, widthAt } from './figure-view';

/** A text of 600 pixels, and a picture of 300 pixels in its middle. */
const text = new DOMRect(100, 0, 600, 1000);
const picture = new DOMRect(250, 200, 300, 200);

describe('pulling at a picture', () => {
  it.each([
    [550, null, 50],
    [610, null, 70],
    [700, null, 100],
    [999, null, 100],
    [410, null, 20],
    [550, 'left', 50],
    [610, 'left', 60],
    [250, 'right', 50],
    [190, 'right', 60],
    [540, 'right', 20],
  ] as const)('to %i pixels (%s) makes it %i percent wide', (x, align, width) => {
    expect(widthAt(x, align, picture, text, 20)).toBe(width);
  });

  it('does not make it smaller than possible', () => {
    expect(widthAt(410, null, picture, text, 40)).toBe(40);
  });

  it.each([
    [400, 150, 0],
    [402, 150, 0],
    [420, 150, 8],
    [380, 150, -8],
    [700, 300, 15],
    [100, 300, -15],
  ])('to %i, %i turns it by %i degrees', (x, y, tilt) => {
    expect(tiltAt(x, y, picture)).toBe(tilt);
  });
});
