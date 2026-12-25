import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Highlights } from '../api/types';
import { Header } from '../shell/header';
import { Sidebar } from '../shell/sidebar';
import { Feed } from './feed';
import { PostList } from './post-list';

@Component({
  selector: 'app-feed-page',
  imports: [Header, PostList, RouterLink, Sidebar],
  templateUrl: './feed-page.html',
  styleUrl: './feed-page.css',
})
export class FeedPage {
  readonly highlights = input.required<Highlights>();

  protected readonly feed = inject(Feed);

  protected readonly heading = computed(() => {
    const { search, tag } = this.feed.filter();
    if (search) return `Stories with “${search}”`;
    if (!tag) return '';
    const known = this.feed.posts()[0]?.tags.find(({ slug }) => slug === tag);
    return `Stories about ${known?.name ?? tag}`;
  });
}
