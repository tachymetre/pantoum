import { Component, computed, inject, input } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../session/session';
import { injectAttempts } from '../ui/attempts';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { FriendsStore } from './friends-store';

/** Adds somebody as a friend of the visitor, or removes them again. */
@Component({
  selector: 'app-friend-button',
  imports: [Icon],
  template: `
    <button
      type="button"
      class="button plain"
      [title]="isFriend() ? 'Remove from your friends' : 'See their stories first'"
      [disabled]="isBusy()"
      (click)="toggle()"
    >
      <app-icon [path]="isFriend() ? icons.friend : icons.addFriend" />
      {{ isFriend() ? 'Your friend' : 'Add as friend' }}
    </button>
  `,
  styles: `
    button {
      min-height: 2.25rem;
      padding-inline: 0.875rem;
      font-size: 0.9375rem;
    }
  `,
})
export class FriendButton {
  private readonly store = inject(FriendsStore);
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly attempts = injectAttempts();

  readonly handle = input.required<string>();

  protected readonly icons = icons;
  protected readonly isFriend = computed(() => this.store.of(this.handle())());
  protected readonly isBusy = this.attempts.isBusy;

  protected async toggle(): Promise<void> {
    if (this.session.user()) {
      await this.attempts.attempt(() => this.store.toggle(this.handle()));
    } else {
      await this.router.navigate(['/login'], { queryParams: { next: this.router.url } });
    }
  }
}
