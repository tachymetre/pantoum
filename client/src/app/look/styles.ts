import { contrastOf, type Hex, luminanceOf, nudge } from './color';
import { FONT_FACES } from './font-faces';
import type { Font, Theme } from './theme';

const WHITE = '#ffffff';
const BLACK = '#000000';

/**
 * With paper that is at least this light, or at most this dark, every color that a text can have is easy to read. The
 * limits come from `story.css`, and a test makes sure that they still hold.
 */
export const LIGHT_ENOUGH = 0.83;
export const DARK_ENOUGH = 0.053;

const isDark = (color: Hex) => luminanceOf(color) < 0.3;

/** The color of the paper, or the closest one that can be read on. */
export function legiblePaper(paper: Hex): Hex {
  return isDark(paper)
    ? nudge(paper, BLACK, (color) => luminanceOf(color) <= DARK_ENOUGH)
    : nudge(paper, WHITE, (color) => luminanceOf(color) >= LIGHT_ENOUGH);
}

/** The accent, or the closest color that stands out from the paper. */
export function legibleAccent(accent: Hex, paper: Hex): Hex {
  return nudge(accent, isDark(paper) ? WHITE : BLACK, (color) => contrastOf(color, paper) >= 4.5);
}

/** For what lies around the paper. */
export function backdropStyle(theme: Theme | null): Record<string, string> {
  if (!theme) return {};
  return {
    'color-scheme': isDark(theme.page) ? 'dark' : 'light',
    '--page': theme.page,
    '--accent': theme.accent,
  };
}

/**
 * For the paper and everything on it. All other colors follow from the color scheme.
 *
 * @param fonts Those that are loaded already
 */
export function paperStyle(theme: Theme | null, fonts: ReadonlySet<Font>): Record<string, string> {
  if (!theme) return {};
  const paper = legiblePaper(theme.paper);
  return {
    'color-scheme': isDark(paper) ? 'dark' : 'light',
    '--surface': paper,
    '--accent': legibleAccent(theme.accent, paper),
    ...(theme.font && { '--font': fontFamily(theme.font, fonts.has(theme.font)) }),
    ...(theme.titleFont && {
      '--title-font': fontFamily(theme.titleFont, fonts.has(theme.titleFont)),
    }),
  };
}

/** Fonts that are not loaded yet are not even named, because browsers would look for them on the device. */
export function fontFamily(font: Font, isLoaded = true): string {
  const { name, fallback } = FONT_FACES[font];
  return isLoaded ? `'${name}', ${fallback}` : fallback;
}
