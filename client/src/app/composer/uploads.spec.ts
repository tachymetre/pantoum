import { EditorState, NodeSelection, TextSelection } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { aPicture, aStory } from '../../testing/data';
import type { Picture } from '../api/types';
import { toDocument, toEditor } from './schema';
import { isUploading, showUploads, upload } from './uploads';

describe('uploads', () => {
  let view: EditorView;
  let arrive: (picture: Picture) => void;
  let fail: (error: Error) => void;
  const send = () =>
    new Promise<Picture>((resolve, reject) => {
      arrive = resolve;
      fail = reject;
    });
  const revoke = vi.fn();
  const file = new File(['…'], 'desk.jpg', { type: 'image/jpeg' });

  beforeEach(() => {
    // jsdom has no layout, but the editor wants to scroll to the picture.
    Range.prototype.getClientRects = () => [] as unknown as DOMRectList;
    Element.prototype.getClientRects = () => [new DOMRect()] as unknown as DOMRectList;
    URL.createObjectURL = () => 'blob:preview';
    URL.revokeObjectURL = revoke;
  });
  afterEach(() => {
    view.destroy();
  });

  function open(...paragraphs: string[]) {
    const story =
      paragraphs.length > 0 ? aStory(...paragraphs) : ({ type: 'doc', content: [] } as const);
    view = new EditorView(null, {
      state: EditorState.create({ doc: toEditor(story), plugins: [showUploads] }),
    });
  }
  const blocks = () =>
    toDocument(view.state.doc).content.map((block) =>
      block.type === 'picture'
        ? block.attrs.id
        : block.type === 'paragraph'
          ? block.content?.[0] && 'text' in block.content[0]
            ? block.content[0].text
            : ''
          : block.type,
    );

  it('show a preview until the picture is there', async () => {
    open('one', 'two');
    const done = upload(view, file, send, 1);
    expect(isUploading(view.state)).toBe(true);
    expect(view.dom.children[1]?.querySelector('img')?.src).toBe('blob:preview');
    expect(blocks()).toEqual(['one', 'two']);

    arrive(aPicture({ id: 9 }));
    await done;
    expect(blocks()).toEqual(['one', 9, 'two']);
    expect(isUploading(view.state)).toBe(false);
    expect(view.dom.querySelector('.uploading')).toBeNull();
    expect(revoke).toHaveBeenCalledWith('blob:preview');
  });

  it('take the place of an empty line, select the picture, and leave a line below', async () => {
    open();
    const done = upload(view, file, send);
    arrive(aPicture({ id: 9 }));
    await done;
    expect(blocks()).toEqual([9, '']);
    expect(view.state.selection).toBeInstanceOf(NodeSelection);
  });

  it('do not disturb somebody who goes on writing', async () => {
    open('one', 'two');
    const done = upload(view, file, send, 1);
    const { tr } = view.state;
    view.dispatch(
      tr.setSelection(TextSelection.atEnd(tr.doc)).insertText('!').insertText('zero ', 1),
    );
    arrive(aPicture({ id: 9 }));
    await done;
    expect(blocks()).toEqual(['zero one', 9, 'two!']);
    expect(view.state.selection).toBeInstanceOf(TextSelection);
  });

  it('leave nothing behind when they fail', async () => {
    open('one');
    const done = upload(view, file, send);
    fail(new Error('No connection'));
    await expect(done).rejects.toThrow('No connection');
    expect(blocks()).toEqual(['one']);
    expect(isUploading(view.state)).toBe(false);
  });

  it('do not come back after everything was deleted', async () => {
    open('one', 'two', 'three');
    const done = upload(view, file, send, 1);
    view.dispatch(view.state.tr.delete(0, view.state.doc.content.size));
    arrive(aPicture({ id: 9 }));
    await done;
    expect(blocks()).toEqual(['']);
  });
});
