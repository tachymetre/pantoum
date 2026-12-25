import { inject, Service, signal, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import type { Likes, PostLink } from '../api/types';

/**
 * Remembers the likes of every post that the visitor has seen. So all places that show a post agree, and the newest
 * answer of the server wins, no matter who asked for it.
 */
@Service()
export class LikesStore {
  private readonly api = inject(PostsApi);
  private readonly known = new Map<number, WritableSignal<Likes>>();

  /** Fresh from the server. */
  learn(posts: readonly (Likes & Pick<PostLink, 'id'>)[]): void {
    for (const { id, likes, liked } of posts) {
      const known = this.known.get(id);
      if (known) known.set({ likes, liked });
      else this.known.set(id, signal({ likes, liked }));
    }
  }

  of(id: number): WritableSignal<Likes> {
    let likes = this.known.get(id);
    if (!likes) this.known.set(id, (likes = signal({ likes: 0, liked: false })));
    return likes;
  }

  /** Shows the result at once, and takes it back if the server does not agree. */
  async toggle(id: number): Promise<void> {
    const state = this.of(id);
    const before = state();
    const liked = !before.liked;
    state.set({ liked, likes: before.likes + (liked ? 1 : -1) });
    try {
      state.set(await firstValueFrom(liked ? this.api.like(id) : this.api.unlike(id)));
    } catch (error) {
      state.set(before);
      throw error;
    }
  }
}
