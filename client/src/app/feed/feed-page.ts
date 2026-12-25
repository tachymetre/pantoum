import {
  afterRenderEffect,
  Component,
  computed,
  type ElementRef,
  inject,
  input,
  viewChild,
} from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Highlights } from '../api/types';
import { Header } from '../shell/header';
import { Sidebar } from '../shell/sidebar';
import { Feed } from './feed';
import { PostCard } from './post-card';

@Component({
  selector: 'app-feed-page',
  imports: [Header, PostCard, RouterLink, Sidebar],
  templateUrl: './feed-page.html',
  styleUrl: './feed-page.css',
})
export class FeedPage {
  private readonly end = viewChild<ElementRef<HTMLElement>>('end');

  readonly highlights = input.required<Highlights>();

  protected readonly feed = inject(Feed);

  protected readonly heading = computed(() => {
    const { search, tag, author } = this.feed.filter();
    const posts = this.feed.posts();
    if (search) return `Stories with “${search}”`;
    if (author) return `Stories by ${posts[0]?.author.name ?? author}`;
    if (tag) {
      const known = posts[0]?.tags.find(({ slug }) => slug === tag);
      return `Stories about ${known?.name ?? tag}`;
    }
    return '';
  });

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
