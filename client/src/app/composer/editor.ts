import { computed, signal } from '@angular/core';
import { baseKeymap, chainCommands } from 'prosemirror-commands';
import { dropCursor } from 'prosemirror-dropcursor';
import { gapCursor } from 'prosemirror-gapcursor';
import { history, redo, undo } from 'prosemirror-history';
import { keymap } from 'prosemirror-keymap';
import { liftListItem, sinkListItem, splitListItem } from 'prosemirror-schema-list';
import { type Command, EditorState, Plugin, PluginKey, type Transaction } from 'prosemirror-state';
import { Decoration, DecorationSet, EditorView } from 'prosemirror-view';
import type { StoryDocument } from '../document/document';
import { type BlockRange, moveBlocks, moveSelected, positionOf, selectedBlocks } from './blocks';
import { formatsOf, resetBlock, setBlock, toggle } from './formats';
import { shortcuts } from './rules';
import { schema, toDocument, toEditor } from './schema';

const { listItem, paragraph } = schema.nodes;

const insertBreak: Command = ({ tr }, dispatch) => {
  dispatch?.(tr.replaceSelectionWith(schema.node('break')).scrollIntoView());
  return true;
};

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
  Enter: splitListItem(listItem),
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

/** The text of a story, while somebody is writing it. This is all that the rest of the app sees of ProseMirror. */
export class Editor {
  private readonly view: EditorView;
  private readonly current;

  /** Changes with every letter and every move of the cursor. */
  readonly formats;
  readonly blocks;

  constructor(
    element: HTMLElement,
    document: StoryDocument,
    options: {
      readonly label: string;
      readonly placeholder: string;
      readonly onChange: () => void;
    },
  ) {
    const state = EditorState.create({
      doc: toEditor(document),
      plugins: [
        shortcuts,
        keymap(keys),
        keymap(baseKeymap),
        history(),
        dropCursor({ class: 'drop-cursor', width: 3, color: false }),
        gapCursor(),
        placeholder(options.placeholder),
        showLifted,
      ],
    });
    this.current = signal(state);
    this.formats = computed(() => formatsOf(this.current()));
    this.blocks = computed(() => ({
      count: this.current().doc.childCount,
      selected: selectedBlocks(this.current()),
    }));
    this.view = new EditorView(
      { mount: element },
      {
        state,
        attributes: {
          role: 'textbox',
          'aria-multiline': 'true',
          'aria-label': options.label,
        },
        handleDOMEvents: {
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

  document(): StoryDocument {
    return toDocument(this.view.state.doc);
  }

  /** Puts another text into the editor. */
  replace(document: StoryDocument): void {
    const { doc, tr } = this.view.state;
    this.view.dispatch(tr.replaceWith(0, doc.content.size, toEditor(document).content));
  }

  /** Does something to the text, and lets the author go on writing. */
  run(command: Command): boolean {
    const isDone = command(this.view.state, this.dispatch, this.view);
    this.view.focus();
    return isDone;
  }

  /** Whether a command would do anything here. */
  can(command: Command): boolean {
    return command(this.current());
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

  private readonly dispatch = (tr: Transaction) => {
    this.view.dispatch(tr);
  };
}
