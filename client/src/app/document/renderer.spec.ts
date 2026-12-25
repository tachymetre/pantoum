import everything from '../../../../server/tests/fixtures/everything.json';
import type { Inline, StoryDocument } from './document';
import { Renderer } from './renderer';

describe('Renderer', () => {
  function render(story: StoryDocument): string {
    const host = document.createElement('div');
    host.append(new Renderer(document).render(story));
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
        '<blockquote class="right">Writing is a passion</blockquote>',
        '<ul><li><p>One</p><ol><li><p>Inside</p></li></ol></li><li><p>Two</p></li></ul>',
        '<hr class="stars"><hr><p></p>',
      ].join(''),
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
