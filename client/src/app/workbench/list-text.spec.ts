import * as fc from 'fast-check';
import { isWebAddress } from '../document/elements';
import { itemsOf, textOf } from './list-text';

describe('a list as text', () => {
  it('has one item in each line, and some of them are links', () => {
    const text = `
      Amélie   https://example.com/amelie
      Spirited Away

      https://www.example.org/totoro/
      mailto:me@example.com
      https://example.com is not at the end
    `;
    expect(itemsOf(text)).toEqual([
      { text: 'Amélie', href: 'https://example.com/amelie' },
      { text: 'Spirited Away' },
      { text: 'example.org/totoro', href: 'https://www.example.org/totoro/' },
      { text: 'me@example.com', href: 'mailto:me@example.com' },
      { text: 'https://example.com is not at the end' },
    ]);
  });

  it('is empty without any words', () => {
    expect(itemsOf(' \n\t\n')).toEqual([]);
    expect(textOf([])).toBe('');
  });

  it('looks the way it was typed', () => {
    const text =
      'Amélie https://example.com/amelie\nSpirited Away\nhttps://www.example.org/totoro/';
    expect(textOf(itemsOf(text))).toBe(text);
  });

  it('gives long addresses a short name, but no broken one', () => {
    const [item] = itemsOf(`https://example.com/${'🎬'.repeat(120)}`);
    expect(Array.from(item?.text ?? '')).toHaveLength(100);
    expect(item?.text).toMatch(/🎬$/u);
    // Nothing would be left of this one.
    expect(itemsOf('https://www.')).toEqual([{ text: 'https://www.', href: 'https://www.' }]);
  });

  it('is the same list again after a round trip', async () => {
    const word = fc.oneof(
      fc.string({ maxLength: 12 }),
      fc.webUrl(),
      fc.constantFrom('https://', 'javascript:alert(1)', 'http://a b', '  ', '\n'),
    );
    await fc.assert(
      fc.property(fc.array(word, { maxLength: 12 }), (words) => {
        const items = itemsOf(words.join(' '));
        expect(itemsOf(textOf(items))).toEqual(items);
        for (const { text, href } of items) {
          expect(text.trim()).toBe(text);
          expect(text).not.toBe('');
          if (href !== undefined) expect(isWebAddress(href)).toBe(true);
        }
      }),
    );
  });
});
