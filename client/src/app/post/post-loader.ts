import { HttpErrorResponse } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { shareReplay, tap, throwError, type Observable } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import type { Post } from '../api/types';
import { hasPlayers, Players } from '../document/players';
import { FriendsStore } from '../friends/friends-store';
import { ReactionsStore } from './reactions';

/** How long a post may wait for its reader, in milliseconds. */
const FRESH = 30_000;

interface Early {
  readonly post: Observable<Post>;
  readonly at: number;
  readonly edition: string;
}

/** Loads posts, if possible before they are needed: when the pointer rests on a link, a click is likely to follow. */
@Service()
export class PostLoader {
  private readonly api = inject(PostsApi);
  private readonly likes = inject(ReactionsStore);
  private readonly friends = inject(FriendsStore);
  private readonly players = inject(Players);
  private readonly early = new Map<number, Early>();

  prefetch(id: number): void {
    if (this.isFresh(this.early.get(id))) return;

    const post = this.request(id).pipe(shareReplay(1));
    this.early.set(id, { post, at: Date.now(), edition: this.api.edition });
    post.subscribe({ error: () => this.early.delete(id) });
  }

  load(id: number): Observable<Post> {
    const known = this.early.get(id);
    this.early.delete(id);
    return this.isFresh(known) ? known.post : this.request(id);
  }

  /** What the answer says is news at the moment when it arrives. Later, the visitor may have changed it. */
  private request(id: number): Observable<Post> {
    return this.api.get(id).pipe(
      tap((post) => {
        this.likes.learn([post]);
        this.friends.learn(post.author.handle, post.isByFriend);
      }),
      this.players.loadFor(({ body }) => hasPlayers(body)),
    );
  }

  private isFresh(known: Early | undefined): known is Early {
    return known?.edition === this.api.edition && Date.now() - known.at < FRESH;
  }
}

export const loadPost: ResolveFn<Post> = ({ paramMap }) => {
  const id = Number(paramMap.get('id'));
  return Number.isSafeInteger(id) && id > 0
    ? inject(PostLoader).load(id)
    : throwError(() => new HttpErrorResponse({ status: 404 }));
};
