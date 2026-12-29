import { type Command, EditorState, TextSelection } from 'prosemirror-state';
import type { StoryDocument } from '../document/document';
import {
  clearFormats,
  completeAddress,
  formatsOf,
  resetBlock,
  setAlign,
  setBlock,
  setLink,
  setMark,
  toggle,
  toggleList,
} from './formats';
import { schema, toDocument, toEditor } from './schema';

const story = (...content: StoryDocument['content']): StoryDocument => ({ type: 'doc', content });

/** Marks what is selected with [ and ], or the cursor with |. */
function typed(text: string, type: 'paragraph' | 'quote' = 'paragraph'): EditorState {
  const from = text.search(/[[|]/);
  const clean = text.replace(/[[\]|]/g, '');
  const to = text.includes(']') ? text.indexOf(']') - 1 : from;
  const content = clean ? ([{ type: 'text', text: clean }] as const) : undefined;
  const doc = toEditor(story({ type, content }));
  return EditorState.create({
    doc,
    selection: TextSelection.create(doc, from + 1, to + 1),
  });
}

function run(state: EditorState, ...commands: Command[]): EditorState {
  return commands.reduce((state, command) => {
    let next = state;
    command(state, (tr) => (next = state.apply(tr)));
    return next;
  }, state);
}

const lineOf = (state: EditorState) => {
  const [block] = toDocument(state.doc).content;
  return block && 'content' in block ? block.content : undefined;
};

describe('formats', () => {
  it('are put on the selected text', () => {
    const state = run(typed('a [cool] text'), setMark('effect', { effect: 'glow' }));
    expect(lineOf(state)).toEqual([
      { type: 'text', text: 'a ' },
      { type: 'text', text: 'cool', marks: [{ type: 'effect', attrs: { effect: 'glow' } }] },
      { type: 'text', text: ' text' },
    ]);
    expect(formatsOf(state)).toMatchObject({ effect: 'glow', bold: false, block: 'paragraph' });
  });

  it('replace others of their kind', () => {
    const red = setMark('color', { color: 'red' });
    const state = run(typed('[text]'), red, setMark('color', { color: 'blue' }));
    expect(lineOf(state)).toEqual([
      { type: 'text', text: 'text', marks: [{ type: 'color', attrs: { color: 'blue' } }] },
    ]);
    expect(lineOf(run(state, setMark('color', null)))).toEqual([{ type: 'text', text: 'text' }]);
  });

  it('wait for the next letters when nothing is selected', () => {
    let state = run(typed('a |'), setMark('size', { size: 'huge' }), toggle('bold'));
    expect(formatsOf(state)).toMatchObject({ size: 'huge', bold: true });
    state = state.apply(state.tr.insertText('b'));
    expect(lineOf(state)).toEqual([
      { type: 'text', text: 'a ' },
      {
        type: 'text',
        text: 'b',
        marks: [{ type: 'size', attrs: { size: 'huge' } }, { type: 'bold' }],
      },
    ]);
  });

  it('are only on if they are on everywhere', () => {
    const state = run(typed('[ab] c'), toggle('bold'), setMark('color', { color: 'red' }));
    const all = state.apply(state.tr.setSelection(TextSelection.create(state.doc, 1, 5)));
    expect(formatsOf(state)).toMatchObject({ bold: true, color: 'red' });
    expect(formatsOf(all)).toMatchObject({ bold: false, color: undefined });
  });

  it('can all be removed, but links stay', () => {
    const state = run(
      typed('[text]'),
      toggle('bold'),
      setMark('highlight', { color: 'pink', look: 'box' }),
      setLink('example.com'),
      clearFormats,
    );
    expect(lineOf(state)).toEqual([
      {
        type: 'text',
        text: 'text',
        marks: [{ type: 'link', attrs: { href: 'https://example.com/' } }],
      },
    ]);
  });
});

describe('links', () => {
  it.each([
    ['example.com', 'https://example.com/'],
    [' http://example.com/a b?c=ü ', 'http://example.com/a%20b?c=%C3%BC'],
    ['münchen.de', 'https://xn--mnchen-3ya.de/'],
    ['me@example.com', 'mailto:me@example.com'],
    ['mailto:me@example.com', 'mailto:me@example.com'],
    ['localhost:4000/post/1', 'https://localhost:4000/post/1'],
    ['', ''],
    ['hello', null],
    ['hello world', null],
    ['javascript:alert(1)', null],
    ['data:text/html,hi', null],
    ['https://', null],
  ])('completeAddress(%j) is %j', (text, address) => {
    expect(completeAddress(text)).toBe(address);
  });

  it('can be changed and removed from inside', () => {
    const linked = run(typed('a [link] here'), setLink('one.com'));
    const inside = linked.apply(linked.tr.setSelection(TextSelection.create(linked.doc, 5)));
    expect(formatsOf(inside).link).toBe('https://one.com/');

    const changed = run(inside, setLink('two.com'));
    expect(lineOf(changed)?.[1]).toEqual({
      type: 'text',
      text: 'link',
      marks: [{ type: 'link', attrs: { href: 'https://two.com/' } }],
    });
    expect(lineOf(run(changed, setLink('')))).toEqual([{ type: 'text', text: 'a link here' }]);
  });

  it('write their address if nothing is selected', () => {
    expect(lineOf(run(typed('see |'), setLink('example.com')))?.[1]).toMatchObject({
      text: 'example.com',
    });
  });

  it('refuse nonsense', () => {
    expect(setLink('hello')(typed('[a]'))).toBe(false);
  });
});

describe('kinds of blocks', () => {
  const typeOf = (state: EditorState) => toDocument(state.doc).content[0];

  it('can be changed, and keep their alignment', () => {
    const state = run(typed('ti|tle'), setAlign('center'), setBlock('heading2'));
    expect(typeOf(state)).toEqual({
      type: 'heading',
      attrs: { level: 2, align: 'center' },
      content: [{ type: 'text', text: 'title' }],
    });
    expect(formatsOf(state)).toMatchObject({ block: 'heading2', align: 'center' });
    expect(typeOf(run(state, setBlock('paragraph'), setAlign(null)))).toEqual({
      type: 'paragraph',
      content: [{ type: 'text', text: 'title' }],
    });
  });

  it('become lists and back', () => {
    const list = run(typed('it|em', 'quote'), toggleList('bulletList'));
    expect(typeOf(list)).toEqual({
      type: 'bulletList',
      content: [
        {
          type: 'listItem',
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'item' }] }],
        },
      ],
    });
    expect(formatsOf(list).list).toBe('bulletList');
    expect(setBlock('quote')(list)).toBe(false);
    expect(typeOf(run(list, toggleList('orderedList')))?.type).toBe('orderedList');
    expect(typeOf(run(list, toggleList('bulletList')))?.type).toBe('paragraph');
  });

  it('go back to normal with the backspace key', () => {
    expect(typeOf(run(typed('|text', 'quote'), resetBlock))?.type).toBe('paragraph');
    expect(resetBlock(typed('t|ext', 'quote'))).toBe(false);
    expect(resetBlock(typed('|text'))).toBe(false);
  });

  it('do not offer what the server would refuse', () => {
    expect(Object.keys(schema.nodes).sort()).toEqual([
      'break',
      'bulletList',
      'divider',
      'doc',
      'heading',
      'listItem',
      'orderedList',
      'paragraph',
      'picture',
      'player',
      'quote',
      'text',
    ]);
  });
});
