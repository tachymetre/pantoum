import { afterRenderEffect, Component, type ElementRef, inject, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { Feed } from './feed';
import { PostCard } from './post-card';

/** The posts of the feed. More of them come before the visitor reaches the end. */
@Component({
  selector: 'app-post-list',
  imports: [PostCard, RouterLink],
  template: `
    @for (post of feed.posts(); track post.id) {
      <app-post-card [post]="post" [isUrgent]="$index < 2" />
    } @empty {
      <p class="nothing">There is nothing here yet.</p>
    }
    @if (feed.next(); as next) {
      <p #end class="end" aria-live="polite">
        @if (feed.status() === 'failed') {
          That did not work.
          <button type="button" class="button plain" (click)="feed.loadMore()">Try again</button>
        } @else {
          <a
            class="button plain"
            [routerLink]="[]"
            queryParamsHandling="merge"
            [queryParams]="{ before: next }"
            (click)="loadMore($event)"
            >{{ feed.status() === 'loading' ? 'Loading…' : 'Load more' }}</a
          >
        }
      </p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
    }

    .nothing,
    .end {
      padding: 2rem 1rem;
      color: var(--ink-soft);
      text-align: center;
    }
  `,
})
export class PostList {
  private readonly end = viewChild<ElementRef<HTMLElement>>('end');

  protected readonly feed = inject(Feed);

  constructor() {
    afterRenderEffect((onCleanup) => {
      const end = this.end()?.nativeElement;
      // Look again after every page: it may have been too short to push the end out of sight.
      this.feed.posts();
      if (!end || typeof IntersectionObserver === 'undefined') return;

      const observer = new IntersectionObserver(
        ([entry]) => {
          if (entry?.isIntersecting && this.feed.status() === 'ready') void this.feed.loadMore();
        },
        // Start early enough that the visitor never gets to see the end.
        { rootMargin: '1000px' },
      );
      observer.observe(end);
      onCleanup(() => {
        observer.disconnect();
      });
    });
  }

  protected loadMore(event: Event): void {
    event.preventDefault();
    void this.feed.loadMore();
  }
}
