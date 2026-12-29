import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, logIn, provideApp } from '../../testing/app';
import { aMessage, aPicture, aProfile, JONAS, SANDRA } from '../../testing/data';
import type { Box, Profile } from '../api/types';
import { Notice } from '../ui/notice';
import { BoxView } from './box-view';

describe('a box', () => {
  beforeEach(() => {
    // jsdom does not know how to open dialogs.
    Object.assign(HTMLDialogElement.prototype, {
      showModal(this: HTMLDialogElement) {
        this.open = true;
      },
      close(this: HTMLDialogElement) {
        this.open = false;
        this.dispatchEvent(new Event('close'));
      },
    });
    TestBed.configureTestingModule({ providers: provideApp() });
  });

  afterEach(() => {
    TestBed.inject(HttpTestingController).verify();
  });

  async function show(box: Box, changes: Partial<Profile> = {}) {
    const fixture = TestBed.createComponent(BoxView);
    fixture.componentRef.setInput('box', box);
    fixture.componentRef.setInput('profile', aProfile(changes));
    await fixture.whenStable();
    const section = find(fixture.nativeElement as HTMLElement, 'section');
    return { section, fixture, settle: () => fixture.whenStable() };
  }

  it('can be a note', async () => {
    const { section } = await show({ kind: 'note', text: 'Buy milk\nand <b>', color: 'pink' });
    const note = find(section, 'app-note');
    expect(note.textContent).toBe('Buy milk\nand <b>');
    expect(note.style.backgroundColor).toBe('rgb(255, 207, 229)');
    expect(document.getElementById('font-hand')).not.toBeNull();
  });

  it('can be a list with an emoji in front of each item', async () => {
    const { section } = await show({
      kind: 'list',
      title: 'Films',
      marker: '🎬',
      items: [{ text: 'Amélie', href: 'https://example.com/amelie' }, { text: 'Spirited Away' }],
    });
    expect(section.ariaLabel ?? section.getAttribute('aria-label')).toBe('Films');
    expect(find(section, 'h2').textContent).toBe('Films');
    const items = [...section.querySelectorAll('li')].map(({ textContent }) =>
      textContent.replace(/\s+/g, ' ').trim(),
    );
    expect(items).toEqual([
      expect.stringMatching(/^🎬 ?Amélie$/),
      expect.stringMatching(/^🎬 ?Spirited Away$/),
    ]);
    const link = find<HTMLAnchorElement>(section, 'a');
    expect(link.href).toBe('https://example.com/amelie');
    expect(link.rel).toBe('noopener nofollow ugc');
  });

  it('never has a link to a script', async () => {
    const href = 'javascript:alert(1)';
    const list = await show({ kind: 'list', items: [{ text: 'Click me', href }] });
    expect(list.section.textContent).toContain('Click me');
    expect(list.section.querySelector('a')).toBeNull();
    const music = await show({ kind: 'music', song: 'La La La', href });
    expect(music.section.textContent).toContain('La La La');
    expect(music.section.querySelector('a, button')).toBeNull();
  });

  it('has a name even if its owner has not given it one', async () => {
    const { section } = await show({ kind: 'list', items: [{ text: 'One' }] });
    expect(find(section, 'h2').textContent).toBe('My favourites');
    expect(section.querySelector('ol')?.className).toBe('');
  });

  describe('with music', () => {
    const song: Box = {
      kind: 'music',
      song: 'Never Gonna Give You Up',
      artist: 'Rick Astley',
      href: 'https://youtu.be/dQw4w9WgXcQ',
    };

    it('plays when somebody asks for it, and not before', async () => {
      const { section, settle, fixture } = await show(song);
      expect(section.textContent).toContain('Rick Astley');
      expect(section.querySelector('iframe')).toBeNull();

      find(section, 'button', 'Play from YouTube').click();
      await settle();
      const player = find<HTMLIFrameElement>(section, 'iframe');
      expect(player.src).toMatch(/^https:\/\/www\.youtube-nocookie\.com\/embed\/dQw4w9WgXcQ\?/);
      expect(player.title).toBe('Never Gonna Give You Up');
      expect(find(section, '.turntable').classList).toContain('is-on');

      find(section, 'button', 'Stop').click();
      await settle();
      expect(section.querySelector('iframe')).toBeNull();

      // When something else on the page changes, the song goes on. But another record starts silently.
      find(section, 'button', 'Play from YouTube').click();
      await settle();
      fixture.componentRef.setInput('box', { ...song });
      await settle();
      expect(section.querySelector('iframe')).not.toBeNull();
      fixture.componentRef.setInput('box', { ...song, href: 'https://youtu.be/xxxxxxxxxxx' });
      await settle();
      expect(section.querySelector('iframe')).toBeNull();
    });

    it('from elsewhere is a link', async () => {
      const { section } = await show({ ...song, href: 'https://example.com/song' });
      expect(section.querySelector('button')).toBeNull();
      expect(find<HTMLAnchorElement>(section, 'a', 'Listen').href).toBe('https://example.com/song');
    });
  });

  it('has photos that wait until somebody scrolls to them, but not at the top', async () => {
    const pictures = [1, 2, 3, 4, 5].map((id) => aPicture({ id }));
    const box: Box = { kind: 'photos', pictures: pictures.map(({ id }) => id) };
    const { fixture, section, settle } = await show(box, { pictures });
    const loading = () =>
      [...section.querySelectorAll('li img')].map((image) => image.getAttribute('loading'));
    expect(loading()).toEqual(Array(5).fill('lazy'));
    fixture.componentRef.setInput('isFirst', true);
    await settle();
    expect(loading()).toEqual(['eager', 'eager', 'eager', 'eager', 'lazy']);
  });

  it('can be full of photos that open large', async () => {
    const pictures = [aPicture({ id: 1 }), aPicture({ id: 2 }), aPicture({ id: 3 })];
    const { section, settle } = await show(
      { kind: 'photos', pictures: [3, 1, 99, 2] },
      { pictures },
    );
    const photos = [...section.querySelectorAll('li img')].map((image) =>
      image.getAttribute('src'),
    );
    expect(photos).toEqual([3, 1, 2].map((id) => `/storage/pictures/${id}/1200.webp`));

    const dialog = find<HTMLDialogElement>(section, 'dialog');
    const large = () => dialog.querySelector('img')?.getAttribute('src');
    const press = async (key: string) => {
      dialog.dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
      await settle();
    };
    find(section, '[aria-label="Show photo 3 of 3"]').click();
    await settle();
    expect(dialog.open).toBe(true);
    expect(large()).toBe('/storage/pictures/2/1200.webp');
    // After the last one comes the first one.
    await press('ArrowRight');
    expect(large()).toBe('/storage/pictures/3/1200.webp');
    await press('ArrowLeft');
    expect(large()).toBe('/storage/pictures/2/1200.webp');
    find(section, '[aria-label="Previous photo"]').click();
    await settle();
    expect(dialog.querySelector('img')?.alt).toBe('Photo 2 of 3');
    find(section, '[aria-label="Close"]').click();
    await settle();
    expect(dialog.open).toBe(false);
    expect(dialog.querySelector('img')).toBeNull();
  });

  it('can show friends, a few at a time', async () => {
    const names = (section: HTMLElement) =>
      [...section.querySelectorAll('li a')].map(({ textContent }) => textContent.trim());
    const { section } = await show(
      { kind: 'friends', title: 'My crew' },
      { friends: { people: [JONAS], next: 7 } },
    );
    expect(find(section, 'h2').textContent).toBe('My crew');
    expect(names(section)).toEqual(['🐻Jonas Berg']);
    expect(find<HTMLAnchorElement>(section, 'li a').pathname).toBe('/@jonas-berg');

    find(section, 'button', 'Show more friends').click();
    await answer('GET users/sandra-dang/friends?before=7', { people: [SANDRA], next: null });
    await vi.waitFor(() => expect(names(section)).toEqual(['🐻Jonas Berg', '🦊Sandra Dang']));
    expect(section.querySelector('button')).toBeNull();
  });

  it('does not hide that there are no friends yet', async () => {
    const { section } = await show({ kind: 'friends' }, { friends: { people: [], next: null } });
    expect(find(section, 'h2').textContent).toBe('Friends');
    expect(section.textContent).toContain('Nobody yet.');
  });

  describe('for guests', () => {
    const open = (entries = [aMessage({ id: 5, body: 'Hello!' })], next: number | null = null) =>
      show({ kind: 'guestbook', title: 'Say hi' }, { guestbook: { entries, next } });
    const bodies = (section: HTMLElement) =>
      [...section.querySelectorAll('.body')].map(({ textContent }) => textContent);

    it('shows who was there, and the way to log in', async () => {
      const { section } = await open();
      expect(find(section, 'h2').id).toBe('guestbook');
      expect(find(section, 'li', 'Jonas Berg').textContent).toContain('Hello!');
      const link = find<HTMLAnchorElement>(section, 'p > a', 'Log in');
      expect(link.search).toBe('?next=%2F@sandra-dang%23guestbook');
    });

    it('puts a new message on top', async () => {
      await logIn(JONAS);
      const { section, settle } = await open();
      fill(section, 'textarea', 'Me again :)');
      find(section, 'button', 'Send').click();
      const sent = await answer(
        'POST users/sandra-dang/guestbook',
        aMessage({ id: 6, body: 'Me again 🙂' }),
        201,
      );
      expect(sent.request.body).toEqual({ body: 'Me again 🙂' });
      await vi.waitFor(() => expect(bodies(section)).toEqual(['Me again 🙂', 'Hello!']));
      await settle();
      expect(find<HTMLTextAreaElement>(section, 'textarea').value).toBe('');
    });

    it('keeps a message that could not be sent', async () => {
      await logIn(JONAS);
      const { section } = await open([]);
      expect(section.textContent).toContain('Nobody has written anything yet.');
      fill(section, 'textarea', 'Important');
      find(section, 'button', 'Send').click();
      await answer('POST users/sandra-dang/guestbook', null, 502);
      const notice = TestBed.inject(Notice);
      await vi.waitFor(() => expect(notice.message()).not.toBe(''));
      expect(find<HTMLTextAreaElement>(section, 'textarea').value).toBe('Important');
    });

    it('lets messages go, and brings back older ones', async () => {
      await logIn(SANDRA);
      const entries = [aMessage({ id: 5, removable: true }), aMessage({ id: 4, body: 'Four' })];
      const { section } = await open(entries, 4);
      find(section, '[aria-label="Remove the message of Jonas Berg"]').click();
      await answer('DELETE guestbook/5', null, 204);
      await vi.waitFor(() => expect(bodies(section)).toEqual(['Four']));

      find(section, 'button', 'Show older messages').click();
      await answer('GET users/sandra-dang/guestbook?before=4', {
        entries: [aMessage({ id: 3, body: 'Three' })],
        next: null,
      });
      await vi.waitFor(() => expect(bodies(section)).toEqual(['Four', 'Three']));
      expect(section.textContent).not.toContain('Show older');
    });
  });
});
