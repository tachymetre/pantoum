import type { Recording } from './player';

/**
 * The text of a post: a tree of blocks and formatted text. The server has the same rules, in `app/Support/Document.php`.
 */
export interface StoryDocument {
  readonly type: 'doc';
  readonly content: readonly Block[];
}

export type Block = TextBlock | List | Divider | Figure;

export type TextBlock = Paragraph | Heading | Quote;

/** Emoji that somebody has stuck onto a block. */
export interface Sticker {
  readonly emoji: string;
  /** Where its middle is, in percent of the width of the block. It may stick out a little. */
  readonly x: number;
  readonly y: number;
  /** In pixels, on a large screen. */
  readonly size: number;
  /** In degrees, clockwise. */
  readonly tilt: number;
}

/** What all blocks but dividers can have, unless they are inside of a list. */
interface Sticky {
  readonly stickers?: readonly Sticker[] | null;
}

export interface Paragraph {
  readonly type: 'paragraph';
  readonly attrs?: Sticky & { readonly align?: Align };
  readonly content?: readonly Inline[];
}

export interface Heading {
  readonly type: 'heading';
  readonly attrs: Sticky & { readonly level: 2 | 3; readonly align?: Align };
  readonly content?: readonly Inline[];
}

export interface Quote {
  readonly type: 'quote';
  readonly attrs?: Sticky & { readonly align?: Align };
  readonly content?: readonly Inline[];
}

export interface List {
  readonly type: 'bulletList' | 'orderedList';
  readonly attrs?: Sticky;
  readonly content?: readonly ListItem[];
}

export interface ListItem {
  readonly type: 'listItem';
  readonly content?: readonly (Paragraph | List)[];
}

export interface Divider {
  readonly type: 'divider';
  readonly attrs?: { readonly look?: DividerLook };
}

/** What lies on the paper, and is not text. */
export type Figure = PictureBlock | PlayerBlock;

/** Where a figure is, and how it lies there. */
export interface Placed extends Sticky {
  /** In percent of the width of the text. */
  readonly width?: number | null;
  /** In degrees, clockwise. */
  readonly tilt?: number | null;
  /** The text flows around figures on a side. Others are in the middle, with nothing next to them. */
  readonly align?: 'left' | 'right' | null;
}

export interface PictureBlock {
  readonly type: 'picture';
  readonly attrs: PictureAttrs;
}

/** How a picture looks in a story. The same picture can look different somewhere else. */
export interface PictureAttrs extends Placed {
  readonly id: number;
  readonly frame?: Frame | null;
  readonly caption?: string | null;
  /** What is to be seen, for those who cannot see it. */
  readonly alt?: string | null;
}

/** Music or a video. */
export interface PlayerBlock {
  readonly type: 'player';
  readonly attrs: PlayerAttrs;
}

export interface PlayerAttrs extends Placed, Recording {
  /** What it plays on. */
  readonly look: PlayerLook;
  readonly title?: string | null;
  readonly artist?: string | null;
}

export type Inline = Text | Break;

export interface Text {
  readonly type: 'text';
  readonly text: string;
  readonly marks?: readonly Mark[];
}

export interface Break {
  readonly type: 'break';
}

export type Mark =
  | { readonly type: 'bold' | 'italic' | 'underline' | 'strike' }
  | { readonly type: 'link'; readonly attrs: { readonly href: string } }
  | { readonly type: 'color'; readonly attrs: { readonly color: Color } }
  | {
      readonly type: 'highlight';
      readonly attrs: { readonly color: Color; readonly look: HighlightLook };
    }
  | { readonly type: 'size'; readonly attrs: { readonly size: Size } }
  | { readonly type: 'effect'; readonly attrs: { readonly effect: Effect } };

export type MarkType = Mark['type'];

/** Text starts on the left unless it says something else. */
export type Align = 'center' | 'right';

export const COLORS = [
  'red',
  'orange',
  'yellow',
  'green',
  'teal',
  'blue',
  'purple',
  'pink',
  'gray',
] as const;
export type Color = (typeof COLORS)[number];

export const HIGHLIGHT_LOOKS = ['marker', 'box', 'line', 'wavy', 'circle'] as const;
export type HighlightLook = (typeof HIGHLIGHT_LOOKS)[number];

export const SIZES = ['small', 'large', 'huge'] as const;
export type Size = (typeof SIZES)[number];

export const EFFECTS = ['rainbow', 'glow', 'shadow', 'outline', 'bounce'] as const;
export type Effect = (typeof EFFECTS)[number];

export const FRAMES = ['polaroid', 'tape', 'rounded', 'circle', 'stamp'] as const;
export type Frame = (typeof FRAMES)[number];

export const MAX_STICKERS = 12;

export const PLAYER_LOOKS = ['television', 'turntable', 'cassette'] as const;
export type PlayerLook = (typeof PLAYER_LOOKS)[number];

/** Smaller players would have no room for their buttons. */
export const MIN_WIDTH = { picture: 20, player: 40 } as const;
export const MAX_TILT = 15;

export const DIVIDER_LOOKS = ['dots', 'wave', 'stars', 'hearts', 'flowers'] as const;
export type DividerLook = (typeof DIVIDER_LOOKS)[number];
