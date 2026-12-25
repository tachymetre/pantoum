import { Component, input, output } from '@angular/core';
import { RouterLink } from '@angular/router';
import type { Message } from '../api/types';
import { Avatar } from './avatar';
import { Bubble } from './bubble';
import { TimeAgo } from './time-ago';

/** What people have written, below a story or in a guestbook. */
@Component({
  selector: 'app-messages',
  imports: [Avatar, Bubble, RouterLink, TimeAgo],
  template: `
    <ol>
      @for (message of messages(); track message.id) {
        <li>
          <app-avatar [avatar]="message.author.avatar" />
          <app-bubble>
            <p class="who">
              <a [routerLink]="'/@' + message.author.handle">{{ message.author.name }}</a>
              <time [attr.datetime]="message.createdAt">{{ message.createdAt | timeAgo }}</time>
              @if (message.removable) {
                <button
                  type="button"
                  [attr.aria-label]="'Remove the ' + name() + ' of ' + message.author.name"
                  [disabled]="isBusy()"
                  (click)="removed.emit(message)"
                >
                  Remove
                </button>
              }
            </p>
            <p class="body">{{ message.body }}</p>
          </app-bubble>
        </li>
      }
    </ol>
  `,
  styles: `
    ol {
      display: grid;
      gap: 1rem;
      margin: 0;
      padding: 0;
      list-style: none;
    }

    li {
      display: flex;
      align-items: start;
      gap: 1rem;
    }

    .who {
      display: flex;
      flex-wrap: wrap;
      align-items: baseline;
      gap: 0 0.75rem;
      font-size: 0.875rem;
    }

    .who a {
      color: var(--ink);
      font-weight: 600;
    }

    .who time {
      color: var(--ink-soft);
    }

    .who button {
      padding: 0;
      border: 0;
      background: none;
      color: var(--ink-soft);
      text-decoration: underline;
    }

    .body {
      overflow-wrap: anywhere;
      white-space: pre-line;
    }

    @container (width < 32rem) {
      li {
        gap: 0.75rem;
      }

      app-avatar {
        --size: 2rem;
      }
    }
  `,
})
export class Messages {
  readonly messages = input.required<readonly Message[]>();
  /** What one of them is called. */
  readonly name = input.required<string>();
  readonly isBusy = input(false);
  readonly removed = output<Message>();
}
