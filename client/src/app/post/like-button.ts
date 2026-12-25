import { Component, computed, inject, input, signal } from '@angular/core';
import { Router } from '@angular/router';
import { messageOf } from '../api/errors';
import { Session } from '../session/session';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { Notice } from '../ui/notice';
import { ReactionsStore } from './reactions';

@Component({
  selector: 'app-like-button',
  imports: [Icon],
  template: `
    <button
      type="button"
      [attr.aria-pressed]="likes().liked"
      [disabled]="isBusy()"
      (click)="toggle()"
    >
      <app-icon [path]="icons.star" />
      {{ likes().likes }} {{ likes().likes === 1 ? 'like' : 'likes' }}
    </button>
  `,
  styles: `
    button {
      display: inline-flex;
      align-items: center;
      gap: 0.375rem;
      min-height: 2rem;
      margin: 0 -0.5rem;
      padding: 0.25rem 0.5rem;
      border: 0;
      border-radius: 0.5rem;
      background: none;
      color: var(--ink-soft);
      font-variant-numeric: tabular-nums;
    }

    button:hover {
      background: var(--surface-hover);
    }

    [aria-pressed='true'] {
      color: var(--positive);
      font-weight: 600;

      app-icon {
        --fill: currentColor;
      }
    }

    @media (prefers-reduced-motion: no-preference) {
      [aria-pressed='true'] app-icon {
        animation: pop 350ms ease-out;
      }

      @keyframes pop {
        40% {
          scale: 1.5;
          rotate: 72deg;
        }

        to {
          rotate: 72deg;
        }
      }
    }
  `,
})
export class LikeButton {
  private readonly store = inject(ReactionsStore);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly notice = inject(Notice);

  readonly post = input.required<number>();

  protected readonly icons = icons;
  protected readonly likes = computed(() => this.store.of(this.post())());
  protected readonly isBusy = signal(false);

  protected async toggle(): Promise<void> {
    if (!this.session.user()) {
      await this.router.navigate(['/login'], { queryParams: { next: this.router.url } });
      return;
    }

    this.isBusy.set(true);
    try {
      await this.store.toggleLike(this.post());
    } catch (error) {
      this.notice.show(messageOf(error));
    } finally {
      this.isBusy.set(false);
    }
  }
}
