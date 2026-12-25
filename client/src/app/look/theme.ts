import type { FONT_FACES } from './font-faces';
import type { Hex } from './color';

/** How a story wants to look. The server has the same lists, in `app/Http/Requests/PostRequest.php`. */
export interface Theme {
  /** The color around the paper. */
  readonly page: Hex;
  /** A pattern on that color. */
  readonly backdrop?: Backdrop | null;
  readonly paper: Hex;
  readonly texture?: Texture | null;
  /** For links and ornaments. */
  readonly accent: Hex;
  readonly font?: Font | null;
  readonly titleFont?: Font | null;
  /** What falls from the sky behind the paper. */
  readonly weather?: Weather | null;
}

export const BACKDROPS = [
  'dots',
  'stripes',
  'checks',
  'grid',
  'waves',
  'stars',
  'hearts',
  'flowers',
  'sunset',
] as const;
export type Backdrop = (typeof BACKDROPS)[number];

export const TEXTURES = ['lined', 'squared'] as const;
export type Texture = (typeof TEXTURES)[number];

export const WEATHERS = ['snow', 'petals', 'hearts', 'stars', 'bubbles', 'confetti'] as const;
export type Weather = (typeof WEATHERS)[number];

export type Font = keyof typeof FONT_FACES;
export const FONTS: Readonly<Record<Font, string>> = {
  lora: 'Bookish',
  playfair: 'Elegant',
  hand: 'Handwritten',
  script: 'Flowing',
  round: 'Round',
  comic: 'Comic',
  poster: 'Poster',
  typewriter: 'Typewriter',
  pixel: 'Pixels',
};

export interface Preset {
  readonly name: string;
  readonly theme: Theme;
}

/** Looks to start with. */
export const PRESETS: readonly Preset[] = [
  {
    name: 'Notebook',
    theme: {
      page: '#c9a97c',
      backdrop: 'checks',
      paper: '#fffdf4',
      texture: 'lined',
      accent: '#1b63bd',
      font: 'hand',
      titleFont: 'hand',
    },
  },
  {
    name: 'Bubblegum',
    theme: {
      page: '#ffa3cf',
      backdrop: 'dots',
      paper: '#fff0f7',
      accent: '#c2226f',
      font: 'round',
      titleFont: 'poster',
      weather: 'hearts',
    },
  },
  {
    name: 'Midnight',
    theme: {
      page: '#0b1033',
      backdrop: 'stars',
      paper: '#1a1d45',
      accent: '#ffd166',
      font: 'lora',
      titleFont: 'playfair',
      weather: 'stars',
    },
  },
  {
    name: 'Blossom',
    theme: {
      page: '#f9cfd9',
      backdrop: 'flowers',
      paper: '#fffafb',
      accent: '#b8336a',
      font: 'lora',
      titleFont: 'script',
      weather: 'petals',
    },
  },
  {
    name: 'Terminal',
    theme: {
      page: '#050805',
      backdrop: 'grid',
      paper: '#0d160f',
      accent: '#7dff9a',
      font: 'typewriter',
      titleFont: 'pixel',
    },
  },
  {
    name: 'Sunset',
    theme: {
      page: '#ff7a5c',
      backdrop: 'sunset',
      paper: '#fff7ee',
      accent: '#b8432a',
      font: 'lora',
      titleFont: 'poster',
    },
  },
  {
    name: 'Newspaper',
    theme: {
      page: '#cfc8b8',
      paper: '#fbf8f0',
      accent: '#5b2333',
      font: 'lora',
      titleFont: 'playfair',
    },
  },
  {
    name: 'Throwback',
    theme: {
      page: '#6769b0',
      backdrop: 'stripes',
      paper: '#fffbd6',
      accent: '#c2226f',
      font: 'round',
      titleFont: 'comic',
      weather: 'confetti',
    },
  },
  {
    name: 'Winter',
    theme: {
      page: '#7fb2dc',
      backdrop: 'waves',
      paper: '#f7fbff',
      accent: '#1b63bd',
      titleFont: 'script',
      weather: 'snow',
    },
  },
];
