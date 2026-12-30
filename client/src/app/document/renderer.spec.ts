import everything from '../../../../server/tests/fixtures/everything.json';
import { aPicture } from '../../testing/data';
import type { Picture } from '../api/types';
import type { Inline, StoryDocument } from './document';
import { Renderer } from './renderer';

describe('Renderer', () => {
  it('shows players, too, if what makes them is there', () => {
    const makePlayer = vi.fn((dom: Document) => dom.createElement('figure'));
    const host = document.createElement('div');
    const story = everything as StoryDocument;
    host.append(new Renderer(document, makePlayer).render(story));
    expect(host.querySelectorAll('figure')).toHaveLength(2);
    expect(makePlayer).toHaveBeenCalledWith(document, {
      source: 'youtube/dQw4w9WgXcQ',
      start: 42,
      look: 'television',
      tilt: 2,
      width: 80,
      align: 'right',
      title: 'Never Gonna Give You Up',
      artist: 'Rick Astley',
    });
  });

  function render(story: StoryDocument, ...pictures: Picture[]): string {
    const host = document.createElement('div');
    host.append(new Renderer(document).render(story, pictures));
    return host.innerHTML;
  }
  const line = (...content: Inline[]) =>
    render({ type: 'doc', content: [{ type: 'paragraph', content }] });

  it('shows everything that the server allows', () => {
    expect(render(everything as StoryDocument)).toBe(
      [
        '<h2 class="center"><span class="rainbow">Everything </span>at once</h2>',
        '<p>Plain, <strong>bold</strong>, <strong><em><u><s>all of it</s></u></em></strong>, ',
        '<span class="ink red">red</span>, <span class="huge">huge</span><br>',
        '<mark class="marker yellow">marked <strong>and bold</strong></mark> and ',
        '<a href="https://example.com/?a=1&amp;b=2#c" rel="nofollow ugc">a link</a>. Tiếng Việt 🦊</p>',
        '<blockquote class="right has-stickers">Writing is a passion',
        '<span class="sticker" aria-hidden="true" style="left: 90%; top: 20%; --size: 96; rotate: -12deg">🦄</span>',
        '<span class="sticker" aria-hidden="true" style="left: 5%; top: 100%; --size: 40; rotate: 8deg">❤️</span>',
        '</blockquote>',
        '<ul><li><p>One</p><ol><li><p>Inside</p></li></ol></li><li><p>Two</p></li></ul>',
        '<hr class="stars"><hr><p></p>',
      ].join(''),
    );
  });

  describe('shows pictures', () => {
    const story: StoryDocument = {
      type: 'doc',
      content: [
        {
          type: 'picture',
          attrs: {
            id: 3,
            frame: 'polaroid',
            tilt: -4,
            width: 60,
            align: 'left',
            caption: '<Desk>',
            alt: 'A desk',
          },
        },
        { type: 'paragraph' },
        { type: 'picture', attrs: { id: 4 } },
      ],
    };
    const [first, , second] = (() => {
      const host = document.createElement('div');
      host.innerHTML = render(
        story,
        aPicture({ id: 3 }),
        aPicture({ id: 4, src: '/party.gif', srcset: undefined, still: '/still.webp' }),
      );
      return [...host.children] as HTMLElement[];
    })();

    it('with the looks that their author wants', () => {
      expect(first?.className).toBe('picture polaroid left');
      expect(first?.getAttribute('style')).toBe('--width: 60%; --tilt: -4deg');
      expect(first?.querySelector('figcaption')?.textContent).toBe('<Desk>');
      expect(first?.querySelector('img')?.alt).toBe('A desk');
    });

    it('in the size that the screen needs, without moving the text when they arrive', () => {
      const image = first?.querySelector('img');
      expect(image?.srcset).toContain('/480.webp 480w');
      expect(image?.sizes).toBe('(max-width: 48rem) 60vw, 384px');
      expect([image?.width, image?.height]).toEqual([1200, 800]);
    });

    it('at once when they are at the top, and later when they are not', () => {
      const [urgent, lazy] = [first, second].map((figure) => figure?.querySelector('img'));
      expect(urgent?.getAttribute('loading')).toBe('eager');
      expect(urgent?.getAttribute('fetchpriority')).toBe('high');
      expect(lazy?.getAttribute('loading')).toBe('lazy');
      expect(lazy?.hasAttribute('fetchpriority')).toBe(false);
    });

    it('and does not move them if nobody wants that', () => {
      const still = second?.querySelector('picture > source');
      expect(still?.getAttribute('media')).toBe('(prefers-reduced-motion: reduce)');
      expect(still?.getAttribute('srcset')).toBe('/still.webp');
      expect(second?.querySelector('picture > img')?.getAttribute('src')).toBe('/party.gif');
    });

    it('but only if there is one', () => {
      expect(render(story)).toBe('<p></p>');
    });
  });

  it('puts stickers on lists into the last item, because nothing else may be there', () => {
    const sticker = { emoji: '🦄', x: 50, y: 50, size: 64, tilt: 0 };
    const item = { type: 'listItem', content: [{ type: 'paragraph' }] } as const;
    const list = {
      type: 'bulletList',
      attrs: { stickers: [sticker] },
      content: [item, item],
    } as const;
    expect(render({ type: 'doc', content: [list] })).toMatch(
      /^<ul class="has-stickers"><li><p><\/p><\/li><li><p><\/p><span class="sticker"[^>]*>🦄<\/span><\/li><\/ul>$/,
    );
  });

  it('shows text as text', () => {
    expect(line({ type: 'text', text: '<script>alert(1)</script>' })).toBe(
      '<p>&lt;script&gt;alert(1)&lt;/script&gt;</p>',
    );
  });

  it('does not link to scripts, even if one got past the server', () => {
    const attrs = { href: 'javascript:alert(1)' };
    expect(line({ type: 'text', text: 'Hi', marks: [{ type: 'link', attrs }] })).toBe(
      '<p><a>Hi</a></p>',
    );
  });

  it('opens a format again only when the text around it differs', () => {
    const bold = { type: 'bold' } as const;
    const italic = { type: 'italic' } as const;
    expect(
      line(
        { type: 'text', text: 'a', marks: [bold] },
        { type: 'text', text: 'b', marks: [bold, italic] },
        { type: 'text', text: 'c', marks: [italic] },
        { type: 'text', text: 'd' },
        { type: 'text', text: 'e', marks: [bold] },
      ),
    ).toBe('<p><strong>a<em>b</em></strong><em>c</em>d<strong>e</strong></p>');
  });
});
