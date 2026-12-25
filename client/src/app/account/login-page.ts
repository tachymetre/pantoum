import { Component, inject, input, signal } from '@angular/core';
import { email, form, FormRoot, required } from '@angular/forms/signals';
import { Router, RouterLink } from '@angular/router';
import { formErrors } from '../api/errors';
import { type Credentials, Session } from '../session/session';
import { Header } from '../shell/header';
import { FIELD } from '../ui/field-error';

@Component({
  selector: 'app-login-page',
  imports: [FIELD, FormRoot, Header, RouterLink],
  templateUrl: './login-page.html',
  styleUrl: './account.css',
})
export class LoginPage {
  private readonly session = inject(Session);
  private readonly router = inject(Router);
  private readonly credentials = signal<Credentials>({ email: '', password: '', remember: false });

  /** Where the visitor wanted to go. */
  readonly next = input<string>();

  protected readonly form = form(
    this.credentials,
    (path) => {
      required(path.email, { message: 'Please enter your email address.' });
      email(path.email, { message: 'This does not look like an email address.' });
      required(path.password, { message: 'Please enter your password.' });
    },
    {
      submission: {
        action: async (fields) => {
          try {
            await this.session.logIn(this.credentials());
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
