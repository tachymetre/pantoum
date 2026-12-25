import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Feed } from './feed';
import { PostCard } from './post-card';

/** The posts of the feed. More of them come before the visitor reaches the end. */
@Component({
  selector: 'app-post-list',
  imports: [PostCard],
  template: `
    @for (post of feed.posts(); track post.id) {
      <app-post-card [post]="post" [isUrgent]="isFirst() && $index < 2" />
    } @empty {
      <p class="nothing">{{ nothing() }}</p>
    }
    @if (feed.next()) {
      <p #end class="end" aria-live="polite">
        @if (feed.status() === 'failed') {
          That did not work.
          <button type="button" class="button plain" (click)="feed.loadMore()">Try again</button>
        } @else {
          <a class="button plain" [href]="older()" (click)="loadMore($event)">{{
            feed.status() === 'loading' ? 'Loading…' : 'Load more'
          }}</a>
        }
      </p>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1rem;
      container-type: inline-size;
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
  private readonly router = inject(Router);
  private readonly route = inject(ActivatedRoute);
  private readonly end = viewChild<ElementRef<HTMLElement>>('end');

  /** Whether visitors see the first of them at once, without scrolling. */
  readonly isFirst = input(true);
  /** What to say if there are none. */
  readonly nothing = input('There is nothing here yet.');
  /** Whether more of them may come without being asked. If something follows below the list, nobody would get there. */
  readonly isEndless = input(true);

  protected readonly feed = inject(Feed);
  /** For those who have no scripts. A router link would go there in any case. */
  protected readonly older = computed(() =>
    this.router
      .createUrlTree([], {
        relativeTo: this.route,
        queryParams: { before: this.feed.next() },
        queryParamsHandling: 'merge',
      })
      .toString(),
  );

  constructor() {
    afterRenderEffect((onCleanup) => {
      const end = this.end()?.nativeElement;
      // Look again after every page: it may have been too short to push the end out of sight.
      this.feed.posts();
      if (!end || !this.isEndless() || typeof IntersectionObserver === 'undefined') return;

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
