import {
  type Attrs,
  type DOMOutputSpec,
  type Mark as EditorMark,
  type MarkSpec,
  type Node as EditorNode,
  type NodeSpec,
  Schema,
} from 'prosemirror-model';
import {
  type Block,
  COLORS,
  DIVIDER_LOOKS,
  EFFECTS,
  HIGHLIGHT_LOOKS,
  type Mark,
  SIZES,
  type StoryDocument,
} from '../document/document';
import { elementFor, isWebAddress } from '../document/elements';
import { newPlayer } from './new-player';

const ALIGNMENTS = ['center', 'right'];

/** Finds out which of some values an element has as a class, or as its alignment. */
function classIn(element: HTMLElement, values: readonly string[]): string | null {
  return values.find((value) => element.classList.contains(value)) ?? null;
}

function alignOf(element: HTMLElement): string | null {
  const isAligned = ALIGNMENTS.includes(element.style.textAlign);
  return isAligned ? element.style.textAlign : classIn(element, ALIGNMENTS);
}

function toElement(tag: string, look: unknown, stickers: unknown, ...content: 0[]): DOMOutputSpec {
  const attributes = {
    ...(typeof look === 'string' && { class: look }),
    // They have a layer of their own. This is only for copying.
    ...(stickers !== null && { 'data-stickers': JSON.stringify(stickers) }),
  };
  return [tag, attributes, ...content];
}

/** Blocks keep their stickers when they are cut out and pasted somewhere else. */
const stickersOf = ({ dataset }: HTMLElement) => ({
  stickers: JSON.parse(dataset['stickers'] ?? 'null') as unknown,
});

function textBlock(
  tag: string | ((attrs: Attrs) => string),
  elements: readonly string[],
  attrsOf: (element: HTMLElement) => Attrs | false = () => ({}),
): NodeSpec {
  return {
    group: 'block',
    content: 'inline*',
    attrs: { align: { default: null }, stickers: { default: null } },
    parseDOM: elements.map((element) => ({
      tag: element,
      // The longer, the more precise.
      priority: 50 + element.split(' ').length,
      getAttrs: (found) => {
        const attrs = attrsOf(found);
        return attrs && { align: alignOf(found), ...stickersOf(found), ...attrs };
      },
    })),
    toDOM: ({ attrs }) =>
      toElement(typeof tag === 'string' ? tag : tag(attrs), attrs['align'], attrs['stickers'], 0),
  };
}

/**
 * Something that is not text. What it looks like is up to the `FigureView`. This is only for copying and pasting inside of
 * the editor.
 */
function figure(name: string, needs: readonly string[], ...has: readonly string[]): NodeSpec {
  const optional = [...has, 'width', 'tilt', 'align', 'stickers'];
  return {
    group: 'block',
    atom: true,
    attrs: Object.fromEntries([
      ...needs.map((attribute) => [attribute, {}] as const),
      ...optional.map((attribute) => [attribute, { default: null }] as const),
    ]),
    parseDOM: [
      {
        tag: `figure[data-${name}]`,
        getAttrs: ({ dataset }) => JSON.parse(dataset[name] ?? '{}') as Attrs,
      },
    ],
    toDOM: ({ attrs }) => ['figure', { [`data-${name}`]: JSON.stringify(attrs) }],
  };
}

const picture = figure('picture', ['id'], 'frame', 'caption', 'alt');
const player = figure('player', ['source', 'look'], 'start', 'title', 'artist');

const nodes = {
  doc: { content: 'block+' },
  text: { group: 'inline' },

  paragraph: textBlock('p', ['p']),
  heading: {
    ...textBlock(
      ({ level }) => `h${level as number}`,
      ['h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
      ({ tagName }) => ({ level: tagName > 'H2' ? 3 : 2 }),
    ),
    attrs: { level: { default: 2 }, align: { default: null }, stickers: { default: null } },
    defining: true,
  },
  quote: {
    ...textBlock('blockquote', ['blockquote', 'blockquote p'], (element) =>
      // Quotes from elsewhere may have paragraphs. Then every paragraph becomes a quote.
      element.querySelector('p') ? false : {},
    ),
    defining: true,
  },

  bulletList: {
    group: 'block list',
    content: 'listItem+',
    attrs: { stickers: { default: null } },
    parseDOM: [{ tag: 'ul', getAttrs: stickersOf }],
    toDOM: ({ attrs }) => toElement('ul', null, attrs['stickers'], 0),
  },
  orderedList: {
    group: 'block list',
    content: 'listItem+',
    attrs: { stickers: { default: null } },
    parseDOM: [{ tag: 'ol', getAttrs: stickersOf }],
    toDOM: ({ attrs }) => toElement('ol', null, attrs['stickers'], 0),
  },
  listItem: {
    content: 'paragraph (paragraph | list)*',
    defining: true,
    parseDOM: [{ tag: 'li' }],
    toDOM: () => ['li', 0],
  },

  divider: {
    group: 'block',
    attrs: { look: { default: null } },
    parseDOM: [{ tag: 'hr', getAttrs: (element) => ({ look: classIn(element, DIVIDER_LOOKS) }) }],
    toDOM: ({ attrs }) => toElement('hr', attrs['look'], null),
  },
  picture,
  player: {
    ...player,
    parseDOM: [
      ...(player.parseDOM ?? []),
      // Other pages have videos, too.
      {
        tag: 'iframe[src]',
        getAttrs: (element) => newPlayer((element as HTMLIFrameElement).src) ?? false,
      },
    ],
  },
  break: {
    group: 'inline',
    inline: true,
    selectable: false,
    linebreakReplacement: true,
    parseDOM: [{ tag: 'br' }],
    toDOM: () => ['br'],
  },
} satisfies Record<string, NodeSpec>;

const toDOM = (mark: EditorMark): DOMOutputSpec => {
  const { tag, ...attributes } = elementFor(mark.toJSON() as Mark);
  return [tag, attributes, 0];
};

/** Reads marks with a single value from the classes that `elementFor` has given them. */
function byClass(selector: string, name: string, values: readonly string[]): MarkSpec {
  return {
    attrs: { [name]: {} },
    parseDOM: values.map((value) => ({
      tag: `${selector}.${value}`,
      attrs: { [name]: value },
      // Other marks may be on the same element.
      consuming: false,
    })),
    toDOM,
  };
}

/** Marks that come first are further outside. The size is, because backgrounds have to grow with the text. */
const marks = {
  size: byClass('span', 'size', SIZES),
  link: {
    attrs: { href: {} },
    inclusive: false,
    parseDOM: [
      {
        tag: 'a[href]',
        getAttrs: (element) => {
          const { href } = element as HTMLAnchorElement;
          return isWebAddress(href) ? { href } : false;
        },
      },
    ],
    toDOM,
  },
  highlight: {
    attrs: { color: {}, look: {} },
    parseDOM: [
      {
        tag: 'mark',
        getAttrs: (element) => ({
          color: classIn(element, COLORS) ?? 'yellow',
          look: classIn(element, HIGHLIGHT_LOOKS) ?? 'marker',
        }),
      },
    ],
    toDOM,
  },
  effect: byClass('span', 'effect', EFFECTS),
  color: byClass('span.ink', 'color', COLORS),
  bold: {
    parseDOM: [
      { tag: 'strong' },
      // Google Docs wraps everything into a <b> that is not bold.
      { tag: 'b', getAttrs: ({ style }) => (style.fontWeight === 'normal' ? false : null) },
      {
        style: 'font-weight',
        getAttrs: (weight) => (/^(bold(er)?|[6-9]\d{2})$/.test(weight) ? null : false),
      },
    ],
    toDOM,
  },
  italic: { parseDOM: [{ tag: 'em' }, { tag: 'i' }, { style: 'font-style=italic' }], toDOM },
  underline: { parseDOM: [{ tag: 'u' }], toDOM },
  strike: { parseDOM: [{ tag: 's' }, { tag: 'del' }, { tag: 'strike' }], toDOM },
} satisfies Record<string, MarkSpec>;

export const schema = new Schema({ nodes, marks });

export function toEditor(document: StoryDocument): EditorNode {
  // An editor without a block would have no place for the cursor.
  return document.content.length > 0
    ? schema.nodeFromJSON(document)
    : schema.node('doc', null, schema.node('paragraph'));
}

interface Json {
  readonly type: string;
  readonly attrs?: Readonly<Record<string, unknown>>;
  readonly content?: readonly Json[];
}

/** Leaves out everything that is as usual. */
function compact({ attrs, content, ...node }: Json): Json {
  const special = Object.entries(attrs ?? {}).filter(([, value]) => value !== null);
  return {
    ...node,
    ...(special.length > 0 && { attrs: Object.fromEntries(special) }),
    ...(content && { content: content.map(compact) }),
  };
}

export function toDocument(document: EditorNode): StoryDocument {
  const { content = [] } = compact(document.toJSON() as Json);
  return { type: 'doc', content: content as readonly Block[] };
}
