import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import * as fc from 'fast-check';
import { answer } from '../../testing/app';
import { aPicture } from '../../testing/data';
import type { Box } from '../api/types';
import { Notice } from '../ui/notice';
import type { Arrangement } from './arrangement';
import { ABOUT, Workbench } from './workbench';

const note = (text: string): Box => ({ kind: 'note', text, color: 'blue' });

describe('Workbench', () => {
  let bench: Workbench;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [Workbench, provideHttpClient(), provideHttpClientTesting()],
    });
    bench = TestBed.inject(Workbench);
    bench.start({
      boxes: { side: [note('One')], main: [{ kind: 'stories' }, note('Two')] },
      pictures: [aPicture({ id: 1 })],
    });
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const idOf = (index: number) => {
    const { side, main } = bench.arrangement();
    return [...side, ...main][index]?.id ?? -1;
  };
  const texts = () => {
    const { side, main } = bench.boxes();
    const list = (boxes: readonly Box[]) =>
      boxes.map((box) => (box.kind === 'note' ? box.text : box.kind));
    return [list(side), list(main)];
  };

  it('starts with what is there', () => {
    expect(texts()).toEqual([['One'], ['stories', 'Two']]);
    expect(bench.pictures()).toHaveLength(1);
    expect([bench.canUndo(), bench.canRedo(), bench.open()]).toEqual([false, false, null]);
    expect(new Set([ABOUT, idOf(0), idOf(1), idOf(2)]).size).toBe(4);
  });

  it('opens new boxes at the top', () => {
    bench.add('music');
    expect(texts()).toEqual([
      ['music', 'One'],
      ['stories', 'Two'],
    ]);
    expect(bench.open()).toBe(idOf(0));
  });

  it('has room for twelve boxes, but some of them make no sense twice', () => {
    expect(bench.canAdd('stories')).toBe(false);
    for (const kind of ['guestbook', 'friends'] as const) {
      expect(bench.canAdd(kind)).toBe(true);
      bench.add(kind);
      expect(bench.canAdd(kind)).toBe(false);
    }
    for (let i = 6; i <= 12; i++) {
      expect(bench.canAdd('note')).toBe(true);
      bench.add('note');
    }
    expect(bench.isFull()).toBe(true);
    expect(bench.canAdd('note')).toBe(false);
  });

  it('takes a word as one step, but every button as another one', () => {
    const id = idOf(0);
    bench.edit(id);
    for (const text of ['O', 'On', 'Onl', 'Only']) bench.change(id, { text }, true);
    bench.change(id, { color: 'red' });
    bench.change(id, { text: 'Only you' }, true);
    const steps: unknown[] = [];
    while (bench.canUndo()) {
      bench.undo();
      steps.push(bench.boxes().side[0]);
    }
    expect(steps).toEqual([
      { kind: 'note', text: 'Only', color: 'red' },
      note('Only'),
      note('One'),
    ]);
  });

  it('begins a new step when somebody comes back to a field', () => {
    const id = idOf(0);
    bench.edit(id);
    bench.change(id, { text: 'A' }, true);
    bench.edit(null);
    bench.edit(id);
    bench.change(id, { text: 'AB' }, true);
    bench.undo();
    expect(texts()[0]).toEqual(['A']);
    // The field would still say something else.
    expect(bench.open()).toBeNull();
  });

  it('can go back to every step, and forward again', async () => {
    const action = fc.record({
      what: fc.constantFrom('add', 'remove', 'move', 'step', 'cross', 'undo', 'redo'),
      box: fc.nat(20),
      gap: fc.nat(3),
      isMain: fc.boolean(),
    });
    await fc.assert(
      fc.property(fc.array(action, { maxLength: 15 }), (actions) => {
        bench.start({ boxes: { side: [note('One')], main: [{ kind: 'stories' }] }, pictures: [] });
        const history: Arrangement[] = [bench.arrangement()];
        let now = 0;
        for (const { what, box, gap, isMain } of actions) {
          const { side, main } = bench.arrangement();
          const all = [...side, ...main];
          const id = all[box % all.length]?.id;
          const column = isMain ? 'main' : 'side';
          if (what === 'undo') {
            bench.undo();
            now = Math.max(0, now - 1);
          } else if (what === 'redo') {
            bench.redo();
            now = Math.min(history.length - 1, now + 1);
          } else {
            const before = bench.arrangement();
            if (what === 'add') bench.add('note');
            else if (id === undefined) continue;
            else if (what === 'remove') bench.remove(id);
            else if (what === 'move') {
              bench.move(id, { column, gap: Math.min(gap, before[column].length) });
            } else if (what === 'step') bench.step(id, isMain ? 1 : -1);
            else bench.cross(id, column);
            if (bench.arrangement() !== before) {
              history.splice(now + 1, Infinity, bench.arrangement());
              now++;
            }
          }
          expect(bench.arrangement()).toBe(history[now]);
          expect([bench.canUndo(), bench.canRedo()]).toEqual([now > 0, now < history.length - 1]);
        }
      }),
    );
  });

  it('lets go of the form when its box is gone', () => {
    bench.edit(idOf(0));
    bench.remove(idOf(2));
    expect(bench.open()).toBe(idOf(0));
    bench.remove(idOf(0));
    expect(bench.open()).toBeNull();
  });

  it('keeps the form of the card at the top, because that does not depend on any step', () => {
    bench.add('note');
    bench.edit(ABOUT);
    bench.undo();
    expect(bench.open()).toBe(ABOUT);
  });

  it('shows the first box that is not complete', () => {
    expect(bench.check()).toBe(true);
    bench.add('music');
    bench.add('list');
    bench.edit(null);
    expect(bench.check()).toBe(false);
    expect(bench.open()).toBe(idOf(0));
    expect(bench.problem()).toBe('There is nothing on this list yet.');
    bench.change(idOf(0), { items: [{ text: 'A' }] }, true);
    expect(bench.problem()).toBeNull();
    expect(bench.check()).toBe(false);
    expect(bench.open()).toBe(idOf(1));
  });

  describe('with a song', () => {
    const [VIDEO, OTHER] = ['https://youtu.be/dQw4w9WgXcQ', 'https://youtu.be/9bZkp7q19f0'];
    const songs = () =>
      bench.boxes().side.map((box) => (box.kind === 'music' ? [box.song, box.artist] : []));
    const enter = (href: string) => {
      bench.change(idOf(0), { href }, true);
      return bench.nameSong(idOf(0));
    };
    const answerWith = (title: string, artist: string | null, video = 'dQw4w9WgXcQ') =>
      answer(`GET recordings/youtube/${video}`, { title, artist });

    beforeEach(() => {
      bench.start({ boxes: { side: [], main: [] }, pictures: [] });
      bench.add('music');
    });

    it('fills in its name, together with the address', async () => {
      const done = enter(VIDEO);
      await answerWith('Rain', 'Somebody');
      await done;
      expect(songs()).toEqual([['Rain', 'Somebody']]);
      bench.undo();
      expect(bench.arrangement().side[0]?.box).toEqual({ kind: 'music', song: '' });
      bench.redo();
      expect(songs()).toEqual([['Rain', 'Somebody']]);
    });

    it('is complete as soon as it has a name', async () => {
      const done = enter(VIDEO);
      expect(bench.check()).toBe(false);
      expect(bench.problem()).toBe('Please tell us which song this is.');
      await answerWith('Rain', null);
      await done;
      expect(bench.problem()).toBeNull();
      expect(bench.check()).toBe(true);
    });

    it('needs no name if somebody has written one', async () => {
      bench.change(idOf(0), { song: 'Ours' }, true);
      await enter(VIDEO);
      bench.change(idOf(0), { song: '' }, true);
      bench.change(idOf(0), { artist: 'Us' }, true);
      await enter(OTHER);
      expect(songs()).toEqual([['', 'Us']]);
    });

    it('does not mind if somebody is faster', async () => {
      const done = enter(VIDEO);
      bench.change(idOf(0), { song: 'Ou' }, true);
      await answerWith('Rain', 'Somebody');
      await done;
      expect(songs()).toEqual([['Ou', undefined]]);
    });

    it('takes the name of the latest address', async () => {
      const [first, second] = [enter(VIDEO), enter(OTHER)];
      await answerWith('Sun', null, '9bZkp7q19f0');
      await answerWith('Rain', 'Somebody');
      await Promise.all([first, second]);
      expect(songs()).toEqual([['Sun', undefined]]);
      // Now that one has a name, but nobody has typed it.
      const third = enter(VIDEO);
      await answerWith('Rain', 'Somebody');
      await third;
      expect(songs()).toEqual([['Rain', 'Somebody']]);
      bench.change(idOf(0), { artist: 'Us' }, true);
      await enter(OTHER);
      expect(songs()).toEqual([['Rain', 'Us']]);
    });

    it('may be gone before anybody knows its name', async () => {
      const done = enter(VIDEO);
      bench.remove(idOf(0));
      await answerWith('Rain', 'Somebody');
      await done;
      expect(songs()).toEqual([]);
    });

    it('can come from anywhere, but only some places tell its name', async () => {
      await enter('https://example.com/song.mp3');
      const done = enter(VIDEO);
      await answer('GET recordings/youtube/dQw4w9WgXcQ', null, 502);
      await done;
      expect(songs()).toEqual([['', undefined]]);
      bench.add('note');
      await bench.nameSong(idOf(0));
    });
  });

  describe('with photos', () => {
    const file = (name: string) => new File(['x'], name, { type: 'image/gif' });
    const picturesOf = (index: number) => {
      const { side, main } = bench.arrangement();
      const box = [...side, ...main][index]?.box;
      return box?.kind === 'photos' ? box.pictures : null;
    };

    it('hangs them up as they arrive', async () => {
      bench.add('photos');
      const done = bench.addPhotos(idOf(0), [file('a.gif'), file('b.gif')]);
      expect(bench.isUploading()).toBe(true);
      const api = TestBed.inject(HttpTestingController);
      const [first, second] = await vi.waitFor(() => {
        const sent = api.match('/api/v1/pictures');
        expect(sent).toHaveLength(2);
        return sent;
      });
      second?.flush(aPicture({ id: 8 }), { status: 201, statusText: 'Created' });
      first?.flush(aPicture({ id: 9 }), { status: 201, statusText: 'Created' });
      await done;
      expect(picturesOf(0)).toEqual([8, 9]);
      expect(bench.pictures().map(({ id }) => id)).toEqual([1, 8, 9]);
      expect(bench.isUploading()).toBe(false);
    });

    it('does not mind if the box is gone in the meantime', async () => {
      bench.add('photos');
      const done = bench.addPhotos(idOf(0), [file('a.gif')]);
      bench.remove(idOf(0));
      await answer('POST pictures', aPicture({ id: 8 }), 201);
      await done;
      expect(texts()).toEqual([['One'], ['stories', 'Two']]);
      expect(TestBed.inject(Notice).message()).toBe('');
    });

    it('has room for twelve of them', async () => {
      bench.add('photos');
      const pictures = Array.from({ length: 12 }, (_, i) => i + 1);
      bench.change(idOf(0), { pictures });
      const done = bench.addPhotos(idOf(0), [file('a.gif')]);
      await answer('POST pictures', aPicture({ id: 13 }), 201);
      await done;
      expect(picturesOf(0)).toEqual(pictures);
      expect(TestBed.inject(Notice).message()).toBe('There is only room for 12 photos.');
    });

    it('says what is wrong with a file', async () => {
      const notice = TestBed.inject(Notice);
      bench.add('photos');
      await bench.addPhotos(idOf(0), [new File(['x'], 'a.txt', { type: 'text/plain' })]);
      expect(notice.message()).toMatch(/^Pantoum only knows pictures as/);
      const done = bench.addPhotos(idOf(0), [file('a.gif')]);
      await answer('POST pictures', null, 502);
      await done;
      expect(notice.message()).toMatch(/^Pantoum cannot be reached/);
      expect([picturesOf(0), bench.isUploading()]).toEqual([[], false]);
    });
  });
});
