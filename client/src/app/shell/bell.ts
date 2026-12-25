import { Component, computed, type ElementRef, inject, signal, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { messageOf } from '../api/errors';
import { NotificationsApi } from '../api/notifications-api';
import type { Notification } from '../api/types';
import { Session } from '../session/session';
import { Avatar } from '../ui/avatar';
import { Icon } from '../ui/icon';
import { icons } from '../ui/icons';
import { TimeAgo } from '../ui/time-ago';

/** When a visitor comes back to this window, the news may be this old, in milliseconds. */
const FRESH = 60_000;

/** Tells authors what others think of their stories. */
@Component({
  selector: 'app-bell',
  imports: [Avatar, Icon, RouterLink, TimeAgo],
  templateUrl: './bell.html',
  styleUrl: './bell.css',
  host: { '(document:visibilitychange)': 'comeBack()' },
})
export class Bell {
  private readonly api = inject(NotificationsApi);
  private readonly session = inject(Session);
  private readonly panel = viewChild.required<ElementRef<HTMLElement>>('panel');
  private checked = Date.now();

  protected readonly icons = icons;
  protected readonly count = this.session.news;
  protected readonly label = computed(() => {
    const count = this.count();
    return count === 0 ? 'News' : `News, ${count} of them unread`;
  });
  protected readonly notifications = signal<readonly Notification[] | undefined>(undefined);
  protected readonly error = signal('');

  protected async follow({ newState }: ToggleEvent): Promise<void> {
    if (newState !== 'open') return;
    this.error.set('');
    try {
      const notifications = await firstValueFrom(this.api.list());
      this.notifications.set(notifications);
      const [latest] = notifications;
      if (!latest || this.count() === 0) return;
      await firstValueFrom(this.api.markAsRead(latest.id));
      this.session.catchUp();
    } catch (error) {
      this.error.set(messageOf(error));
    }
  }

  /** Where to see what the news are about. */
  protected placeOf({ about, actor, post }: Notification): { path: string; fragment?: string } {
    switch (about) {
      case 'friend':
        return { path: `/@${actor.handle}` };
      case 'guestbook':
        return { path: `/@${this.session.user()?.handle ?? ''}`, fragment: 'guestbook' };
      case 'comment':
        return { path: `/post/${post?.id}`, fragment: 'comments' };
      case 'like':
        return { path: `/post/${post?.id}` };
    }
  }

  protected close(): void {
    this.panel().nativeElement.hidePopover();
  }

  protected comeBack(): void {
    if (document.hidden || Date.now() - this.checked < FRESH) return;
    this.checked = Date.now();
    void this.session.refresh();
  }
}
