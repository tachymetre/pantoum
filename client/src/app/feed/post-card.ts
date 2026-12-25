import { Component, inject, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PostSummary } from '../api/types';
import { Byline } from '../post/byline';
import { LikeButton } from '../post/like-button';
import { PostLoader } from '../post/post-loader';
import { TagList } from '../post/tag-list';

@Component({
  selector: 'app-post-card',
  imports: [Byline, LikeButton, RouterLink, TagList],
  template: `
    <article [attr.aria-labelledby]="'post-' + post().id">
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
          loading="lazy"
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
        @if (post().tags.length > 0) {
          <app-tag-list [tags]="post().tags" />
        }
      </footer>
    </article>
  `,
  styleUrl: './post-card.css',
})
export class PostCard {
  readonly post = input.required<PostSummary>();

  protected readonly loader = inject(PostLoader);
}
