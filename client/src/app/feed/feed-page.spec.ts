import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, logIn, provideApp, request, visit } from '../../testing/app';
import { aPage, aPicture, aProfile, aSummary, JONAS, SANDRA, summaries } from '../../testing/data';

const HIGHLIGHTS = {
  tags: [
    { name: 'travel', slug: 'travel' },
    { name: 'Đà Nẵng', slug: 'da-nang' },
  ],
  posts: [{ id: 3, title: 'The best of all', likes: 12 }],
  blasts: [{ text: 'It is snowing!', at: '2026-12-24T18:00:00Z', author: SANDRA }],
};

describe('the home page', () => {
  /** jsdom has no layout, so the tests say what is in sight. */
  let reachEnd: () => void;

  beforeEach(() => {
    vi.stubGlobal(
      'IntersectionObserver',
      class {
        constructor(callback: (entries: { isIntersecting: boolean }[]) => void) {
          reachEnd = () => {
            callback([{ isIntersecting: true }]);
          };
        }
        observe = vi.fn();
        disconnect = vi.fn();
      },
    );
    TestBed.configureTestingModule({ providers: provideApp() });
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    TestBed.inject(HttpTestingController).verify();
  });

  const open = (
    url = '/',
    what = 'GET posts',
    posts = summaries(30, 21),
    next: number | null = 21,
  ) => visit(url, { [what]: aPage(posts, next), 'GET highlights': HIGHLIGHTS });
  const titles = (page: Element) =>
    [...page.querySelectorAll('[data-testid=post-title]')].map((title) => title.textContent);
  const heading = (page: Element) => page.querySelector('h1')?.textContent;

  it('shows the latest stories', async () => {
    const { page } = await open('/', 'GET posts', [
      aSummary(),
      aSummary({ id: 6, title: 'Nothing to tell', tags: [] }),
    ]);
    expect(titles(page)).toEqual(['A week in Lisbon', 'Nothing to tell']);
    const card = find(page, 'article', 'A week in Lisbon');
    expect(card.textContent).toContain('Sandra Dang');
    expect(card.textContent).toContain('3 min read');
    expect(card.textContent).toContain('It rained every single day.');
    expect(find<HTMLAnchorElement>(card, 'a.title').pathname).toBe('/post/7');
  });

  it('shows the first picture of a story, but never a moving one', async () => {
    const { page } = await open('/', 'GET posts', [
      aSummary({ cover: aPicture() }),
      aSummary({ id: 6, cover: aPicture({ still: '/still.webp' }) }),
      aSummary({ id: 5 }),
    ]);
    const covers = [...page.querySelectorAll('article')].map((card) => card.querySelector('img'));
    expect(covers[0]?.getAttribute('src')).toBe('/storage/pictures/3/1200.webp');
    expect(covers[1]?.getAttribute('src')).toBe('/still.webp');
    expect(covers[2]).toBeNull();
  });

  it('recommends topics and stories', async () => {
    const { page } = await open();
    const sidebar = find(page, 'app-sidebar');
    expect(find<HTMLAnchorElement>(sidebar, 'a', 'Đà Nẵng').search).toBe('?tag=da-nang');
    expect(find<HTMLAnchorElement>(sidebar, 'a', 'The best of all').pathname).toBe('/post/3');
  });

  it('repeats what people have to say', async () => {
    const { page } = await open();
    const blast = find(page, '.blasts li', 'It is snowing!');
    expect(blast.textContent).toContain('🦊');
    const link = find<HTMLAnchorElement>(blast, 'a');
    expect(link.pathname).toBe('/@sandra-dang');
    expect(link.ariaLabel ?? link.getAttribute('aria-label')).toBe('Sandra Dang');
  });

  describe('for people with friends', () => {
    const friends = [30, 27, 14].map((id) => aSummary({ id, title: `Story ${id}`, author: JONAS }));

    it('begins with what these have written, and shows nothing twice', async () => {
      await logIn(SANDRA);
      const { page, settle } = await visit('/', {
        'GET posts': aPage(summaries(30, 21), 21, friends),
        'GET highlights': HIGHLIGHTS,
      });
      const section = find(page, 'section[aria-labelledby=from-friends]');
      expect(titles(section)).toEqual(['Story 30', 'Story 27', 'Story 14']);
      // This one is only here, but its likes count as well.
      expect(find(section, 'article', 'Story 14').textContent).toContain('4 likes');
      expect(find(page, 'main > h2').textContent).toBe('From everybody');
      const others = () => titles(find(page, 'app-post-list'));
      expect(others()).toEqual([29, 28, 26, 25, 24, 23, 22, 21].map((id) => `Story ${id}`));
      expect(find<HTMLAnchorElement>(section, 'a', 'Show all of them').search).toBe(
        '?from=friends',
      );

      reachEnd();
      await answer('GET posts?before=21', aPage(summaries(20, 11)));
      await vi.waitFor(() => expect(others()).toHaveLength(17));
      await settle();
      expect(others()).not.toContain('Story 14');
      expect(titles(section)).toHaveLength(3);
    });

    it('loads only those pictures at once that can be seen', async () => {
      await logIn(SANDRA);
      const cover = aPicture();
      const { page } = await visit('/', {
        'GET posts': aPage(
          [aSummary({ id: 9, cover }), aSummary({ id: 8, cover })],
          null,
          friends.map((post) => ({ ...post, cover })),
        ),
        'GET highlights': HIGHLIGHTS,
      });
      const loading = [...page.querySelectorAll('article img')].map((image) =>
        image.getAttribute('loading'),
      );
      expect(loading).toEqual(['eager', 'eager', 'lazy', 'lazy', 'lazy']);
    });

    it('can show nothing else', async () => {
      await logIn(SANDRA);
      const { page } = await visit('/?from=friends', {
        'GET posts?from=friends': aPage(friends),
        'GET highlights': HIGHLIGHTS,
      });
      expect(heading(page)).toBe('Stories of your friends');
      expect(titles(page)).toHaveLength(3);
      expect(page.querySelector('#from-friends')).toBeNull();
      expect(find<HTMLAnchorElement>(page, 'a', 'Show all stories').search).toBe('');
    });

    it('does not say that there is nothing if only friends have written something', async () => {
      await logIn(SANDRA);
      const { page } = await visit('/', {
        'GET posts': aPage(friends, null, friends),
        'GET highlights': HIGHLIGHTS,
      });
      expect(titles(page)).toHaveLength(3);
      expect(find(page, 'app-post-list').textContent).toBe('Nobody else has written anything yet.');
    });

    it('starts over for the next visitor when they log out', async () => {
      // jsdom does not know this.
      Object.assign(HTMLElement.prototype, { hidePopover: vi.fn() });
      await logIn(SANDRA);
      const { page, router, settle } = await visit('/', {
        'GET posts': aPage([aSummary({ liked: true })], null, friends),
        'GET highlights': HIGHLIGHTS,
      });
      expect(page.querySelectorAll('[aria-pressed=true]')).toHaveLength(1);
      find(page, 'button', 'Log out').click();
      await answer('DELETE session', null, 204);
      await answer('GET posts', aPage([aSummary()]));
      await vi.waitFor(() => expect(titles(page)).toEqual(['A week in Lisbon']));
      await settle();
      expect(page.querySelector('#from-friends')).toBeNull();
      expect(page.querySelectorAll('[aria-pressed=true]')).toHaveLength(0);
      expect(router.url).toBe('/');
    });

    it('explains how to find some', async () => {
      await logIn(SANDRA);
      const { page } = await visit('/?from=friends', {
        'GET posts?from=friends': aPage([]),
        'GET highlights': HIGHLIGHTS,
      });
      expect(page.textContent).toContain('add them as a friend');
    });

    it('is not for guests', async () => {
      const { router } = await visit('/?from=friends');
      expect(router.url).toBe('/login?next=%2F%3Ffrom%3Dfriends');
    });
  });

  it('works without recommendations', async () => {
    const opening = visit('/', { 'GET posts': aPage(summaries(3, 1)) });
    await answer('GET highlights', null, 502);
    const { page } = await opening;
    expect(titles(page)).toHaveLength(3);
  });

  it('loads more before the visitor reaches the end', async () => {
    const { page, settle } = await open();
    reachEnd();
    await answer('GET posts?before=21', aPage(summaries(20, 19)));
    await vi.waitFor(() => expect(titles(page)).toHaveLength(12));
    await settle();
    expect(page.querySelector('.end')).toBeNull();
  });

  it('does not grow without being asked if something comes after it', async () => {
    reachEnd = () => {
      throw new Error('Nobody was watching the end.');
    };
    const guestbook = { entries: [], next: null };
    const { page, settle } = await visit('/@sandra-dang', {
      'GET users/sandra-dang': aProfile({
        boxes: { side: [], main: [{ kind: 'stories' }, { kind: 'guestbook' }] },
        guestbook,
      }),
      'GET posts?author=sandra-dang': aPage(summaries(30, 21), 21),
    });
    expect(reachEnd).toThrow('Nobody was watching the end.');
    find(page, 'a', 'Load more').click();
    await answer('GET posts?author=sandra-dang&before=21', aPage(summaries(20, 19)));
    await vi.waitFor(() => expect(titles(page)).toHaveLength(12));
    await settle();
  });

  it('grows by itself if nothing comes after it, whatever is next to it', async () => {
    await visit('/@sandra-dang', {
      'GET users/sandra-dang': aProfile({
        boxes: {
          side: [{ kind: 'note', text: 'Hi', color: 'red' }],
          main: [{ kind: 'stories' }],
        },
      }),
      'GET posts?author=sandra-dang': aPage(summaries(30, 21), 21),
    });
    reachEnd();
    await answer('GET posts?author=sandra-dang&before=21', aPage(summaries(20, 19)));
  });

  it('goes on where the link without scripts leads', async () => {
    const { page } = await visit('/@sandra-dang?before=21', {
      'GET users/sandra-dang': aProfile(),
      'GET posts?author=sandra-dang&before=21': aPage(summaries(20, 19)),
    });
    expect(titles(page)).toEqual(['Story 20', 'Story 19']);
  });

  it('lets the visitor try again', async () => {
    const { page } = await open();
    reachEnd();
    await answer('GET posts?before=21', null, 502);
    await vi.waitFor(() => find(page, '.end', 'That did not work.'));
    // The end is still in sight, but this must not turn into a hail of requests.
    reachEnd();
    TestBed.inject(HttpTestingController).verify();
    find(page, 'button', 'Try again').click();
    await answer('GET posts?before=21', aPage(summaries(20, 19)));
    await vi.waitFor(() => expect(titles(page)).toHaveLength(12));
  });

  it.each([
    ['/?search=books', 'GET posts?search=books', 'Stories with “books”'],
    ['/?tag=travel', 'GET posts?tag=travel', 'Stories about travel'],
    ['/?before=21', 'GET posts?before=21', 'The latest stories'],
    ['/?before=x', 'GET posts', 'The latest stories'],
  ])('at %s says what it shows', async (url, what, text) => {
    const { page } = await open(url, what);
    expect(heading(page)).toBe(text);
  });

  it('says so if there is nothing', async () => {
    const { page } = await open('/?tag=boredom', 'GET posts?tag=boredom', [], null);
    expect(heading(page)).toBe('Stories about boredom');
    expect(page.textContent).toContain('There is nothing here yet.');
  });

  it('searches when the visitor stops typing', async () => {
    const { page, router } = await open();
    fill(page, '[type=search]', 'b');
    fill(page, '[type=search]', 'books ');
    await answer('GET posts?search=books', aPage(summaries(3, 3)));
    await vi.waitFor(() => expect(heading(page)).toBe('Stories with “books”'));
    expect(router.url).toBe('/?search=books');
    // The answer must not take away what the visitor is typing.
    expect(find<HTMLInputElement>(page, '[type=search]').value).toBe('books ');
  });

  it('forgets a search when the visitor goes back', async () => {
    const { page, router, settle } = await open('/?search=books', 'GET posts?search=books');
    const field = find<HTMLInputElement>(page, '[type=search]');
    await vi.waitFor(() => expect(field.value).toBe('books'));
    const done = router.navigateByUrl('/');
    (await request('GET posts')).flush(aPage(summaries(30, 21), 21));
    await done;
    await settle();
    expect(field.value).toBe('');
  });
});
