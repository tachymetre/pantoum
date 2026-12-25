import { Component, inject, input, linkedSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { GuestbookApi } from '../api/guestbook-api';
import type { Guestbook, Message } from '../api/types';
import { injectAttempts } from '../ui/attempts';
import { MessageForm } from '../ui/message-form';
import { Messages } from '../ui/messages';

/** Where guests can leave a few words on the page of somebody. The latest ones come first. */
@Component({
  selector: 'app-guestbook-box',
  imports: [MessageForm, Messages],
  template: `
    <app-message-form
      #form
      label="Your message"
      placeholder="Leave a message"
      [maxLength]="500"
      [address]="'/@' + host() + '#guestbook'"
      [isBusy]="isBusy()"
      (sent)="send($event, form)"
    />
    @if (entries().length > 0) {
      <app-messages
        name="message"
        [messages]="entries()"
        [isBusy]="isBusy()"
        (removed)="remove($event)"
      />
    } @else {
      <p class="nothing">Nobody has written anything yet.</p>
    }
    @if (next()) {
      <button type="button" class="button plain" [disabled]="isBusy()" (click)="loadMore()">
        Show older messages
      </button>
    }
  `,
  styles: `
    :host {
      display: grid;
      gap: 1.25rem;
      container-type: inline-size;
    }

    .nothing {
      color: var(--ink-soft);
    }
  `,
})
export class GuestbookBox {
  private readonly api = inject(GuestbookApi);
  private readonly attempts = injectAttempts();

  /** The handle of the one whose guestbook it is. */
  readonly host = input.required<string>();
  readonly guestbook = input.required<Guestbook>();

  protected readonly isBusy = this.attempts.isBusy;
  protected readonly entries = linkedSignal(() => this.guestbook().entries);
  protected readonly next = linkedSignal(() => this.guestbook().next);

  protected async loadMore(): Promise<void> {
    await this.attempts.attempt(async () => {
      const older = await firstValueFrom(this.api.list(this.host(), this.next() ?? 0));
      this.entries.update((entries) => [...entries, ...older.entries]);
      this.next.set(older.next);
    });
  }

  protected async send(body: string, form: MessageForm): Promise<void> {
    const isSent = await this.attempts.attempt(async () => {
      const entry = await firstValueFrom(this.api.write(this.host(), body));
      this.entries.update((entries) => [entry, ...entries]);
    });
    if (isSent) form.clear();
  }

  protected async remove({ id }: Message): Promise<void> {
    await this.attempts.attempt(async () => {
      await firstValueFrom(this.api.delete(id));
      this.entries.update((entries) => entries.filter((entry) => entry.id !== id));
    });
  }
}
