import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { answer, logIn, provideApp, request } from '../../testing/app';
import { aPage, aStory, JONAS, summaries } from '../../testing/data';
import { PostsApi } from '../api/posts-api';
import type { PostFilter } from '../api/types';
import { ReactionsStore } from '../post/reactions';
import { Feed } from './feed';

describe('Feed', () => {
  let feed: Feed;

  beforeEach(() => {
    TestBed.configureTestingModule({ providers: provideApp() });
    feed = TestBed.inject(Feed);
  });

  afterEach(() => TestBed.inject(HttpTestingController).verify());

  const open = async (filter: PostFilter = {}, what = 'GET posts') => {
    const done = firstValueFrom(feed.open(filter));
    await answer(what, aPage(summaries(30, 21), 21));
    await done;
  };
  const ids = () => feed.posts().map(({ id }) => id);

  it('grows from page to page', async () => {
    await open({ tag: 'travel' }, 'GET posts?tag=travel');
    const done = feed.loadMore();
    expect(feed.status()).toBe('loading');
    await answer('GET posts?tag=travel&before=21', aPage(summaries(20, 18)));
    await done;
    expect(ids()).toEqual([30, 29, 28, 27, 26, 25, 24, 23, 22, 21, 20, 19, 18]);
    expect(feed.next()).toBeNull();
    expect(feed.status()).toBe('ready');

    // This was the end.
    await feed.loadMore();
  });

  it('loads one page at a time', async () => {
    await open();
    const done = [feed.loadMore(), feed.loadMore()];
    await answer('GET posts?before=21', aPage(summaries(20, 11), 11));
    await Promise.all(done);
    expect(ids()).toHaveLength(20);
  });

  it('keeps what is there when more cannot be loaded, and can try again', async () => {
    await open();
    let done = feed.loadMore();
    await answer('GET posts?before=21', null, 502);
    await done;
    expect(feed.status()).toBe('failed');
    expect(ids()).toHaveLength(10);

    done = feed.loadMore();
    await answer('GET posts?before=21', aPage(summaries(20, 11)));
    await done;
    expect(feed.status()).toBe('ready');
    expect(ids()).toHaveLength(20);
  });

  it('ignores a page that arrives when the visitor is elsewhere already', async () => {
    await open();
    const done = feed.loadMore();
    const late = await request('GET posts?before=21');
    await open({ search: 'books' }, 'GET posts?search=books');
    late.flush(aPage(summaries(20, 11), 11));
    await done;
    expect(ids()).toHaveLength(10);
    expect(feed.status()).toBe('ready');
  });

  it('is as it was when the visitor comes back', async () => {
    await open();
    await firstValueFrom(feed.open({}, true));
    expect(ids()).toHaveLength(10);
  });

  it('keeps the last lists apart', async () => {
    await open();
    const done = feed.loadMore();
    await answer('GET posts?before=21', aPage(summaries(20, 11), 11));
    await done;
    await open({ search: 'books' }, 'GET posts?search=books');
    await open({ author: 'kate-hill' }, 'GET posts?author=kate-hill');

    await firstValueFrom(feed.open({ search: 'books' }, true));
    expect(ids()).toHaveLength(10);
    expect(feed.filter()).toEqual({ search: 'books' });
    await firstValueFrom(feed.open({}, true));
    expect(ids()).toHaveLength(20);
    expect(feed.next()).toBe(11);
  });

  it('is fresh for visitors who do not go back', async () => {
    await open();
    const done = firstValueFrom(feed.open({}));
    await answer('GET posts', aPage(summaries(31, 22), 22));
    await done;
    expect(ids()[0]).toBe(31);
  });

  it('does not keep everything for ever', async () => {
    await open();
    for (const tag of ['a', 'b', 'c', 'd', 'e']) await open({ tag }, `GET posts?tag=${tag}`);
    await firstValueFrom(feed.open({ tag: 'a' }, true));
    const done = firstValueFrom(feed.open({}, true));
    await answer('GET posts', aPage(summaries(31, 22), 22));
    await done;
    expect(ids()[0]).toBe(31);
  });

  it('is loaded again for somebody else', async () => {
    await open();
    await logIn(JONAS);
    const done = firstValueFrom(feed.open({}, true));
    await answer('GET posts', aPage(summaries(31, 31)));
    await done;
    expect(ids()).toEqual([31]);
  });

  it('is loaded again when the visitor has published something', async () => {
    await open();
    const draft = { title: 'New', body: aStory('Text'), theme: null, tags: [] };
    const published = firstValueFrom(TestBed.inject(PostsApi).create(draft));
    await answer('POST posts', { id: 31 }, 201);
    await published;

    const done = firstValueFrom(feed.open({}, true));
    await answer('GET posts', aPage(summaries(31, 22), 22));
    await done;
    expect(ids()[0]).toBe(31);
  });

  it('shares what it learns about likes', async () => {
    await open();
    expect(TestBed.inject(ReactionsStore).of(25)()).toEqual({
      likes: 4,
      liked: false,
      comments: 2,
    });
  });

  it('does not undo a like while it is loading', async () => {
    const reactions = TestBed.inject(ReactionsStore);
    const like = async (id: number) => {
      const done = reactions.toggleLike(id);
      await answer(`PUT posts/${id}/like`, { likes: 5, liked: true });
      await done;
    };
    await open();

    // The old list stays until the new one is there.
    const opened = firstValueFrom(feed.open({ search: 'books' }));
    const books = await request('GET posts?search=books');
    await like(25);
    books.flush(aPage(summaries(30, 21), 21));
    await opened;
    expect(reactions.of(25)()).toMatchObject({ likes: 5, liked: true });

    // A story may be known from elsewhere.
    const loaded = feed.loadMore();
    const more = await request('GET posts?search=books&before=21');
    await like(18);
    more.flush(aPage(summaries(20, 11), 11));
    await loaded;
    expect(reactions.of(18)()).toMatchObject({ likes: 5, liked: true });
    expect(reactions.of(17)()).toMatchObject({ likes: 4, liked: false });
  });
});
