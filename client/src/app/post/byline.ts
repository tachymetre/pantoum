import { Component, input } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { PostSummary } from '../api/types';
import { Avatar } from '../ui/avatar';
import { ExactTime, TimeAgo } from '../ui/time-ago';

/** Who wrote a post, and when. */
@Component({
  selector: 'app-byline',
  imports: [Avatar, ExactTime, RouterLink, TimeAgo],
  template: `
    <app-avatar [avatar]="post().author.avatar" />
    <div>
      <a [routerLink]="'/@' + post().author.handle">{{ post().author.name }}</a>
      <p>
        <time [attr.datetime]="post().publishedAt" [title]="post().publishedAt | exactTime">{{
          post().publishedAt | timeAgo
        }}</time>
        · <span>{{ post().minutes }} min read</span>
      </p>
    </div>
    <ng-content />
  `,
  styles: `
    :host {
      display: flex;
      align-items: center;
      gap: 0.75rem;
      line-height: 1.35;
    }

    a {
      font-weight: 600;
    }

    p {
      color: var(--ink-soft);
      font-size: 0.875rem;
    }

    span {
      white-space: nowrap;
    }
  `,
})
export class Byline {
  readonly post = input.required<PostSummary>();
}
