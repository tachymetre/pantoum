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

  /** Fresh from the server. */
  learn(posts: readonly (Reactions & Pick<PostSummary, 'id'>)[]): void {
    for (const { id, likes, liked, comments } of posts) this.of(id).set({ likes, liked, comments });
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
    const state = this.of(id);
    const { likes, liked } = state();
    const change = (change: Partial<Reactions>) => {
      state.update((reactions) => ({ ...reactions, ...change }));
    };
    change({ liked: !liked, likes: likes + (liked ? -1 : 1) });
    try {
      change(await firstValueFrom(liked ? this.api.unlike(id) : this.api.like(id)));
    } catch (error) {
      change({ likes, liked });
      throw error;
    }
  }

  /** Somebody has said something, or has taken it back. */
  countComments(id: number, difference: 1 | -1): void {
    this.of(id).update((reactions) => ({
      ...reactions,
      comments: reactions.comments + difference,
    }));
  }
}
