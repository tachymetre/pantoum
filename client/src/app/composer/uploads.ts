import { type EditorState, NodeSelection, Plugin, PluginKey } from 'prosemirror-state';
import { Decoration, DecorationSet, type EditorView } from 'prosemirror-view';
import type { Picture } from '../api/types';
import { positionOf, selectedBlocks } from './blocks';
import { schema } from './schema';

type Change =
  | { readonly begin: object; readonly at: number; readonly element: HTMLElement }
  | { readonly end: object };

const key = new PluginKey<DecorationSet>('uploads');

/** Shows pictures that are still on their way to the server. They are not part of the story yet. */
export const showUploads = new Plugin<DecorationSet>({
  key,
  state: {
    init: () => DecorationSet.empty,
    apply: (tr, uploads) => {
      const change = tr.getMeta(key) as Change | undefined;
      const moved = uploads.map(tr.mapping, tr.doc);
      if (!change) return moved;
      if ('end' in change) return moved.remove(find(moved, change.end));
      const { begin: id, at, element } = change;
      return moved.add(tr.doc, [Decoration.widget(at, element, { id, side: 1 })]);
    },
  },
  props: { decorations: (state) => key.getState(state) },
});

function find(uploads: DecorationSet, id: object): Decoration[] {
  return uploads.find(undefined, undefined, (spec: { id?: object }) => spec.id === id);
}

export function isUploading(state: EditorState): boolean {
  return (key.getState(state)?.find().length ?? 0) > 0;
}

/**
 * Puts a picture into the story as soon as the server has it. Until then, there is a preview in its place, and the
 * author can go on writing.
 *
 * @param gap Where to put it: above the first block is 0. Without it, this is below the cursor.
 */
export async function upload(
  view: EditorView,
  file: Blob,
  send: (file: Blob) => Promise<Picture>,
  gap = selectedBlocks(view.state).end,
): Promise<void> {
  const id = {};
  const preview = URL.createObjectURL(file);
  const at = positionOf(view.state.doc, gap);
  const begin: Change = { begin: id, at, element: makePreview(view.dom.ownerDocument, preview) };
  view.dispatch(view.state.tr.setMeta(key, begin));
  try {
    const picture = await send(file);
    if (!view.isDestroyed) insert(view, id, picture);
  } finally {
    URL.revokeObjectURL(preview);
    if (!view.isDestroyed) view.dispatch(view.state.tr.setMeta(key, { end: id }));
  }
}

function insert(view: EditorView, id: object, picture: Picture): void {
  const { tr, selection } = view.state;
  const [place] = find(key.getState(view.state) ?? DecorationSet.empty, id);
  // Somebody has deleted everything around it.
  if (!place) return;

  const above = tr.doc.resolve(place.from).nodeBefore;
  const isAboveEmpty = above?.type === schema.nodes.paragraph && above.content.size === 0;
  const from = place.from - (isAboveEmpty ? above.nodeSize : 0);
  const wasHere = selection.from >= from && selection.to <= place.from;
  const isLast = place.from === tr.doc.content.size;
  const node = schema.node('picture', { id: picture.id });
  tr.replaceWith(from, place.from, isLast ? [node, schema.node('paragraph')] : node);
  // Whoever has waited for it probably wants to change its looks now.
  if (wasHere) tr.setSelection(NodeSelection.create(tr.doc, from)).scrollIntoView();
  view.dispatch(tr.setMeta(key, { end: id }));
}

function makePreview(dom: Document, address: string): HTMLElement {
  const preview = dom.createElement('div');
  const image = dom.createElement('img');
  const text = dom.createElement('p');
  preview.className = 'uploading';
  image.src = address;
  image.alt = '';
  text.textContent = 'On its way…';
  preview.append(image, text);
  return preview;
}
