import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PostSummary } from '../api/types';
import { Backdrop } from '../look/backdrop';
import { Paper } from '../look/paper';
import { Byline } from '../post/byline';
import { CommentCount } from '../post/comment-count';
import { LikeButton } from '../post/like-button';
import { PostLoader } from '../post/post-loader';
import { TagList } from '../post/tag-list';

@Component({
  selector: 'app-post-card',
  imports: [Backdrop, Byline, CommentCount, LikeButton, Paper, RouterLink, TagList],
  // Like the page of the story, only smaller.
  template: `
    <app-backdrop [theme]="post().theme" [isLazy]="!isUrgent()">
      <article [appPaper]="post().theme" [attr.aria-labelledby]="'post-' + post().id">
        <h2 [id]="'post-' + post().id" [style.view-transition-name]="'post-' + post().id">
          <a
            class="title"
            data-testid="post-title"
            [routerLink]="['/post', post().id]"
            (pointerenter)="loader.prefetch(post().id)"
            (focus)="loader.prefetch(post().id)"
            >{{ post().title }}</a
          >
        </h2>
        <app-byline [post]="post()" />
        @if (post().cover; as cover) {
          <!-- It says nothing that the title does not say. -->
          <img
            alt=""
            [attr.loading]="isUrgent() ? 'eager' : 'lazy'"
            decoding="async"
            sizes="(width < 40rem) 6rem, 10rem"
            [attr.srcset]="cover.srcset"
            [src]="cover.still ?? cover.src"
            [style.background-image]="'url(' + cover.placeholder + ')'"
          />
        }
        <p class="excerpt">{{ post().excerpt }}</p>
        <footer>
          <app-like-button [post]="post().id" />
          <app-comment-count [post]="post().id" />
          @if (post().tags.length > 0) {
            <app-tag-list [tags]="post().tags" />
          }
        </footer>
      </article>
    </app-backdrop>
  `,
  styleUrl: './post-card.css',
})
export class PostCard {
  readonly post = input.required<PostSummary>();
  /** Whether visitors see it at once, without scrolling. */
  readonly isUrgent = input(false);

  protected readonly loader = inject(PostLoader);
}
