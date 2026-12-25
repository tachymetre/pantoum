import { Component, computed, inject, input, linkedSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { CommentsApi } from '../api/comments-api';
import type { Message, Post } from '../api/types';
import { injectAttempts } from '../ui/attempts';
import { MessageForm } from '../ui/message-form';
import { Messages } from '../ui/messages';
import { ReactionsStore } from './reactions';

/** What people say about a post. */
@Component({
  selector: 'app-comments',
  imports: [MessageForm, Messages],
  template: `
    <h2 id="comments">
      @switch (count()) {
        @case (0) {
          Nobody has said anything yet
        }
        @case (1) {
          One comment
        }
        @default {
          {{ count() }} comments
        }
      }
    </h2>
    @if (comments().length > 0) {
      <app-messages
        name="comment"
        [messages]="comments()"
        [isBusy]="isBusy()"
        (removed)="remove($event)"
      />
    }
    @if (next()) {
      <button type="button" class="button plain" [disabled]="isBusy()" (click)="loadMore()">
        Show more comments
      </button>
    }
    <app-message-form
      #form
      label="Your comment"
      [maxLength]="2000"
      [address]="'/post/' + post().id + '#comments'"
      [isBusy]="isBusy()"
      (sent)="send($event, form)"
    />
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.25rem;
      container-type: inline-size;
    }

    h2 {
      font-size: 1.25rem;
      scroll-margin-top: 5rem;
    }
  `,
})
export class Comments {
  private readonly api = inject(CommentsApi);
  private readonly reactions = inject(ReactionsStore);
  private readonly attempts = injectAttempts();

  readonly post = input.required<Post>();

  protected readonly isBusy = this.attempts.isBusy;
  protected readonly comments = linkedSignal(() => this.post().conversation.comments);
  protected readonly next = linkedSignal(() => this.post().conversation.next);
  protected readonly count = computed(() => this.reactions.of(this.post().id)().comments);

  protected async loadMore(): Promise<void> {
    await this.attempts.attempt(async () => {
      const page = await firstValueFrom(this.api.list(this.post().id, this.next() ?? 0));
      this.comments.update((comments) => merge(comments, page.comments));
      this.next.set(page.next);
    });
  }

  protected async send(body: string, form: MessageForm): Promise<void> {
    const isSent = await this.attempts.attempt(async () => {
      const comment = await firstValueFrom(this.api.create(this.post().id, body));
      this.comments.update((comments) => merge(comments, [comment]));
      this.reactions.countComments(this.post().id, 1);
    });
    if (isSent) form.clear();
  }

  protected async remove({ id }: Message): Promise<void> {
    await this.attempts.attempt(async () => {
      await firstValueFrom(this.api.delete(id));
      this.comments.update((comments) => comments.filter((comment) => comment.id !== id));
      this.reactions.countComments(this.post().id, -1);
    });
  }
}

/** A new comment can be there already when the pages before it are loaded. */
function merge(comments: readonly Message[], more: readonly Message[]): readonly Message[] {
  const all = new Map([...comments, ...more].map((comment) => [comment.id, comment]));
  return [...all.values()].sort((a, b) => a.id - b.id);
}
