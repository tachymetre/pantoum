import { TestBed } from '@angular/core/testing';
import * as fc from 'fast-check';
import { of, throwError } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import { ReactionsStore } from './reactions';

describe('ReactionsStore', () => {
  /** An API that counts for itself, and fails when it is told to. */
  function setUp(others: number) {
    let mine = 0;
    let isDown = false;
    const change = (to: number) => () => {
      if (isDown) return throwError(() => new Error('down'));
      mine = to;
      return of({ likes: others + mine, liked: mine === 1 });
    };
    TestBed.resetTestingModule().configureTestingModule({
      providers: [{ provide: PostsApi, useValue: { like: change(1), unlike: change(0) } }],
    });
    const store = TestBed.inject(ReactionsStore);
    store.learn([{ id: 7, likes: others, liked: false, comments: 3 }]);
    return {
      store,
      truth: () => ({ likes: others + mine, liked: mine === 1, comments: 3 }),
      breakDown: (value: boolean) => (isDown = value),
      someoneLikes: () => others++,
    };
  }

  it('always ends up with what the server knows', async () => {
    const steps = fc.array(fc.constantFrom('toggle', 'fail', 'other'), { maxLength: 20 });
    await fc.assert(
      fc.property(fc.nat(1000), steps, async (others, steps) => {
        const { store, truth, breakDown, someoneLikes } = setUp(others);
        for (const step of steps) {
          if (step === 'other') {
            someoneLikes();
            store.learn([{ id: 7, ...truth() }]);
          } else {
            breakDown(step === 'fail');
            const result = store.toggleLike(7);
            if (step === 'fail') await expect(result).rejects.toThrow('down');
            else await result;
          }
          expect(store.of(7)()).toEqual(truth());
        }
      }),
    );
  });

  it('shows the result before the server has answered', () => {
    const { store } = setUp(4);
    const likes = store.of(7);
    void store.toggleLike(7);
    expect(likes()).toEqual({ likes: 5, liked: true, comments: 3 });
  });

  it('counts comments', () => {
    const { store } = setUp(4);
    store.countComments(7, 1);
    store.countComments(7, 1);
    store.countComments(7, -1);
    expect(store.of(7)()).toEqual({ likes: 4, liked: false, comments: 4 });
  });

  it('tells everybody who shows the post', async () => {
    const { store } = setUp(4);
    const [card, page] = [store.of(7), store.of(7)];
    await store.toggleLike(7);
    expect(card()).toEqual({ likes: 5, liked: true, comments: 3 });
    expect(page()).toEqual({ likes: 5, liked: true, comments: 3 });
  });
});
