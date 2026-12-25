/**
 * The text of a post: a tree of blocks and formatted text. The server has the same rules, in `app/Support/Document.php`.
 */
export interface StoryDocument {
  readonly type: 'doc';
  readonly content: readonly Block[];
}

export type Block = TextBlock | List | Divider;

export type TextBlock = Paragraph | Heading | Quote;

export interface Paragraph {
  readonly type: 'paragraph';
  readonly attrs?: { readonly align?: Align };
  readonly content?: readonly Inline[];
}

export interface Heading {
  readonly type: 'heading';
  readonly attrs: { readonly level: 2 | 3; readonly align?: Align };
  readonly content?: readonly Inline[];
}

export interface Quote {
  readonly type: 'quote';
  readonly attrs?: { readonly align?: Align };
  readonly content?: readonly Inline[];
}

export interface List {
  readonly type: 'bulletList' | 'orderedList';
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

export const DIVIDER_LOOKS = ['dots', 'wave', 'stars', 'hearts', 'flowers'] as const;
export type DividerLook = (typeof DIVIDER_LOOKS)[number];
