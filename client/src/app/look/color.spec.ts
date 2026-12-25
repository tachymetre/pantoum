import * as fc from 'fast-check';
import { contrastOf, luminanceOf, mix, nudge } from './color';

const colors = fc
  .integer({ min: 0, max: 0xffffff })
  .map((color) => `#${color.toString(16).padStart(6, '0')}`);

describe('colors', () => {
  it('have the contrast that WCAG says', () => {
    expect(contrastOf('#000000', '#ffffff')).toBe(21);
    expect(contrastOf('#ffffff', '#000000')).toBe(21);
    expect(contrastOf('#767676', '#ffffff')).toBeCloseTo(4.54, 2);
    expect(contrastOf('#ff0000', '#ffffff')).toBeCloseTo(4, 1);
  });

  it('can be mixed', () => {
    expect(mix('#000000', '#ffffff', 0.5)).toBe('#808080');
    expect(mix('#102030', '#ffffff', 0)).toBe('#102030');
    expect(mix('#102030', '#0a0b0c', 1)).toBe('#0a0b0c');
  });

  it('are nudged as little as possible', async () => {
    const isLight = (color: string) => luminanceOf(color) >= 0.5;
    await fc.assert(
      fc.property(colors, (color) => {
        const light = nudge(color, '#ffffff', isLight);
        expect(isLight(light)).toBe(true);
        if (isLight(color)) expect(light).toBe(color);
        else expect(luminanceOf(light)).toBeLessThan(0.51);
      }),
    );
  });
});
