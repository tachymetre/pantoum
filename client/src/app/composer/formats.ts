import { setBlockType, toggleMark } from 'prosemirror-commands';
import { redoDepth, undoDepth } from 'prosemirror-history';
import type { Attrs, Mark as EditorMark, Node as EditorNode, NodeType } from 'prosemirror-model';
import { liftListItem, wrapRangeInList } from 'prosemirror-schema-list';
import { type Command, type EditorState, TextSelection } from 'prosemirror-state';
import type { Align, Color, Effect, HighlightLook, MarkType, Size } from '../document/document';
import { isWebAddress } from '../document/elements';
import { schema } from './schema';

export type BlockKind = 'paragraph' | 'heading2' | 'heading3' | 'quote';
export type ListKind = 'bulletList' | 'orderedList';

/** What the toolbar shows about the place where the cursor is. */
export interface Formats {
  readonly bold: boolean;
  readonly italic: boolean;
  readonly underline: boolean;
  readonly strike: boolean;
  readonly link?: string;
  readonly color?: Color;
  readonly highlight?: { readonly color: Color; readonly look: HighlightLook };
  readonly size?: Size;
  readonly effect?: Effect;
  readonly block?: BlockKind;
  readonly align?: Align;
  readonly list?: ListKind;
  readonly canUndo: boolean;
  readonly canRedo: boolean;
}

/** The attributes of a mark, if all of the selected text has it with the same ones. */
function markIn({ doc, selection, storedMarks }: EditorState, name: MarkType): Attrs | undefined {
  const type = schema.marks[name];
  if (selection.empty) {
    const marks = storedMarks ?? selection.$from.marks();
    return type.isInSet(marks)?.attrs;
  }

  const marks: (EditorMark | undefined)[] = [];
  doc.nodesBetween(selection.from, selection.to, (node) => {
    if (node.isText) marks.push(type.isInSet(node.marks));
  });
  const [first] = marks;
  return first && marks.every((mark) => mark?.eq(first)) ? first.attrs : undefined;
}

function blockKind(state: EditorState): BlockKind | undefined {
  const { type, attrs } = state.selection.$from.parent;
  if (type === schema.nodes.heading) return attrs['level'] === 2 ? 'heading2' : 'heading3';
  if (type === schema.nodes.quote) return 'quote';
  return type === schema.nodes.paragraph ? 'paragraph' : undefined;
}

function listAround({ selection: { $from } }: EditorState): ListKind | undefined {
  for (let depth = $from.depth; depth > 0; depth--) {
    const { name } = $from.node(depth).type;
    if (name === 'bulletList' || name === 'orderedList') return name;
  }
  return undefined;
}

export function formatsOf(state: EditorState): Formats {
  return {
    bold: markIn(state, 'bold') !== undefined,
    italic: markIn(state, 'italic') !== undefined,
    underline: markIn(state, 'underline') !== undefined,
    strike: markIn(state, 'strike') !== undefined,
    link: markIn(state, 'link')?.['href'] as string | undefined,
    color: markIn(state, 'color')?.['color'] as Color | undefined,
    highlight: markIn(state, 'highlight') as Formats['highlight'],
    size: markIn(state, 'size')?.['size'] as Size | undefined,
    effect: markIn(state, 'effect')?.['effect'] as Effect | undefined,
    block: blockKind(state),
    align: (state.selection.$from.parent.attrs['align'] as Align | null) ?? undefined,
    list: listAround(state),
    canUndo: undoDepth(state) > 0,
    canRedo: redoDepth(state) > 0,
  };
}

export function toggle(name: 'bold' | 'italic' | 'underline' | 'strike'): Command {
  return toggleMark(schema.marks[name]);
}

/** Gives the selected text a mark, or takes it away. Without a selection, this is for what is written next. */
export function setMark(name: MarkType, attrs: Attrs | null): Command {
  const type = schema.marks[name];
  return ({ selection, tr }, dispatch) => {
    if (selection.empty) {
      dispatch?.(attrs ? tr.addStoredMark(type.create(attrs)) : tr.removeStoredMark(type));
      return true;
    }
    for (const { $from, $to } of selection.ranges) {
      if (attrs) tr.addMark($from.pos, $to.pos, type.create(attrs));
      else tr.removeMark($from.pos, $to.pos, type);
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

/** Takes away all marks but links, because those are not about the looks. */
export const clearFormats: Command = ({ selection, tr }, dispatch) => {
  const types = Object.values(schema.marks).filter((type) => type !== schema.marks.link);
  for (const type of types) {
    if (selection.empty) tr.removeStoredMark(type);
    else tr.removeMark(selection.from, selection.to, type);
  }
  dispatch?.(tr);
  return true;
};

/** Where the link around the cursor begins and ends. */
function linkRange({ selection: { $from } }: EditorState): { from: number; to: number } | null {
  const link = schema.marks.link.isInSet($from.marks());
  if (!link) return null;
  const isLinked = (child: number) => link.isInSet($from.parent.maybeChild(child)?.marks ?? []);
  let first = $from.index();
  let last = first;
  while (isLinked(first - 1)) first--;
  while (isLinked(last + 1)) last++;
  return { from: $from.posAtIndex(first), to: $from.posAtIndex(last + 1) };
}

/** Links the selected text, or changes the link around the cursor, or writes the address itself. */
export function setLink(address: string): Command {
  return (state, dispatch) => {
    const href = completeAddress(address);
    const { selection, tr } = state;
    const range = selection.empty ? linkRange(state) : selection;
    if (href === null) return false;

    if (href === '') {
      if (range) tr.removeMark(range.from, range.to, schema.marks.link);
    } else if (range) {
      tr.addMark(range.from, range.to, schema.marks.link.create({ href }));
    } else {
      const link = schema.marks.link.create({ href });
      tr.insert(selection.from, schema.text(address.trim(), [link, ...selection.$from.marks()]));
    }
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

/** People write "example.com" and "me@example.com". Null means that this cannot be an address. */
export function completeAddress(text: string): string | null {
  const address = text.trim();
  if (address === '') return '';
  const isMail = /^[^\s@/:]+@[^\s@/]+$/.test(address);
  const hasProtocol = /^(https?:|mailto:)/i.test(address);
  const complete = hasProtocol ? address : `${isMail ? 'mailto:' : 'https://'}${address}`;
  if (!URL.canParse(complete)) return null;
  const { href, hostname, protocol } = new URL(complete);
  // "javascript:…" becomes "https://javascript:…", which is no address either.
  const isReal = protocol === 'mailto:' || hostname.includes('.') || hostname === 'localhost';
  return isReal && isWebAddress(href) ? href : null;
}

const BLOCKS: Record<BlockKind, readonly [NodeType, Attrs?]> = {
  paragraph: [schema.nodes.paragraph],
  heading2: [schema.nodes.heading, { level: 2 }],
  heading3: [schema.nodes.heading, { level: 3 }],
  quote: [schema.nodes.quote],
};

/** What a block has, whatever kind of block it is. */
const keepExtras = ({ attrs }: EditorNode) => ({
  align: (attrs['align'] ?? null) as unknown,
  stickers: (attrs['stickers'] ?? null) as unknown,
});

/** Turns blocks into something else, but keeps their alignment. */
export function setBlock(kind: BlockKind): Command {
  const [type, attrs] = BLOCKS[kind];
  const change = setBlockType(type, (node: EditorNode) => ({ ...keepExtras(node), ...attrs }));
  // There are only paragraphs in lists.
  return (state, dispatch, view) =>
    (kind === 'paragraph' || !listAround(state)) && change(state, dispatch, view);
}

export function setAlign(align: Align | null): Command {
  return ({ doc, selection, tr }, dispatch) => {
    const positions: number[] = [];
    doc.nodesBetween(selection.from, selection.to, (node, position) => {
      if ('align' in node.attrs) positions.push(position);
    });
    for (const position of positions) tr.setNodeAttribute(position, 'align', align);
    if (positions.length > 0) dispatch?.(tr);
    return positions.length > 0;
  };
}

/** Makes a list, turns it into the other kind of list, or makes it a normal text again. */
export function toggleList(kind: ListKind): Command {
  const type = schema.nodes[kind];
  return (state, dispatch, view) => {
    const current = listAround(state);
    if (current === kind) return liftListItem(schema.nodes.listItem)(state, dispatch, view);

    const { selection, tr } = state;
    if (current) {
      const { $from } = selection;
      let depth = $from.depth;
      while ($from.node(depth).type !== schema.nodes[current]) depth--;
      dispatch?.(tr.setNodeMarkup($from.before(depth), type));
      return true;
    }

    // Headings and quotes have to become paragraphs first.
    tr.setBlockType(selection.from, selection.to, schema.nodes.paragraph, keepExtras);
    const range = tr.selection.$from.blockRange(tr.selection.$to);
    if (!range || !wrapRangeInList(tr, range, type)) return false;
    dispatch?.(tr.scrollIntoView());
    return true;
  };
}

/** At the beginning of a heading or a quote, the backspace key takes away the format first. */
export const resetBlock: Command = (state, dispatch, view) => {
  const { $from, empty } = state.selection;
  const isAtStart = empty && $from.parentOffset === 0 && state.selection instanceof TextSelection;
  const { type, attrs } = $from.parent;
  if (!isAtStart || (type === schema.nodes.paragraph && attrs['align'] === null)) return false;
  const stickers: unknown = attrs['stickers'];
  return setBlockType(schema.nodes.paragraph, { stickers })(state, dispatch, view);
};
