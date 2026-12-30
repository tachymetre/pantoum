import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { answer, logIn, provideApp, request } from '../../testing/app';
import { aPost, JONAS, SANDRA } from '../../testing/data';
import { Players } from '../document/players';
import { FriendsStore } from '../friends/friends-store';
import { ReactionsStore } from './reactions';
import { PostLoader } from './post-loader';

describe('PostLoader', () => {
  let loader: PostLoader;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    TestBed.configureTestingModule({ providers: provideApp() });
    loader = TestBed.inject(PostLoader);
  });

  afterEach(() => {
    vi.useRealTimers();
    TestBed.inject(HttpTestingController).verify();
  });

  const load = () => firstValueFrom(loader.load(7));

  it('uses a post that was loaded early, but only once', async () => {
    loader.prefetch(7);
    loader.prefetch(7);
    await answer('GET posts/7', aPost({ title: 'Early', likes: 9 }));
    expect(await load()).toMatchObject({ title: 'Early' });
    expect(TestBed.inject(ReactionsStore).of(7)()).toMatchObject({ likes: 9, liked: false });

    const again = load();
    await answer('GET posts/7', aPost({ title: 'Later' }));
    expect(await again).toMatchObject({ title: 'Later' });
  });

  it('does not ask twice when the visitor clicks before the answer is there', async () => {
    loader.prefetch(7);
    const post = load();
    await answer('GET posts/7', aPost());
    expect(await post).toEqual(aPost());
  });

  it('does not use a post that has been waiting for too long', async () => {
    loader.prefetch(7);
    await answer('GET posts/7', aPost({ title: 'Old' }));
    vi.advanceTimersByTime(30_000);
    const post = load();
    await answer('GET posts/7', aPost({ title: 'New' }));
    expect(await post).toMatchObject({ title: 'New' });
  });

  it('does not show the post of a guest to somebody who has logged in', async () => {
    loader.prefetch(7);
    await answer('GET posts/7', aPost({ mine: false }));
    await logIn(SANDRA);
    const post = load();
    await answer('GET posts/7', aPost({ mine: true }));
    expect(await post).toMatchObject({ mine: true });
  });

  it('tries again when loading early did not work', async () => {
    loader.prefetch(7);
    await answer('GET posts/7', null, 502);
    const post = load();
    await answer('GET posts/7', aPost());
    expect(await post).toEqual(aPost());
  });

  it('waits for what plays music, if there is some', async () => {
    const players = TestBed.inject(Players);
    TestBed.inject(Router).navigated = true;
    loader.prefetch(7);
    await answer('GET posts/7', aPost());
    await load();
    expect(players.kit()).toBeUndefined();

    const attrs = { source: 'youtube/dQw4w9WgXcQ', look: 'cassette' } as const;
    const post = load();
    await answer(
      'GET posts/7',
      aPost({ body: { type: 'doc', content: [{ type: 'player', attrs }] } }),
    );
    await post;
    expect(players.kit()).toBeDefined();
  });

  it('does not bring back what the visitor has changed in the meantime', async () => {
    const store = TestBed.inject(ReactionsStore);
    loader.prefetch(7);
    await answer('GET posts/7', aPost({ likes: 4, liked: false }));
    const done = store.toggleLike(7);
    await answer('PUT posts/7/like', { likes: 5, liked: true });
    await done;
    await load();
    expect(store.of(7)()).toMatchObject({ likes: 5, liked: true });
  });

  it('does not undo what the visitor has done while the answer was on its way', async () => {
    const [likes, friends] = [TestBed.inject(ReactionsStore), TestBed.inject(FriendsStore)];
    loader.prefetch(7);
    const before = await request('GET posts/7');
    const done = [likes.toggleLike(7), friends.toggle(JONAS.handle)];
    loader.prefetch(8);
    const meanwhile = await request('GET posts/8');
    await answer('PUT posts/7/like', { likes: 5, liked: true });
    await answer('PUT friends/jonas-berg', null, 204);
    await Promise.all(done);

    before.flush(aPost({ author: JONAS, likes: 4, liked: false, isByFriend: false }));
    meanwhile.flush(aPost({ id: 8, author: JONAS, isByFriend: false }));
    await load();
    expect(likes.of(7)()).toMatchObject({ likes: 5, liked: true });
    expect(friends.of(JONAS.handle)()).toBe(true);
  });
});
