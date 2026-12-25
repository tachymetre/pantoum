import { Component, inject, input, linkedSignal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { FriendsApi } from '../api/friends-api';
import type { Friends } from '../api/types';
import { injectAttempts } from '../ui/attempts';
import { Avatar } from '../ui/avatar';

/** Whom somebody has added as a friend. The latest ones come first. */
@Component({
  selector: 'app-friends-box',
  imports: [Avatar, RouterLink],
  template: `
    @if (people().length > 0) {
      <ul>
        @for (person of people(); track person.handle) {
          <li>
            <a [routerLink]="'/@' + person.handle">
              <app-avatar [avatar]="person.avatar" />
              <span>{{ person.name }}</span>
            </a>
          </li>
        }
      </ul>
    } @else {
      <p>Nobody yet.</p>
    }
    @if (next()) {
      <button type="button" class="button plain" [disabled]="isBusy()" (click)="loadMore()">
        Show more friends
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.25rem;
    }

    ul {
      display: grid;
      grid-template-columns: repeat(auto-fill, minmax(4.75rem, 1fr));
      gap: 1rem 0.5rem;
    }

    a {
      display: grid;
      justify-items: center;
      gap: 0.375rem;
      color: var(--ink);
      font-size: 0.875rem;
      line-height: 1.25;
      text-align: center;
    }

    app-avatar {
      --size: 3.25rem;
    }

    span {
      max-width: 100%;
      overflow-wrap: anywhere;
    }

    p {
      color: var(--ink-soft);
    }

    @media (prefers-reduced-motion: no-preference) {
      app-avatar {
        transition: scale 160ms ease-out;
      }

      a:hover app-avatar {
        scale: 1.12;
      }
    }
  `,
})
export class FriendsBox {
  private readonly api = inject(FriendsApi);
  private readonly attempts = injectAttempts();

  /** The handle of the one whose friends they are. */
  readonly owner = input.required<string>();
  readonly friends = input.required<Friends>();

  protected readonly isBusy = this.attempts.isBusy;
  protected readonly people = linkedSignal(() => this.friends().people);
  protected readonly next = linkedSignal(() => this.friends().next);

  protected async loadMore(): Promise<void> {
    await this.attempts.attempt(async () => {
      const more = await firstValueFrom(this.api.list(this.owner(), this.next() ?? 0));
      this.people.update((people) => [...people, ...more.people]);
      this.next.set(more.next);
    });
  }
}
