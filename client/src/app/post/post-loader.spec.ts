import { HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { answer, logIn, provideApp } from '../../testing/app';
import { aPost, SANDRA } from '../../testing/data';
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
});
