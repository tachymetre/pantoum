import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { answer, fill, find, provideApp, request, visit } from '../../testing/app';
import { aPicture, aProfile, aSummary, SANDRA, summaries } from '../../testing/data';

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
  ) => visit(url, { [what]: { posts, next }, 'GET highlights': HIGHLIGHTS });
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

  it('works without recommendations', async () => {
    const opening = visit('/', { 'GET posts': { posts: summaries(3, 1), next: null } });
    await answer('GET highlights', null, 502);
    const { page } = await opening;
    expect(titles(page)).toHaveLength(3);
  });

  it('loads more before the visitor reaches the end', async () => {
    const { page, settle } = await open();
    reachEnd();
    await answer('GET posts?before=21', { posts: summaries(20, 19), next: null });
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
      'GET posts?author=sandra-dang': { posts: summaries(30, 21), next: 21 },
    });
    expect(reachEnd).toThrow('Nobody was watching the end.');
    find(page, 'a', 'Load more').click();
    await answer('GET posts?author=sandra-dang&before=21', {
      posts: summaries(20, 19),
      next: null,
    });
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
      'GET posts?author=sandra-dang': { posts: summaries(30, 21), next: 21 },
    });
    reachEnd();
    await answer('GET posts?author=sandra-dang&before=21', {
      posts: summaries(20, 19),
      next: null,
    });
  });

  it('goes on where the link without scripts leads', async () => {
    const { page } = await visit('/@sandra-dang?before=21', {
      'GET users/sandra-dang': aProfile(),
      'GET posts?author=sandra-dang&before=21': { posts: summaries(20, 19), next: null },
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
    await answer('GET posts?before=21', { posts: summaries(20, 19), next: null });
    await vi.waitFor(() => expect(titles(page)).toHaveLength(12));
  });

  it.each([
    ['/?search=cats', 'GET posts?search=cats', 'Stories with “cats”'],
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
    fill(page, '[type=search]', 'c');
    fill(page, '[type=search]', 'cats ');
    await answer('GET posts?search=cats', { posts: summaries(3, 3), next: null });
    await vi.waitFor(() => expect(heading(page)).toBe('Stories with “cats”'));
    expect(router.url).toBe('/?search=cats');
    // The answer must not take away what the visitor is typing.
    expect(find<HTMLInputElement>(page, '[type=search]').value).toBe('cats ');
  });

  it('forgets a search when the visitor goes back', async () => {
    const { page, router, settle } = await open('/?search=cats', 'GET posts?search=cats');
    const field = find<HTMLInputElement>(page, '[type=search]');
    await vi.waitFor(() => expect(field.value).toBe('cats'));
    const done = router.navigateByUrl('/');
    (await request('GET posts')).flush({ posts: summaries(30, 21), next: 21 });
    await done;
    await settle();
    expect(field.value).toBe('');
  });
});
