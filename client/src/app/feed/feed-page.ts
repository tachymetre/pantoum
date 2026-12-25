import { Component, computed, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Highlights } from '../api/types';
import { Header } from '../shell/header';
import { Sidebar } from '../shell/sidebar';
import { Feed } from './feed';
import { PostCard } from './post-card';
import { PostList } from './post-list';

@Component({
  selector: 'app-feed-page',
  imports: [Header, PostCard, PostList, RouterLink, Sidebar],
  templateUrl: './feed-page.html',
  styleUrl: './feed-page.css',
})
export class FeedPage {
  readonly highlights = input.required<Highlights>();

  protected readonly feed = inject(Feed);

  protected readonly heading = computed(() => {
    const { from, search, tag } = this.feed.filter();
    if (search) return `Stories with “${search}”`;
    if (from) return 'Stories of your friends';
    if (!tag) return '';
    const known = this.feed.posts()[0]?.tags.find(({ slug }) => slug === tag);
    return `Stories about ${known?.name ?? tag}`;
  });
  protected readonly nothing = computed(() =>
    this.feed.filter().from
      ? 'If you like what somebody writes, add them as a friend. The button is next to their name.'
      : 'There is nothing here yet.',
  );
}
