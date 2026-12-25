import { EditorState } from 'prosemirror-state';
import { EditorView } from 'prosemirror-view';
import { SMILEYS } from '../document/smileys';
import { shortcuts, smileysAtTheEnd } from './rules';
import { schema, toDocument, toEditor } from './schema';

describe('shortcuts', () => {
  let view: EditorView;

  beforeEach(() => {
    const doc = toEditor({ type: 'doc', content: [] });
    const plugins = [shortcuts, smileysAtTheEnd];
    view = new EditorView(null, { state: EditorState.create({ doc, plugins }) });
  });

  afterEach(() => {
    view.destroy();
  });

  /** Types like a person, one letter after the other. */
  function type(text: string) {
    for (const letter of text) {
      const { from, to } = view.state.selection;
      const isHandled = view.someProp('handleTextInput', (handle) =>
        handle(view, from, to, letter, () => view.state.tr.insertText(letter, from, to)),
      );
      if (!isHandled) view.dispatch(view.state.tr.insertText(letter, from, to));
    }
    return view.state.doc;
  }

  it.each(Object.entries(SMILEYS))('%s becomes %s', (smiley, emoji) => {
    expect(type(`Hi ${smiley} there`).textContent).toBe(`Hi ${emoji} there`);
  });

  it('works at the beginning of a line, too', () => {
    expect(type(':) hello').textContent).toBe('🙂 hello');
  });

  it.each([
    ['Hello :D', 'Hello 😄'],
    [':)', '🙂'],
    ['http:/', 'http:/'],
    ['Hello', 'Hello'],
    ['', ''],
  ])('makes "%s" to "%s" at the end of a line', (text, result) => {
    type(text);
    const isHandled = view.someProp('handleKeyDown', (handle) =>
      handle(view, new KeyboardEvent('keydown', { key: 'Enter' })),
    );
    expect(isHandled).toBeFalsy();
    expect(view.state.doc.textContent).toBe(result);
  });

  it('waits for the end of a longer smiley', () => {
    type(':)');
    view.someProp('handleKeyDown', (handle) =>
      handle(view, new KeyboardEvent('keydown', { key: ')' })),
    );
    expect(type(') ').textContent).toBe('😆 ');
  });

  it.each(['see http://example.com now', 'f(x:) y', 'at 8:30 pm', 'a:b', '(:) x'])(
    'leaves %s alone',
    (text) => {
      expect(type(text).textContent).toBe(text);
    },
  );

  it('keeps the format of the text around a smiley', () => {
    view.dispatch(view.state.tr.addStoredMark(schema.marks.bold.create()));
    expect(toDocument(type('Hi :) you')).content).toEqual([
      {
        type: 'paragraph',
        content: [{ type: 'text', text: 'Hi 🙂 you', marks: [{ type: 'bold' }] }],
      },
    ]);
  });

  it.each([
    ['# x', { type: 'heading', attrs: { level: 2 } }],
    ['## x', { type: 'heading', attrs: { level: 2 } }],
    ['### x', { type: 'heading', attrs: { level: 3 } }],
    ['> x', { type: 'quote' }],
    ['- x', { type: 'bulletList' }],
    ['1. x', { type: 'orderedList' }],
  ])('%s starts a block as in Markdown', (text, block) => {
    const { content } = toDocument(type(text));
    expect(content).toHaveLength(1);
    expect(content[0]).toMatchObject(block);
  });

  it('turns three hyphens into a divider', () => {
    expect(toDocument(type('---x')).content).toEqual([
      { type: 'divider' },
      { type: 'paragraph', content: [{ type: 'text', text: 'x' }] },
    ]);
  });
});
