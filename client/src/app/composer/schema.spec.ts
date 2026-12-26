import { DOMParser, DOMSerializer } from 'prosemirror-model';
import everything from '../../../../server/tests/fixtures/everything.json';
import type { StoryDocument } from '../document/document';
import { Renderer } from '../document/renderer';
import { schema, toDocument, toEditor } from './schema';

const story = everything as StoryDocument;

describe('the schema of the editor', () => {
  it('knows everything that the server allows, and gives it back unchanged', () => {
    expect(toDocument(toEditor(story))).toEqual(story);
  });

  it('always has a place to write', () => {
    expect(toDocument(toEditor({ type: 'doc', content: [] }))).toEqual({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });
  });

  it('looks the same as the page of the story', () => {
    const html = (node: Node) => {
      const host = document.createElement('div');
      host.append(node);
      return host.innerHTML.replaceAll(' rel="nofollow ugc"', '');
    };
    // Figures are not in here, because the editor and the page build them with the same functions. And stickers are on a
    // layer of their own while somebody is writing.
    const text = JSON.parse(
      JSON.stringify({
        ...story,
        content: story.content.filter(({ type }) => type !== 'picture' && type !== 'player'),
      }),
      (key, value: unknown) => (key === 'stickers' ? undefined : value),
    ) as StoryDocument;
    const editor = DOMSerializer.fromSchema(schema).serializeFragment(toEditor(text).content);
    expect(html(editor)).toBe(html(new Renderer(document).render(text)));
  });

  it('gets everything back when it is copied and pasted', () => {
    const copy = document.createElement('div');
    copy.append(DOMSerializer.fromSchema(schema).serializeFragment(toEditor(story).content));
    expect(toDocument(DOMParser.fromSchema(schema).parse(copy))).toEqual(story);
  });

  describe('makes the best of what is pasted from elsewhere', () => {
    function paste(html: string) {
      const page = new window.DOMParser().parseFromString(html, 'text/html');
      return toDocument(DOMParser.fromSchema(schema).parse(page.body)).content;
    }
    const text = (text: string, ...marks: object[]) => ({
      type: 'text',
      text,
      ...(marks.length > 0 && { marks }),
    });
    const paragraph = (...content: object[]) => ({ type: 'paragraph', content });

    it('from other websites', () => {
      expect(
        paste(`
          <h1>Title</h1><h5>Detail</h5>
          <div style="text-align: center">Some <b>bold</b> and <i style="color:red">leaning</i> text</div>
          <blockquote><p>One</p><p>Two</p></blockquote>
          <p style="text-align: right"><a href="https://example.com/" onclick="alert(1)">link</a></p>
        `),
      ).toEqual([
        { type: 'heading', attrs: { level: 2 }, content: [text('Title')] },
        { type: 'heading', attrs: { level: 3 }, content: [text('Detail')] },
        paragraph(
          text('Some '),
          text('bold', { type: 'bold' }),
          text(' and '),
          text('leaning', { type: 'italic' }),
          text(' text'),
        ),
        { type: 'quote', content: [text('One')] },
        { type: 'quote', content: [text('Two')] },
        {
          type: 'paragraph',
          attrs: { align: 'right' },
          content: [text('link', { type: 'link', attrs: { href: 'https://example.com/' } })],
        },
      ]);
    });

    it('from Google Docs', () => {
      expect(
        paste(
          '<b style="font-weight:normal;"><p><span style="font-weight:400">a </span><span style="font-weight:700">b</span></p></b>',
        ),
      ).toEqual([paragraph(text('a '), text('b', { type: 'bold' }))]);
    });

    it('from pages with videos', () => {
      expect(
        paste(`
          <p>Look!</p>
          <iframe src="https://www.youtube.com/embed/dQw4w9WgXcQ?start=42"></iframe>
          <iframe src="//open.spotify.com/embed/album/4uLU6hMCjMI75M1A2tKUQC"></iframe>
        `),
      ).toEqual([
        paragraph(text('Look!')),
        {
          type: 'player',
          attrs: { source: 'youtube/dQw4w9WgXcQ', start: 42, look: 'television' },
        },
        {
          type: 'player',
          attrs: { source: 'spotify/album/4uLU6hMCjMI75M1A2tKUQC', look: 'turntable', width: 70 },
        },
      ]);
    });

    it('and leaves out what is not good for anybody', () => {
      expect(
        paste(
          '<script>alert(1)</script><style>p{}</style><p><a href="javascript:alert(1)">Hi</a><img src=x onerror=alert(1)></p><iframe src="https://example.com"></iframe>',
        ),
      ).toEqual([paragraph(text('Hi'))]);
    });
  });
});
