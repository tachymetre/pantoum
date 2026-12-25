import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, find, provideApp } from '../../testing/app';
import { JONAS, SANDRA } from '../../testing/data';
import type { Notification } from '../api/types';
import { Session } from '../session/session';
import { Bell } from './bell';

const like: Notification = {
  id: 1,
  about: 'like',
  actor: JONAS,
  post: { id: 7, title: 'A week in Lisbon' },
  comment: null,
  at: '2026-12-24T18:00:00Z',
  isNew: false,
};

describe('Bell', () => {
  beforeEach(() => TestBed.configureTestingModule({ providers: provideApp() }));
  afterEach(() => TestBed.inject(HttpTestingController).verify());

  async function setUp(news: number) {
    const session = TestBed.inject(Session);
    const done = session.refresh();
    await answer('GET session', { user: SANDRA, news });
    await done;
    const fixture = TestBed.createComponent(Bell);
    await fixture.whenStable();
    const bell = fixture.nativeElement as HTMLElement;
    const open = () => {
      const event = new Event('toggle');
      find(bell, '[popover]').dispatchEvent(Object.assign(event, { newState: 'open' }));
    };
    const label = () => find(bell, 'button').getAttribute('aria-label');
    return { bell, open, label, session, settle: () => fixture.whenStable() };
  }

  it('rings when there is something new, and is quiet when it was read', async () => {
    const { bell, open, label } = await setUp(12);
    expect(find(bell, '.count').textContent).toBe('9+');
    expect(label()).toBe('News, 12 of them unread');
    open();
    const comment = { ...like, id: 5, about: 'comment', comment: 'So good!', isNew: true };
    await answer('GET notifications', { notifications: [comment, like] });
    const read = await answer('POST notifications/read', null, 204);
    expect(read.request.body).toEqual({ until: 5 });

    await vi.waitFor(() => expect(bell.querySelector('.count')).toBeNull());
    expect(label()).toBe('News');
    const [first, second] = [...bell.querySelectorAll('li')];
    expect(first?.textContent.replace(/\s+/g, ' ')).toContain(
      'Jonas Berg has commented on A week in Lisbon',
    );
    expect(first?.querySelector('q')?.textContent).toBe('So good!');
    expect(first?.className).toBe('is-new');
    expect(first?.querySelector('a')?.getAttribute('href')).toBe('/post/7#comments');
    expect(second?.textContent.replace(/\s+/g, ' ')).toContain('Jonas Berg likes A week in Lisbon');
    expect(second?.querySelector('a')?.getAttribute('href')).toBe('/post/7');
  });

  it('leads to the guestbook', async () => {
    const { bell, open } = await setUp(0);
    open();
    const entry = { ...like, about: 'guestbook', post: null, comment: 'Hello!' };
    await answer('GET notifications', { notifications: [entry] });
    await vi.waitFor(() => find(bell, 'li', 'Jonas Berg has written in your guestbook'));
    expect(find(bell, 'q').textContent).toBe('Hello!');
    expect(find(bell, 'li a').getAttribute('href')).toBe('/@sandra-dang#guestbook');
  });

  it('leads to new friends', async () => {
    const { bell, open } = await setUp(0);
    open();
    await answer('GET notifications', {
      notifications: [{ ...like, about: 'friend', post: null }],
    });
    await vi.waitFor(() => find(bell, 'li', 'Jonas Berg has added you as a friend'));
    expect(bell.querySelector('q')).toBeNull();
    expect(find(bell, 'li a').getAttribute('href')).toBe('/@jonas-berg');
  });

  it('has something to say even when there is nothing', async () => {
    const { bell, open } = await setUp(0);
    open();
    await answer('GET notifications', { notifications: [] });
    await vi.waitFor(() => find(bell, 'p', 'This is where you hear from your readers.'));
  });

  it('admits it when it does not work', async () => {
    const { bell, open } = await setUp(1);
    open();
    await answer('GET notifications', null, 502);
    await vi.waitFor(() => find(bell, 'p', 'Pantoum cannot be reached right now.'));
    expect(find(bell, '.count').textContent).toBe('1');
  });

  it('listens again when the visitor comes back after a while', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    const { session } = await setUp(0);
    document.dispatchEvent(new Event('visibilitychange'));
    vi.advanceTimersByTime(60_000);
    document.dispatchEvent(new Event('visibilitychange'));
    await answer('GET session', { user: SANDRA, news: 4 });
    await vi.waitFor(() => expect(session.news()).toBe(4));
    vi.useRealTimers();
  });
});
