import {
  createComponent,
  EnvironmentInjector,
  inject,
  PendingTasks,
  Service,
  signal,
} from '@angular/core';
import { Router } from '@angular/router';
import { type MonoTypeOperatorFunction, switchMap } from 'rxjs';
import type { StoryDocument } from './document';
import type { PlayerKit } from './player-kit';

export function hasPlayers({ content }: StoryDocument): boolean {
  return content.some(({ type }) => type === 'player');
}

/** Loads what music and videos need. Most stories have none, so most readers never have to wait for this. */
@Service()
export class Players {
  private readonly environmentInjector = inject(EnvironmentInjector);
  private readonly router = inject(Router);
  private readonly tasks = inject(PendingTasks);
  private loading?: Promise<PlayerKit>;

  private readonly loaded = signal<PlayerKit | undefined>(undefined);
  /** As soon as somebody has loaded it. */
  readonly kit = this.loaded.asReadonly();

  load(): Promise<PlayerKit> {
    this.loading ??= this.unpack().catch((error: unknown) => {
      // The next one may have more luck.
      this.loading = undefined;
      throw error;
    });
    return this.loading;
  }

  /**
   * Holds back what a page is made of until the kit is there, so that the page appears in one piece. The first page has
   * come from the server that way already.
   */
  loadFor<T>(needsKit: (value: T) => boolean): MonoTypeOperatorFunction<T> {
    return switchMap(async (value) => {
      if (this.router.navigated && needsKit(value)) await this.load();
      return value;
    });
  }

  private async unpack(): Promise<PlayerKit> {
    // The server must not send the page before the story is there.
    const isDone = this.tasks.add();
    try {
      const { PlayerKit } = await import('./player-kit');
      const { instance } = createComponent(PlayerKit, {
        environmentInjector: this.environmentInjector,
      });
      this.loaded.set(instance);
      return instance;
    } finally {
      isDone();
    }
  }
}
