import { Component, computed, inject, input, linkedSignal, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { CommentsApi } from '../api/comments-api';
import { messageOf } from '../api/errors';
import type { Comment, Post } from '../api/types';
import { withEmoji } from '../document/smileys';
import { Session } from '../session/session';
import { Avatar } from '../ui/avatar';
import { Bubble } from '../ui/bubble';
import { Notice } from '../ui/notice';
import { TimeAgo } from '../ui/time-ago';
import { ReactionsStore } from './reactions';

/** What people say about a post. */
@Component({
  selector: 'app-comments',
  imports: [Avatar, Bubble, RouterLink, TimeAgo],
  templateUrl: './comments.html',
  styleUrl: './comments.css',
})
export class Comments {
  private readonly api = inject(CommentsApi);
  private readonly notice = inject(Notice);
  private readonly reactions = inject(ReactionsStore);

  readonly post = input.required<Post>();

  protected readonly user = inject(Session).user;
  protected readonly comments = linkedSignal(() => this.post().conversation.comments);
  protected readonly next = linkedSignal(() => this.post().conversation.next);
  protected readonly count = computed(() => this.reactions.of(this.post().id)().comments);
  protected readonly isBusy = signal(false);
  protected readonly address = computed(() => `/post/${this.post().id}#comments`);

  protected loadMore(): Promise<void> {
    return this.attempt(async () => {
      const page = await firstValueFrom(this.api.list(this.post().id, this.next() ?? 0));
      this.comments.update((comments) => merge(comments, page.comments));
      this.next.set(page.next);
    });
  }

  protected send(event: Event, field: HTMLTextAreaElement): void {
    event.preventDefault();
    const body = withEmoji(field.value.trim());
    if (body === '') {
      field.focus();
      return;
    }
    void this.attempt(async () => {
      const comment = await firstValueFrom(this.api.create(this.post().id, body));
      this.comments.update((comments) => merge(comments, [comment]));
      this.reactions.countComments(this.post().id, 1);
      field.value = '';
    });
  }

  protected remove({ id }: Comment): Promise<void> {
    return this.attempt(async () => {
      await firstValueFrom(this.api.delete(id));
      this.comments.update((comments) => comments.filter((comment) => comment.id !== id));
      this.reactions.countComments(this.post().id, -1);
    });
  }

  private async attempt(action: () => Promise<void>): Promise<void> {
    this.isBusy.set(true);
    try {
      await action();
    } catch (error) {
      this.notice.show(messageOf(error));
    } finally {
      this.isBusy.set(false);
    }
  }
}

/** A new comment can be there already when the pages before it are loaded. */
function merge(comments: readonly Comment[], more: readonly Comment[]): readonly Comment[] {
  const all = new Map([...comments, ...more].map((comment) => [comment.id, comment]));
  return [...all.values()].sort((a, b) => a.id - b.id);
}
