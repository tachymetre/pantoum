import { computed, signal } from '@angular/core';
import {
  baseKeymap,
  chainCommands,
  createParagraphNear,
  liftEmptyBlock,
  splitBlockAs,
} from 'prosemirror-commands';
import { dropCursor } from 'prosemirror-dropcursor';
import { gapCursor } from 'prosemirror-gapcursor';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import type { Node as EditorNode } from 'prosemirror-model';
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list';
import {
  type Command,
  EditorState,
  NodeSelection,
  Plugin,
  PluginKey,
  TextSelection,
  type Transaction,
} from 'prosemirror-state';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import type { Picture, RecordingName } from '../api/types';
import type { Figure, PictureAttrs, PlayerAttrs, StoryDocument } from '../document/document';
import { dressFigure, makeFigure } from '../document/figure';
import { dressPlayer, makePlayer } from '../document/player-figure';
import { gapAt } from '../ui/dragging';
import {
  type BlockRange,
  insertFigure,
  moveBlocks,
  moveSelected,
  positionOf,
  selectedBlocks,
} from './blocks';
import { FigureView } from './figure-view';
import { formatsOf, resetBlock, setBlock, toggle } from './formats';
import { newPlayer } from './new-player';
import { shortcuts, smileysAtTheEnd } from './rules';
import { schema, toDocument, toEditor } from './schema';
import { PICTURE_TYPES } from './shrink';
import { keepStickersOutside, stickersIn } from './stickers';
import { isUploading, showUploads, upload } from './uploads';

const { listItem, paragraph } = schema.nodes;

const insertBreak: Command = ({ tr }, dispatch) => {
  dispatch?.(tr.replaceSelectionWith(schema.node('break')).scrollIntoView());
  return true;
};

/** The second half of a paragraph is like the first one, but the stickers stay where they are. */
const splitText = splitBlockAs(({ type, attrs }, isAtEnd) =>
  isAtEnd ? null : { type, attrs: { ...attrs, stickers: null } },
);

const keys: Record<string, Command> = {
  'Mod-z': undo,
  'Shift-Mod-z': redo,
  'Mod-y': redo,
  'Mod-b': toggle('bold'),
  'Mod-i': toggle('italic'),
  'Mod-u': toggle('underline'),
  'Mod-Shift-x': toggle('strike'),
  'Mod-Alt-0': setBlock('paragraph'),
  'Mod-Alt-2': setBlock('heading2'),
  'Mod-Alt-3': setBlock('heading3'),
  'Alt-ArrowUp': moveSelected(-1),
  'Alt-ArrowDown': moveSelected(1),
  Enter: chainCommands(splitListItem(listItem), createParagraphNear, liftEmptyBlock, splitText),
  'Shift-Enter': insertBreak,
  Backspace: chainCommands(resetBlock, liftAtStart),
  // Elsewhere, the tab key leaves the editor, as in every other field.
  Tab: sinkListItem(listItem),
  'Shift-Tab': liftListItem(listItem),
};

/** At the beginning of an item of a list, the backspace key takes it out of the list. */
function liftAtStart(...[state, dispatch, view]: Parameters<Command>): boolean {
  const { $from, empty } = state.selection;
  const isFirst = $from.depth > 1 && $from.index(-1) === 0;
  return empty && $from.parentOffset === 0 && isFirst
    ? liftListItem(listItem)(state, dispatch, view)
    : false;
}

function placeholder(text: string): Plugin {
  return new Plugin({
    props: {
      decorations: ({ doc }) => {
        const first = doc.child(0);
        const isBlank =
          doc.childCount === 1 && first.type === paragraph && first.content.size === 0;
        return isBlank
          ? DecorationSet.create(doc, [
              Decoration.node(0, first.nodeSize, { class: 'is-blank', 'data-placeholder': text }),
            ])
          : null;
      },
    },
  });
}

const lifted = new PluginKey<number | null>('lifted');

/** Shows that a block is on its way to another place. */
const showLifted = new Plugin<number | null>({
  key: lifted,
  state: {
    init: () => null,
    apply: (tr, block) => {
      const next = tr.getMeta(lifted) as number | null | undefined;
      return next === undefined ? block : next;
    },
  },
  props: {
    decorations: (state) => {
      const block = lifted.getState(state) ?? null;
      if (block === null || block >= state.doc.childCount) return null;
      const from = positionOf(state.doc, block);
      const to = from + state.doc.child(block).nodeSize;
      return DecorationSet.create(state.doc, [Decoration.node(from, to, { class: 'is-lifted' })]);
    },
  },
});

/** Letters would replace a figure that is selected. Nobody wants that, so they go below it. */
function writeBelow(view: EditorView, _from: number, _to: number, text: string): boolean {
  const { selection, tr } = view.state;
  if (!(selection instanceof NodeSelection)) return false;
  tr.insert(selection.to, schema.node('paragraph', null, schema.text(text)));
  tr.setSelection(TextSelection.create(tr.doc, selection.to + 1 + text.length));
  view.dispatch(tr.scrollIntoView());
  return true;
}

function isNameless({ type, attrs }: EditorNode): boolean {
  return type === schema.nodes.player && !attrs['title'] && !attrs['artist'];
}

export function picturesIn(data: DataTransfer | null): File[] {
  return [...(data?.files ?? [])].filter(({ type }) => PICTURE_TYPES.includes(type));
}

export interface EditorOptions {
  readonly label: string;
  readonly placeholder: string;
  /** The pictures that the story has from the beginning. */
  readonly pictures: readonly Picture[];
  readonly onChange: () => void;
  /** Somebody has pasted pictures. */
  readonly onPictures: (files: File[]) => void;
  /** Somebody has added a song or a video, and `name` can tell what it is called. */
  readonly onPlayer: (source: string) => void;
}

/** The text of a story, while somebody is writing it. This is all that the rest of the app sees of ProseMirror. */
export class Editor {
  private readonly view: EditorView;
  private readonly current;
  private readonly known: Map<number, Picture>;

  /** Changes with every letter and every move of the cursor. */
  readonly formats;
  readonly blocks;
  /** What is selected, if it is a picture or a player. */
  readonly figure;
  readonly stickers;
  readonly isUploading;

  constructor(
    element: HTMLElement,
    document: StoryDocument,
    private readonly options: EditorOptions,
  ) {
    this.known = new Map(options.pictures.map((picture) => [picture.id, picture]));
    const state = EditorState.create({
      doc: toEditor(document),
      plugins: [
        shortcuts,
        smileysAtTheEnd,
        keymap(keys),
        keymap(baseKeymap),
        history(),
        dropCursor({ class: 'drop-cursor', width: 3, color: false }),
        gapCursor(),
        placeholder(options.placeholder),
        showLifted,
        showUploads,
        keepStickersOutside,
      ],
    });
    this.current = signal(state);
    this.formats = computed(() => formatsOf(this.current()));
    this.blocks = computed(() => ({
      count: this.current().doc.childCount,
      selected: selectedBlocks(this.current()),
    }));
    this.figure = computed(() => {
      const { selection } = this.current();
      if (!(selection instanceof NodeSelection)) return null;
      const { type, attrs } = selection.node;
      const isFigure = type === schema.nodes.picture || type === schema.nodes.player;
      return isFigure ? ({ type: type.name, attrs } as Figure) : null;
    });
    this.stickers = computed(() => stickersIn(this.current().doc));
    this.isUploading = computed(() => isUploading(this.current()));
    this.view = new EditorView(
      { mount: element },
      {
        state,
        attributes: {
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': options.label,
        },
        nodeViews: {
          picture: (node, view, getPosition) => {
            const picture = this.known.get((node.attrs as PictureAttrs).id);
            const figure = picture && makeFigure(element.ownerDocument, picture, true);
            return new FigureView(node, view, getPosition, figure, (figure, attrs) => {
              dressFigure(figure, attrs as PictureAttrs);
            });
          },
          player: (node, view, getPosition) => {
            const figure = makePlayer(element.ownerDocument, node.attrs as PlayerAttrs);
            return new FigureView(node, view, getPosition, figure, (figure, attrs) => {
              dressPlayer(figure, attrs as PlayerAttrs);
            });
          },
        },
        handleTextInput: writeBelow,
        handlePaste: (_view, { clipboardData }, { content }) => {
          const files = picturesIn(clipboardData);
          if (files.length > 0) options.onPictures(files);
          if (files.length > 0 || this.play(clipboardData?.getData('text/plain') ?? ''))
            return true;
          content.descendants((node) => {
            if (isNameless(node)) options.onPlayer(node.attrs['source'] as string);
          });
          return false;
        },
        handleDOMEvents: {
          // Files are welcome on the whole page, so this is none of the editor's business.
          drop: (_view, { dataTransfer }) => (dataTransfer?.files.length ?? 0) > 0,
          // Otherwise ProseMirror takes this key, and the open panel would not get to know about it.
          keydown: (_view, { key }) => key === 'Escape',
        },
        dispatchTransaction: (tr) => {
          const next = this.view.state.apply(tr);
          this.view.updateState(next);
          this.current.set(next);
          if (tr.docChanged) options.onChange();
        },
      },
    );
  }

  /** The element with the text. */
  get root(): HTMLElement {
    return this.view.dom;
  }

  get content(): EditorNode {
    return this.view.state.doc;
  }

  document(): StoryDocument {
    return toDocument(this.view.state.doc);
  }

  /** The pictures that are in the story now. */
  pictures(): Picture[] {
    const used = this.document().content.map((block) =>
      block.type === 'picture' ? this.known.get(block.attrs.id) : undefined,
    );
    return [...new Set(used)].filter((picture) => picture !== undefined);
  }

  /** Puts a picture into a gap, or below the cursor, as soon as it has been sent. */
  upload(file: Blob, send: (file: Blob) => Promise<Picture>, gap?: number): Promise<void> {
    const remember = async (file: Blob) => {
      const picture = await send(file);
      this.known.set(picture.id, picture);
      return picture;
    };
    return upload(this.view, file, remember, gap);
  }

  /** Puts the song or the video at an address below the cursor. Answers whether there is one. */
  addPlayer(address: string): boolean {
    const attrs = newPlayer(address);
    if (!attrs) return false;
    this.run(insertFigure(schema.node('player', attrs)));
    this.options.onPlayer(attrs.source);
    return true;
  }

  /** Writes on a player what it plays, unless its author has begun to do so. Answers whether there was one. */
  name(source: string, { title, artist }: RecordingName): boolean {
    const { doc, tr } = this.view.state;
    doc.forEach((node, position) => {
      if (!isNameless(node) || node.attrs['source'] !== source) return;
      const figure = this.view.nodeDOM(position);
      if (figure && FigureView.of(figure)?.isBeingNamed) return;
      tr.setNodeAttribute(position, 'title', title).setNodeAttribute(position, 'artist', artist);
    });
    if (!tr.docChanged) return false;
    // Whoever undoes something means what they have done themselves.
    this.view.dispatch(tr.setMeta('addToHistory', false));
    return true;
  }

  /** Changes the looks of the figure that is selected. */
  dress(change: Partial<Figure['attrs']>): void {
    const { selection, tr } = this.view.state;
    for (const [name, value] of Object.entries(change)) {
      tr.setNodeAttribute(selection.from, name, value);
    }
    this.view.dispatch(tr);
  }

  /** Shows a change of the figure that is not final yet, such as while a slider moves. */
  preview(change: Partial<Figure['attrs']>): void {
    const figure = this.view.nodeDOM(this.view.state.selection.from);
    if (figure) FigureView.of(figure)?.preview(change);
  }

  deleteSelected(): void {
    this.view.dispatch(this.view.state.tr.deleteSelection().scrollIntoView());
    this.view.focus();
  }

  /** Does something to the text. */
  apply(command: Command): boolean {
    return command(this.view.state, this.dispatch, this.view);
  }

  /** Does something to the text, and lets the author go on writing. */
  run(command: Command): boolean {
    const isDone = this.apply(command);
    this.view.focus();
    return isDone;
  }

  focus(): void {
    this.view.focus();
  }

  /** The elements of all blocks, from top to bottom. */
  elements(): HTMLElement[] {
    const { childCount } = this.view.state.doc;
    return Array.from({ length: childCount }, (_, block) => this.elementOf(block)).filter(
      (element) => element !== null,
    );
  }

  /** The gap between blocks that is closest to a height in the window. */
  gapAt(y: number): number {
    return gapAt(
      y,
      this.elements().map((element) => element.getBoundingClientRect()),
    );
  }

  elementOf(block: number): HTMLElement | null {
    const element = this.view.nodeDOM(positionOf(this.view.state.doc, block));
    return element instanceof HTMLElement ? element : null;
  }

  lift(block: number | null): void {
    this.view.dispatch(this.view.state.tr.setMeta(lifted, block));
  }

  move(range: BlockRange, gap: number): void {
    this.view.dispatch(moveBlocks(this.view.state, range, gap));
  }

  /** What identifies a block, wherever it moves. */
  keyOf(block: number): object {
    return this.view.state.doc.child(block);
  }

  destroy(): void {
    this.view.destroy();
  }

  /** An address on a line of its own becomes a player. In the middle of a text, it stays what it is. */
  private play(address: string): boolean {
    const { selection } = this.view.state;
    const { $from, empty } = selection;
    const isOnEmptyLine = empty && $from.depth === 1 && $from.parent.content.size === 0;
    // Below a figure is a line of its own, too. Otherwise, the second song would replace the first one.
    return (isOnEmptyLine || selection instanceof NodeSelection) && this.addPlayer(address);
  }

  private readonly dispatch = (tr: Transaction) => {
    this.view.dispatch(tr);
  };
}
