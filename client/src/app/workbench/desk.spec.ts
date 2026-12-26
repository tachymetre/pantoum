import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, provideApp } from '../../testing/app';
import { aPicture, aProfile } from '../../testing/data';
import type { Box, Boxes } from '../api/types';
import { Desk } from './desk';
import { Workbench } from './workbench';

const note = (text: string): Box => ({ kind: 'note', text, color: 'blue' });
const boxes: Boxes = { side: [note('One'), note('Two')], main: [{ kind: 'stories' }] };

describe('Desk', () => {
  const animate = vi.fn();
  const scrollIntoView = vi.fn();
  const hidePopover = vi.fn();

  beforeEach(() => {
    // jsdom does not know any of these.
    Object.assign(HTMLElement.prototype, {
      animate,
      scrollIntoView,
      hidePopover,
      getAnimations: () => [],
      setPointerCapture: vi.fn(),
    });
    vi.stubGlobal('scrollBy', vi.fn());
    TestBed.configureTestingModule({ providers: [...provideApp(), Workbench] });
  });

  afterEach(() => {
    vi.clearAllMocks();
    TestBed.inject(HttpTestingController).verify();
  });

  async function open(changes: Partial<Boxes> = {}) {
    const bench = TestBed.inject(Workbench);
    const pictures = [aPicture({ id: 1 }), aPicture({ id: 2 })];
    bench.start({ boxes: { ...boxes, ...changes }, pictures });
    const fixture = TestBed.createComponent(Desk);
    fixture.componentRef.setInput('profile', aProfile({ pictures }));
    const desk = fixture.nativeElement as HTMLElement;
    document.body.append(desk);
    await fixture.whenStable();
    return { bench, desk, settle: () => fixture.whenStable() };
  }

  const names = (desk: HTMLElement) =>
    [...desk.querySelectorAll('.column')].map((column) =>
      [...column.querySelectorAll('.handle')].map((handle) => handle.textContent.trim()),
    );
  const handleOf = (desk: HTMLElement, name: string) =>
    find<HTMLButtonElement>(desk, `[aria-label="Move ${name}"]`);

  describe('moves boxes', () => {
    it('with the arrow keys, and they keep the focus', async () => {
      const { desk, settle } = await open();
      handleOf(desk, 'One').focus();
      const walk: unknown[] = [];
      for (const key of [
        'ArrowDown',
        'ArrowDown',
        'ArrowRight',
        'ArrowDown',
        'ArrowLeft',
        'ArrowUp',
      ]) {
        const event = new KeyboardEvent('keydown', { key, cancelable: true });
        handleOf(desk, 'One').dispatchEvent(event);
        await settle();
        // Otherwise, the page would scroll, too.
        expect(event.defaultPrevented).toBe(true);
        expect(document.activeElement).toBe(handleOf(desk, 'One'));
        walk.push([...names(desk), find(desk, '[role=status]').textContent]);
      }
      expect(walk).toEqual([
        [['Two', 'One'], ['Stories'], 'One: number 2 of 2 in the side column.'],
        [['Two'], ['One', 'Stories'], 'One: number 1 of 2 in the main column.'],
        [['Two'], ['One', 'Stories'], 'One: number 1 of 2 in the main column.'],
        [['Two'], ['Stories', 'One'], 'One: number 2 of 2 in the main column.'],
        [['Two', 'One'], ['Stories'], 'One: number 2 of 2 in the side column.'],
        [['One', 'Two'], ['Stories'], 'One: number 1 of 2 in the side column.'],
      ]);
    });

    it('with a menu', async () => {
      const { desk, settle } = await open();
      const menu = (name: string) =>
        find(desk, `#${handleOf(desk, name).getAttribute('popovertarget')}`);
      find(menu('Two'), 'button', 'Move up').click();
      await settle();
      expect(names(desk)).toEqual([['Two', 'One'], ['Stories']]);
      find(menu('Two'), 'button', 'Move down').click();
      await settle();
      expect(names(desk)).toEqual([['One', 'Two'], ['Stories']]);
      find(menu('Two'), 'button', 'To the main column').click();
      await settle();
      expect(names(desk)).toEqual([['One'], ['Stories', 'Two']]);
      expect(document.activeElement).toBe(handleOf(desk, 'Two'));
      find(menu('Two'), 'button', 'To the side column').click();
      await settle();
      expect(names(desk)).toEqual([['One', 'Two'], ['Stories']]);
      expect(hidePopover).toHaveBeenCalledTimes(4);
    });

    describe('with the pointer', () => {
      const place = (element: HTMLElement, x: number, y: number, width: number, height: number) => {
        element.getBoundingClientRect = () => new DOMRect(x, y, width, height);
      };

      async function grab() {
        const page = await open();
        const { desk, settle } = page;
        place(desk, 0, 0, 900, 400);
        place(find(desk, '[data-column=side]'), 0, 0, 300, 220);
        place(find(desk, '[data-column=main]'), 320, 0, 580, 100);
        const [one, two, stories] = desk.querySelectorAll<HTMLElement>('app-box-frame');
        if (!one || !two || !stories) throw new Error('There should be three boxes.');
        place(one, 0, 0, 300, 100);
        place(two, 0, 120, 300, 100);
        place(stories, 320, 0, 580, 100);

        const handle = handleOf(desk, 'One');
        const point = (type: string, x: number, y: number, pointerType = 'mouse', on = 'span') => {
          const init = { clientX: x, clientY: y, bubbles: true, cancelable: true, pointerType };
          find(handle, on).dispatchEvent(new PointerEvent(type, init));
        };
        const frame = () => new Promise((resolve) => requestAnimationFrame(resolve));
        const move = async (x: number, y: number) => {
          point('pointermove', x, y);
          await frame();
          await settle();
        };
        return { ...page, handle, move, point };
      }

      it('to where they are dropped', async () => {
        const { desk, handle, move, point, settle } = await grab();
        point('pointerdown', 20, 10);
        // This could still become a click.
        await move(22, 12);
        expect(desk.querySelector('.ghost')).toBeNull();

        await move(520, 90);
        expect(find(desk, '.ghost').textContent).toContain('One');
        expect(find(desk, '.is-lifted').textContent).toContain('One');
        const { left, top, width } = find(desk, '.line').style;
        expect([left, top, width]).toEqual(['320px', '106px', '580px']);

        point('pointerup', 520, 90);
        // The click that comes right after this must not open the menu.
        const click = new MouseEvent('click', { cancelable: true });
        handle.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(true);
        await settle();
        expect(names(desk)).toEqual([['Two'], ['Stories', 'One']]);
        expect(desk.querySelector('.ghost, .line, .is-lifted')).toBeNull();
        expect(find(desk, '[role=status]').textContent).toMatch(/^One: number 2 of 2 in the main/);
        // From there, it glides to its new place, which is at 0, 0 for jsdom.
        expect(animate).toHaveBeenCalledWith(
          [{ transform: 'translate(500px, 80px)' }, { transform: 'none' }],
          expect.objectContaining({ id: 'glide' }),
        );
      });

      it('but not if somebody changes their mind', async () => {
        const { bench, desk, move, point, settle } = await grab();
        const undo = vi.fn();
        document.addEventListener('keydown', undo);
        point('pointerdown', 20, 10);
        await move(520, 90);
        // This is not the moment for anything else, ...
        const press = (key: string) =>
          document.dispatchEvent(new KeyboardEvent('keydown', { key }));
        press('z');
        expect(undo).not.toHaveBeenCalled();
        expect(desk.querySelector('.ghost')).not.toBeNull();
        press('Escape');
        await settle();
        expect(desk.querySelector('.ghost, .line, .is-lifted')).toBeNull();
        // ... but now it is.
        press('z');
        expect(undo).toHaveBeenCalledOnce();
        document.removeEventListener('keydown', undo);
        // The box glides back to where it is.
        expect(animate).toHaveBeenCalledExactlyOnceWith(
          [{ transform: 'translate(500px, 80px)' }, { transform: 'none' }],
          expect.anything(),
        );
        point('pointerup', 520, 90);
        await settle();
        expect(names(desk)).toEqual([['One', 'Two'], ['Stories']]);
        expect(bench.canUndo()).toBe(false);
      });

      it('and back, if they are dropped where they were', async () => {
        const { bench, desk, move, point, settle } = await grab();
        point('pointerdown', 20, 10);
        await move(20, 60);
        point('pointerup', 20, 60);
        await settle();
        expect(bench.canUndo()).toBe(false);
        expect(animate).toHaveBeenCalledOnce();
        // The next move has nothing to do with this one.
        animate.mockClear();
        handleOf(desk, 'One').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowRight' }));
        await settle();
        expect(names(desk)).toEqual([['Two'], ['One', 'Stories']]);
        expect(animate).not.toHaveBeenCalledWith(
          [{ transform: 'translate(0px, 50px)' }, expect.anything()],
          expect.anything(),
        );
      });

      it('and still opens the menu when it is clicked', async () => {
        const { desk, handle, point } = await grab();
        point('pointerdown', 20, 10);
        point('pointerup', 21, 11);
        const click = new MouseEvent('click', { cancelable: true });
        handle.dispatchEvent(click);
        expect(click.defaultPrevented).toBe(false);
        expect(names(desk)).toEqual([['One', 'Two'], ['Stories']]);
      });

      it('but a finger scrolls the page, unless it is on the grip', async () => {
        const { desk, move, point } = await grab();
        point('pointerdown', 20, 10, 'touch');
        await move(520, 90);
        expect(desk.querySelector('.ghost')).toBeNull();
        point('pointerdown', 20, 10, 'touch', '.grip');
        await move(520, 90);
        expect(desk.querySelector('.ghost')).not.toBeNull();
        point('pointercancel', 520, 90);
        expect(desk.querySelector('.ghost')).toBeNull();
      });
    });
  });

  it('shows what others are going to see, except for the stories', async () => {
    const { desk } = await open();
    expect(find(desk, '[data-column=side] app-note', 'One')).toBeTruthy();
    expect(find(desk, '[data-column=main] [inert]').textContent.trim()).toBe('Your stories');
  });

  it('removes boxes, but never the stories', async () => {
    const { desk, settle } = await open();
    expect(desk.querySelector('[aria-label="Remove Stories"]')).toBeNull();
    find(desk, '[aria-label="Remove One"]').click();
    await settle();
    expect(names(desk)).toEqual([['Two'], ['Stories']]);
    expect(find(desk, '[role=status]').textContent).toBe('One is gone.');
    expect(document.activeElement).toBe(handleOf(desk, 'Two'));
    find(desk, '[aria-label="Remove Two"]').click();
    await settle();
    expect(document.activeElement).toBe(handleOf(desk, 'Stories'));
    expect(find(desk, '[data-column=side]').textContent).toContain('There is room for more');
  });

  describe('changes', () => {
    async function change(box: Box, name: string) {
      const page = await open({ side: [box] });
      find(page.desk, `[aria-label="Change ${name}"]`).click();
      await page.settle();
      const current = () => page.bench.boxes().side[0];
      const form = find(page.desk, 'app-box-form');
      const buttonNames = () =>
        [...form.querySelectorAll('button')].map((button) => button.textContent.trim());
      return { ...page, current, form, buttonNames };
    }

    it('a note', async () => {
      const { current, desk, form, settle } = await change(note('Milk'), 'Milk');
      const field = find<HTMLTextAreaElement>(form, 'textarea');
      expect(field.value).toBe('Milk');
      expect(document.activeElement).toBe(field);
      expect(scrollIntoView).toHaveBeenCalledOnce();
      fill(form, 'textarea', 'Milk <3');
      find(form, '[aria-label=pink]').click();
      await settle();
      expect(current()).toEqual({ kind: 'note', text: 'Milk ❤️', color: 'pink' });
      expect(find(form, '[aria-pressed=true]').getAttribute('aria-label')).toBe('pink');
      // The note below the form is what others are going to see.
      expect(find(desk, 'app-note').textContent).toBe('Milk ❤️');
      expect(find<HTMLTextAreaElement>(form, 'textarea').value).toBe('Milk <3');

      find(form, 'button', 'Done').click();
      await settle();
      expect(desk.querySelector('app-box-form')).toBeNull();
    });

    it('a list', async () => {
      const list: Box = {
        kind: 'list',
        title: 'Films',
        items: [{ text: 'Amélie', href: 'https://example.com/amelie' }],
      };
      const { buttonNames, current, desk, form, settle } = await change(list, 'Films');
      const field = find<HTMLTextAreaElement>(form, 'textarea');
      expect(field.value).toBe('Amélie https://example.com/amelie');
      expect(buttonNames()).toEqual(['🎬 Choose a sign', 'Done']);

      find(form, 'button', 'Choose a sign').click();
      await vi.waitFor(() => find(form, 'app-emoji-picker [aria-label="grinning face"]').click());
      await settle();
      expect(form.querySelector('app-emoji-picker')).toBeNull();
      expect(buttonNames()).toEqual(['😀 Choose a sign', 'Use numbers', 'Done']);

      fill(form, 'textarea', '  Up\n\n');
      await settle();
      // The list is tidy, but the field stays as it is while somebody types.
      expect(field.value).toBe('  Up\n\n');
      expect(current()).toEqual({
        kind: 'list',
        title: 'Films',
        marker: '😀',
        items: [{ text: 'Up' }],
      });
      expect(find(desk, 'app-favourites li').textContent).toContain('Up');

      find(form, 'button', 'Use numbers').click();
      fill(form, 'input', ' ');
      await settle();
      expect(current()).toEqual({ kind: 'list', items: [{ text: 'Up' }] });
      expect(names(desk)[0]).toEqual(['My favourites']);
    });

    it('photos', async () => {
      const { bench, buttonNames, current, form, settle } = await change(
        { kind: 'photos', pictures: [2, 1] },
        'Photos',
      );
      find(form, '[aria-label="Remove photo 1"]').click();
      await settle();
      expect(current()).toEqual({ kind: 'photos', pictures: [1] });

      const field = find<HTMLInputElement>(form, '[type=file]');
      const files = [new File(['x'], 'a.gif', { type: 'image/gif' })];
      Object.defineProperties(field, {
        files: { value: files },
        value: { value: 'C:\\fakepath\\a.gif', writable: true },
      });
      field.dispatchEvent(new Event('change'));
      // Otherwise, nobody could choose the same file again.
      expect(field.value).toBe('');
      await settle();
      expect(buttonNames()).toContain('One moment…');
      await answer('POST pictures', aPicture({ id: 3 }), 201);
      await vi.waitFor(() => expect(bench.isUploading()).toBe(false));
      await settle();
      expect(current()).toEqual({ kind: 'photos', pictures: [1, 3] });
      expect(buttonNames()).toContain('Add photos');
    });

    it('music, and says what is wrong with it', async () => {
      const { bench, current, desk, form, settle } = await change(
        { kind: 'music', song: 'La mer' },
        'Music',
      );
      const [title, address, song, artist] = form.querySelectorAll('input');
      const type = (field: HTMLInputElement | undefined, value: string) => {
        if (!field) throw new Error('A field is missing.');
        field.value = value;
        field.dispatchEvent(new Event('input'));
      };
      type(title, 'Listen');
      type(song, 'La mer ');
      type(artist, 'Charles Trenet');
      type(address, 'example.com');
      expect(bench.check()).toBe(false);
      await settle();
      expect(find(form, '[role=alert]').textContent).toBe('This does not look like a web address.');
      type(address, 'https://example.com');
      await settle();
      expect(form.querySelector('[role=alert]')).toBeNull();
      expect(current()).toEqual({
        kind: 'music',
        title: 'Listen',
        song: 'La mer',
        artist: 'Charles Trenet',
        href: 'https://example.com',
      });

      find(form, 'button', 'Done').click();
      await settle();
      expect(desk.querySelector('app-box-form')).toBeNull();
    });

    it('music, with a name that nobody has to type', async () => {
      const { current, form, settle } = await change({ kind: 'music', song: '' }, 'Music');
      const [, address, song, artist] = form.querySelectorAll('input');
      if (!address) throw new Error('A field is missing.');
      address.value = 'https://youtu.be/dQw4w9WgXcQ';
      address.dispatchEvent(new Event('input'));
      const name = { title: 'Never Gonna Give You Up', artist: 'Rick Astley' };
      await answer('GET recordings/youtube/dQw4w9WgXcQ', name);
      await vi.waitFor(async () => {
        await settle();
        expect([song?.value, artist?.value]).toEqual(['Never Gonna Give You Up', 'Rick Astley']);
      });
      expect(current()).toEqual({
        kind: 'music',
        song: 'Never Gonna Give You Up',
        artist: 'Rick Astley',
        href: 'https://youtu.be/dQw4w9WgXcQ',
      });
    });

    it('until somebody presses the enter key', async () => {
      const { form, desk, settle } = await change(
        { kind: 'list', items: [{ text: 'Up' }] },
        'My favourites',
      );
      const isStillOpenAfter = async (selector: string, init: KeyboardEventInit = {}) => {
        const options = { key: 'Enter', bubbles: true, cancelable: true, ...init };
        find(form, selector).dispatchEvent(new KeyboardEvent('keydown', options));
        await settle();
        return desk.querySelector('app-box-form') !== null;
      };
      // A list has several lines.
      expect(await isStillOpenAfter('textarea')).toBe(true);
      // Here, it picks the first emoji.
      find(form, 'button', 'Choose a sign').click();
      await settle();
      expect(await isStillOpenAfter('app-emoji-picker input')).toBe(true);
      // Here, it is for the keyboard of a language with more letters than keys.
      expect(await isStillOpenAfter('label input', { isComposing: true })).toBe(true);
      expect(await isStillOpenAfter('label input')).toBe(false);
    });
  });
});
