import { Component, type ElementRef, inject, input, output, viewChild } from '@angular/core';
import { RouterLink } from '@angular/router';
import { withEmoji } from '../document/smileys';
import { Session } from '../session/session';
import { Avatar } from './avatar';

/** Where somebody can write a message. Guests find the way to log in instead. */
@Component({
  selector: 'app-message-form',
  imports: [Avatar, RouterLink],
  template: `
    @if (user(); as user) {
      <form (submit)="send($event)">
        <app-avatar [avatar]="user.avatar" />
        <textarea
          #field
          rows="2"
          [attr.maxlength]="maxLength()"
          [attr.aria-label]="label()"
          [placeholder]="placeholder()"
        ></textarea>
        <button type="submit" class="button" [disabled]="isBusy()">Send</button>
      </form>
    } @else {
      <p><a routerLink="/login" [queryParams]="{ next: address() }">Log in</a> to say something.</p>
    }
  `,
  styles: `
    form {
      display: grid;
      grid-template-columns: auto 1fr auto;
      align-items: start;
      gap: 0.75rem;
    }

    textarea {
      width: 100%;
      min-height: 2.75rem;
      padding: 0.625rem 0.875rem;
      border: 1px solid light-dark(#8d8fa8, #6f729b);
      border-radius: 1.125rem;
      background: var(--surface);
      field-sizing: content;
      max-height: 20rem;
    }

    @container (width < 32rem) {
      app-avatar {
        display: none;
      }

      form {
        grid-template-columns: 1fr auto;
      }
    }
  `,
})
export class MessageForm {
  private readonly field = viewChild<ElementRef<HTMLTextAreaElement>>('field');

  readonly label = input.required<string>();
  readonly placeholder = input('Say something nice');
  readonly maxLength = input.required<number>();
  /** Where to come back to after logging in. */
  readonly address = input.required<string>();
  readonly isBusy = input(false);
  readonly sent = output<string>();

  protected readonly user = inject(Session).user;

  /** The text stays there until somebody says that it has arrived. */
  clear(): void {
    const field = this.field()?.nativeElement;
    if (field) field.value = '';
  }

  protected send(event: Event): void {
    event.preventDefault();
    const field = this.field()?.nativeElement;
    const body = withEmoji(field?.value.trim() ?? '');
    if (body === '') field?.focus();
    else this.sent.emit(body);
  }
}
