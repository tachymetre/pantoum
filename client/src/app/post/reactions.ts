import { inject, Service, signal, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import type { PostSummary } from '../api/types';

/** What people think of a post. */
export type Reactions = Pick<PostSummary, 'likes' | 'liked' | 'comments'>;

/**
 * Remembers the reactions to every post that the visitor has seen. So all places that show a post agree, and the newest
 * answer of the server wins, no matter who asked for it.
 */
@Service()
export class ReactionsStore {
  private readonly api = inject(PostsApi);
  private readonly known = new Map<number, WritableSignal<Reactions>>();
  /** How new that is, by the clock of `performance.now()`. */
  private readonly times = new Map<number, number>();

  /**
   * Remembers what the server has answered, unless something newer is known.
   *
   * @param asked When the server was asked. It did not know yet what the visitor has changed after that.
   */
  learn(posts: readonly (Reactions & Pick<PostSummary, 'id'>)[], asked: number): void {
    for (const { id, likes, liked, comments } of posts) {
      if (asked >= (this.times.get(id) ?? 0)) this.change(id, { likes, liked, comments }, asked);
    }
  }

  of(id: number): WritableSignal<Reactions> {
    let reactions = this.known.get(id);
    if (!reactions) {
      reactions = signal({ likes: 0, liked: false, comments: 0 });
      this.known.set(id, reactions);
    }
    return reactions;
  }

  /** Shows the result at once, and takes it back if the server does not agree. */
  async toggleLike(id: number): Promise<void> {
    const { likes, liked } = this.of(id)();
    this.change(id, { liked: !liked, likes: likes + (liked ? -1 : 1) });
    try {
      this.change(id, await firstValueFrom(liked ? this.api.unlike(id) : this.api.like(id)));
    } catch (error) {
      this.change(id, { likes, liked });
      throw error;
    }
  }

  /** Somebody has said something, or has taken it back. */
  countComments(id: number, difference: 1 | -1): void {
    this.change(id, { comments: this.of(id)().comments + difference });
  }

  private change(id: number, change: Partial<Reactions>, time = performance.now()): void {
    this.times.set(id, time);
    this.of(id).update((reactions) => ({ ...reactions, ...change }));
  }
}
