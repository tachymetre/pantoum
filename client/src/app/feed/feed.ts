import { computed, inject, Service, signal } from '@angular/core';
import { type ResolveFn, Router } from '@angular/router';
import { firstValueFrom, map, of, tap, type Observable } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import type { PostFilter, PostPage } from '../api/types';
import { ReactionsStore } from '../post/reactions';

const NOTHING: PostPage = { posts: [], next: null };

/** The list of posts on the home page. It grows while the visitor scrolls. */
@Service()
export class Feed {
  private readonly api = inject(PostsApi);
  private readonly likes = inject(ReactionsStore);

  private readonly page = signal(NOTHING);
  private readonly shown = signal<PostFilter>({});
  private readonly state = signal<'ready' | 'loading' | 'failed'>('ready');
  private key = '';

  readonly posts = computed(() => this.page().posts);
  readonly next = computed(() => this.page().next);
  readonly filter = this.shown.asReadonly();
  readonly status = this.state.asReadonly();

  /**
   * Shows the posts that match a filter.
   *
   * @param isReturn The visitor goes back in the history. Then everything is still as it was left, however far the
   *   visitor had scrolled.
   */
  open(filter: PostFilter, isReturn = false): Observable<true> {
    const key = this.keyOf(filter);
    if (isReturn && key === this.key) return of(true);

    return this.api.list(filter).pipe(
      tap((page) => {
        this.key = key;
        this.shown.set(filter);
        this.state.set('ready');
        this.likes.learn(page.posts);
        this.page.set(page);
      }),
      map(() => true),
    );
  }

  async loadMore(): Promise<void> {
    const { posts, next } = this.page();
    if (!next || this.state() === 'loading') return;

    const key = this.key;
    this.state.set('loading');
    try {
      const page = await firstValueFrom(this.api.list({ ...this.shown(), before: next }));
      // The visitor may have gone elsewhere in the meantime.
      if (key !== this.key) return;
      this.likes.learn(page.posts);
      this.page.set({ posts: [...posts, ...page.posts], next: page.next });
      this.state.set('ready');
    } catch {
      if (key === this.key) this.state.set('failed');
    }
  }

  private keyOf(filter: PostFilter): string {
    return JSON.stringify([this.api.edition, filter]);
  }
}

export const openFeed: ResolveFn<true> = ({ queryParamMap }) => {
  const read = (name: string) => queryParamMap.get(name) ?? undefined;
  // This is where "Load more" leads as long as there are no scripts.
  const before = Number(read('before'));
  const filter = {
    search: read('search'),
    tag: read('tag'),
    author: read('author'),
    before: before > 0 ? before : undefined,
  };
  return inject(Feed).open(filter, inject(Router).currentNavigation()?.trigger === 'popstate');
};
