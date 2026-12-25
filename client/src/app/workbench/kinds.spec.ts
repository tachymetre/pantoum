import * as fc from 'fast-check';
import type { Box } from '../api/types';
import { COLORS } from '../document/document';
import { blank, isBlank, KINDS, nameOf, neat, problemOf } from './kinds';

const long = (length: number) => 'x'.repeat(length);
const address = (length: number) => 'https://a.example/'.padEnd(length, 'x');
const items = (count: number) => Array.from({ length: count }, (_, i) => ({ text: `${i}` }));

describe('what can be in a box', () => {
  it('is nothing at first', () => {
    for (const { kind } of KINDS) {
      const box = blank(kind);
      expect(box.kind).toBe(kind);
      expect(isBlank(box)).toBe(kind !== 'guestbook' && kind !== 'friends');
      // Whatever is empty cannot be saved, and the other way around.
      expect(problemOf(box) === null).toBe(!isBlank(box));
    }
    expect(problemOf(blank('stories'))).toBeNull();
  });

  it.each<[Box, string | null]>([
    [{ kind: 'note', text: ' \n', color: 'red' }, 'There is nothing on this note yet.'],
    [{ kind: 'note', text: 'Hi', color: 'red' }, null],
    [{ kind: 'list', items: items(20) }, null],
    [{ kind: 'list', items: items(21) }, 'Please use at most 20 lines.'],
    [{ kind: 'list', items: [{ text: long(100), href: address(500) }] }, null],
    [
      { kind: 'list', items: [{ text: long(101) }] },
      'Please use at most 100 characters in each line.',
    ],
    [
      { kind: 'list', items: [{ text: 'a', href: address(501) }] },
      'One of the web addresses is too long.',
    ],
    [{ kind: 'photos', pictures: [7] }, null],
    [{ kind: 'music', song: ' ', href: 'https://a.example' }, 'Please tell us which song this is.'],
    [{ kind: 'music', song: 'La mer' }, null],
    [{ kind: 'music', song: 'La mer', href: ' ' }, null],
    [{ kind: 'music', song: 'La mer', href: ' https://a.example ' }, null],
    [
      { kind: 'music', song: 'La mer', href: 'a.example' },
      'This does not look like a web address.',
    ],
    [
      { kind: 'music', song: 'La mer', href: 'javascript:alert(1)' },
      'This does not look like a web address.',
    ],
  ])('%j is all right, or tells why not', (box, problem) => {
    expect(problemOf(box)).toBe(problem);
  });

  it.each<[Box, Box]>([
    [{ kind: 'stories', title: ' ' }, { kind: 'stories' }],
    [
      { kind: 'friends', title: ' My crew' },
      { kind: 'friends', title: 'My crew' },
    ],
    [
      { kind: 'guestbook', title: ' Say hi :) ' },
      { kind: 'guestbook', title: 'Say hi 🙂' },
    ],
    [
      { kind: 'note', text: '\nI <3\nyou ', color: 'pink' },
      { kind: 'note', text: 'I ❤️\nyou', color: 'pink' },
    ],
    [
      {
        kind: 'list',
        title: '',
        marker: '🎬',
        items: [{ text: 'Up :D', href: 'https://a.example' }],
      },
      { kind: 'list', marker: '🎬', items: [{ text: 'Up 😄', href: 'https://a.example' }] },
    ],
    [
      { kind: 'photos', title: 'Us', pictures: [2, 1] },
      { kind: 'photos', title: 'Us', pictures: [2, 1] },
    ],
    [
      { kind: 'music', song: ' La mer ', artist: ' ', href: ' https://a.example ' },
      { kind: 'music', song: 'La mer', href: 'https://a.example' },
    ],
    [
      { kind: 'music', song: 'La mer', artist: ' Charles Trenet', href: '' },
      { kind: 'music', song: 'La mer', artist: 'Charles Trenet' },
    ],
  ])('is tidied up before it is saved: %j', (box, result) => {
    // Without fields that are there, but undefined
    expect(JSON.stringify(neat(box))).toBe(JSON.stringify(result));
  });

  it('is tidy after that', async () => {
    const text = fc.string({ maxLength: 20 });
    const kind = <Kind extends Box['kind']>(name: Kind) => fc.constant(name);
    const box: fc.Arbitrary<Box> = fc.oneof(
      fc.record({ kind: kind('stories'), title: text }),
      fc.record({ kind: kind('note'), text, color: fc.constantFrom(...COLORS) }),
      fc.record({ kind: kind('list'), title: text, items: fc.array(fc.record({ text })) }),
      fc.record({ kind: kind('music'), title: text, song: text, artist: text, href: text }),
    );
    await fc.assert(
      fc.property(box, (example) => {
        const once = neat(example);
        expect(neat(once)).toEqual(once);
        expect(isBlank(once)).toBe(isBlank(example));
      }),
    );
  });

  it('gives a box its name', () => {
    expect(nameOf({ kind: 'photos', pictures: [], title: 'Us' })).toBe('Us');
    expect(nameOf({ kind: 'music', song: 'La mer' })).toBe('Music');
    expect(nameOf({ kind: 'note', text: '', color: 'red' })).toBe('Note');
    expect(nameOf({ kind: 'photos', pictures: [], title: ' ' })).toBe('Photos');
    expect(nameOf({ kind: 'note', text: '\nMilk :)\nBread', color: 'red' })).toBe('Milk 🙂');
    expect(nameOf({ kind: 'note', text: long(40), color: 'red' })).toBe(long(40));
    const text = 'Buy batteries! Last time I had a million stars';
    expect(nameOf({ kind: 'note', text, color: 'red' })).toBe('Buy batteries! Last time I had a…');
  });
});
