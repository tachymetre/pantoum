import { TestBed } from '@angular/core/testing';
import * as fc from 'fast-check';
import { of, throwError } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import { LikesStore } from './likes';

describe('LikesStore', () => {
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
    const store = TestBed.inject(LikesStore);
    store.learn([{ id: 7, likes: others, liked: false }]);
    return {
      store,
      truth: () => ({ likes: others + mine, liked: mine === 1 }),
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
            const result = store.toggle(7);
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
    void store.toggle(7);
    expect(likes()).toEqual({ likes: 5, liked: true });
  });

  it('tells everybody who shows the post', async () => {
    const { store } = setUp(4);
    const [card, page] = [store.of(7), store.of(7)];
    await store.toggle(7);
    expect(card()).toEqual({ likes: 5, liked: true });
    expect(page()).toEqual({ likes: 5, liked: true });
  });
});
