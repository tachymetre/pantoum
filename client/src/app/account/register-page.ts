import { Component, inject, input, signal } from '@angular/core';
import { email, form, FormRoot, maxLength, minLength, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { formErrors } from '../api/errors';
import { type Registration, Session } from '../session/session';
import { Header } from '../shell/header';
import { FIELD } from '../ui/field-error';

@Component({
  selector: 'app-register-page',
  imports: [FIELD, FormRoot, Header, RouterLink],
  templateUrl: './register-page.html',
  styleUrl: './account.css',
})
export class RegisterPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly registration = signal<Registration>({ name: '', email: '', password: '' });

  /** Where the visitor wanted to go. */
  readonly next = input<string>();

  protected readonly form = form(
    this.registration,
    (path) => {
      required(path.name, { message: 'Please tell us your name.' });
      maxLength(path.name, 50, { message: 'Please use at most 50 characters.' });
      required(path.email, { message: 'Please enter your email address.' });
      email(path.email, { message: 'This does not look like an email address.' });
      required(path.password, { message: 'Please choose a password.' });
      minLength(path.password, 8, { message: 'Please use at least 8 characters.' });
    },
    {
      submission: {
        action: async (fields) => {
          try {
            await this.session.register(this.registration());
          } catch (error) {
            return formErrors(error, fields);
          }
          await this.router.navigateByUrl(this.next() ?? '/', { replaceUrl: true });
          return undefined;
        },
        onInvalid: (fields) => {
          fields().errorSummary()[0]?.fieldTree().focusBoundControl();
        },
      },
    },
  );
}
