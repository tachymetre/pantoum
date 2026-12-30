import { computed, inject, Service, signal } from '@angular/core';
import { type ParamMap, type ResolveFn, Router } from '@angular/router';
import { firstValueFrom, map, of, tap, type Observable } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import type { PostFilter, PostPage } from '../api/types';
import { ReactionsStore } from '../post/reactions';

const NOTHING: PostPage = { fromFriends: [], posts: [], next: null };

/** So many lists are kept for visitors who go back. */
const KEPT = 5;

/** The list of posts on the home page, and on the pages of authors. It grows while the visitor scrolls. */
@Service()
export class Feed {
  private readonly api = inject(PostsApi);
  private readonly reactions = inject(ReactionsStore);

  /** The lists that the visitor has seen lately, with the latest one at the end. */
  private readonly lists = new Map<string, PostPage>();
  private readonly page = signal(NOTHING);
  private readonly shown = signal<PostFilter>({});
  private readonly state = signal<'ready' | 'loading' | 'failed'>('ready');
  private key = '';

  /** The newest ones by friends of the visitor. On the home page, they come before all others. */
  readonly fromFriends = computed(() => this.page().fromFriends);
  /** All others. Nobody needs to see the same story twice. */
  readonly posts = computed(() => {
    const { fromFriends, posts } = this.page();
    const isKnown = new Set(fromFriends.map(({ id }) => id));
    return isKnown.size === 0 ? posts : posts.filter(({ id }) => !isKnown.has(id));
  });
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
    const known = this.lists.get(key);
    if (isReturn && known) {
      this.show(key, filter, known);
      return of(true);
    }

    const asked = performance.now();
    return this.api.list(filter).pipe(
      tap((page) => {
        this.reactions.learn([...page.posts, ...page.fromFriends], asked);
        this.show(key, filter, page);
      }),
      map(() => true),
    );
  }

  async loadMore(): Promise<void> {
    const { fromFriends, posts, next } = this.page();
    if (!next || this.state() === 'loading') return;

    const key = this.key;
    const filter = this.shown();
    this.state.set('loading');
    const asked = performance.now();
    try {
      const page = await firstValueFrom(this.api.list({ ...filter, before: next }));
      // The visitor may have gone elsewhere in the meantime.
      if (key !== this.key) return;
      this.reactions.learn(page.posts, asked);
      this.show(key, filter, { fromFriends, posts: [...posts, ...page.posts], next: page.next });
    } catch {
      if (key === this.key) this.state.set('failed');
    }
  }

  private show(key: string, filter: PostFilter, page: PostPage): void {
    this.key = key;
    this.shown.set(filter);
    this.page.set(page);
    this.state.set('ready');

    this.lists.delete(key);
    this.lists.set(key, page);
    const [oldest] = this.lists.keys();
    if (this.lists.size > KEPT && oldest !== undefined) this.lists.delete(oldest);
  }

  private keyOf(filter: PostFilter): string {
    return JSON.stringify([this.api.edition, filter]);
  }
}

const isReturn = () => inject(Router).currentNavigation()?.trigger === 'popstate';

/** This is where "Load more" leads as long as there are no scripts. */
function beforeIn(queryParamMap: ParamMap): number | undefined {
  const before = Number(queryParamMap.get('before'));
  return before > 0 ? before : undefined;
}

export const openFeed: ResolveFn<true> = ({ queryParamMap }) => {
  const read = (name: string) => queryParamMap.get(name) ?? undefined;
  const filter: PostFilter = {
    search: read('search'),
    tag: read('tag'),
    from: read('from') === 'friends' ? 'friends' : undefined,
    before: beforeIn(queryParamMap),
  };
  return inject(Feed).open(filter, isReturn());
};

/** The stories on the page of their author. */
export const openAuthor: ResolveFn<true> = ({ paramMap, queryParamMap }) => {
  const filter = { author: paramMap.get('handle') ?? '', before: beforeIn(queryParamMap) };
  return inject(Feed).open(filter, isReturn());
};
