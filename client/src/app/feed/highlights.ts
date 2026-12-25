import { inject, Service } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { catchError, of, shareReplay, type Observable } from 'rxjs';
import { PostsApi } from '../api/posts-api';
import type { Highlights } from '../api/types';

/** What the sidebar recommends. It hardly ever changes, so one visit needs it only once. */
@Service()
export class HighlightsStore {
  private readonly api = inject(PostsApi);
  private loaded?: Observable<Highlights>;

  load(): Observable<Highlights> {
    this.loaded ??= this.api.highlights().pipe(shareReplay(1));
    return this.loaded.pipe(
      catchError(() => {
        // The page is still useful without them. They get another chance on the next page.
        this.loaded = undefined;
        return of({ tags: [], posts: [], blasts: [] });
      }),
    );
  }
}

export const loadHighlights: ResolveFn<Highlights> = () => inject(HighlightsStore).load();
