import * as fc from 'fast-check';
import { readFileSync } from 'node:fs';
import { contrastOf, luminanceOf } from './color';
import {
  backdropStyle,
  DARK_ENOUGH,
  legibleAccent,
  legiblePaper,
  LIGHT_ENOUGH,
  paperStyle,
} from './styles';
import { PRESETS } from './theme';

const colors = fc
  .integer({ min: 0, max: 0xffffff })
  .map((color) => `#${color.toString(16).padStart(6, '0')}`);

/** Finds `--ink-soft: light-dark(#62647a, #a9abc6);` and the like. */
function inksIn(file: string, name: string): readonly (readonly [string, string])[] {
  const css = readFileSync(`src/app/${file}`, 'utf8');
  const found = css.matchAll(new RegExp(`${name}:\\s*light-dark\\((#\\w{6}), (#\\w{6})\\)`, 'g'));
  return [...found].map(([, light, dark]) => [light ?? '', dark ?? ''] as const);
}

describe('the look of a story', () => {
  it('is the usual one without a theme', () => {
    expect(backdropStyle(null)).toEqual({});
    expect(paperStyle(null, new Set())).toEqual({});
  });

  it('can be read, whatever colors somebody chooses', async () => {
    await fc.assert(
      fc.property(colors, colors, (paper, accent) => {
        const legible = legiblePaper(paper);
        const luminance = luminanceOf(legible);
        expect(luminance <= DARK_ENOUGH || luminance >= LIGHT_ENOUGH).toBe(true);
        expect(contrastOf(legibleAccent(accent, legible), legible)).toBeGreaterThanOrEqual(4.5);
      }),
    );
  });

  it('has enough contrast for every color of a text', () => {
    // The lightest dark paper and the darkest light paper are the worst cases. These are their luminances.
    const contrast = (a: number, b: number) => (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    const inks = [
      ...inksIn('document/story.css', '--ink-of'),
      ...['--ink', '--ink-soft', '--positive', '--negative'].flatMap((name) =>
        inksIn('app.css', name),
      ),
    ];
    expect(inks).toHaveLength(9 + 4);
    for (const [onLight, onDark] of inks) {
      expect(contrast(luminanceOf(onLight), LIGHT_ENOUGH), onLight).toBeGreaterThanOrEqual(4.5);
      expect(contrast(luminanceOf(onDark), DARK_ENOUGH), onDark).toBeGreaterThanOrEqual(4.5);
    }
  });

  it('has enough contrast for text on every highlight', () => {
    const washes = inksIn('document/story.css', '--wash-of');
    expect(washes).toHaveLength(9);
    for (const [light, dark] of washes) {
      expect(contrastOf('#23242f', light), light).toBeGreaterThanOrEqual(7);
      expect(contrastOf('#ececf6', dark), dark).toBeGreaterThanOrEqual(4.5);
    }
  });

  it.each(PRESETS)('$name looks just as it was made', ({ theme }) => {
    const style = paperStyle(theme, new Set());
    expect(style['--surface']).toBe(theme.paper);
    expect(style['--accent']).toBe(theme.accent);
  });

  it('follows the paper, not the reader', () => {
    const theme = { page: '#ffffff', paper: '#101010', accent: '#ff8800', font: 'hand' } as const;
    expect(backdropStyle(theme)['color-scheme']).toBe('light');
    expect(paperStyle(theme, new Set())['color-scheme']).toBe('dark');
  });

  it('only names fonts that are there', () => {
    const theme = { page: '#ffffff', paper: '#ffffff', accent: '#000000', font: 'hand' } as const;
    expect(paperStyle(theme, new Set())['--font']).toBe('var(--sans)');
    expect(paperStyle(theme, new Set(['hand']))['--font']).toBe("'Patrick Hand', var(--sans)");
  });
});
