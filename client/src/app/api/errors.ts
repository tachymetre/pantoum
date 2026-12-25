import { HttpErrorResponse } from '@angular/common/http';
import type { FieldTree, ValidationError } from '@angular/forms/signals';

interface ErrorBody {
  readonly message?: string;
  readonly errors?: Readonly<Record<string, readonly string[]>>;
}

/** Explains to a person what went wrong. */
export function messageOf(error: unknown): string {
  if (!(error instanceof HttpErrorResponse)) return 'Something went wrong. Please try again.';

  switch (error.status) {
    case 0:
    case 502:
      return 'Pantoum cannot be reached right now. Please try again in a moment.';
    case 401:
      return 'You are not logged in any more. Please log in and try again.';
    case 403:
      return 'You are not allowed to do that.';
    case 404:
      return 'This is gone. Maybe its author has deleted it.';
    case 422:
      return (error.error as ErrorBody).message ?? 'Please check what you have entered.';
    case 429:
      return 'That was a bit much. Please wait a minute and try again.';
    default:
      return 'Something went wrong. Please try again.';
  }
}

/** Puts what the server has to say about a form next to the fields in question. */
export function formErrors<T extends object>(
  error: unknown,
  form: FieldTree<T>,
): ValidationError.WithOptionalFieldTree[] {
  const kind = 'server';
  const body = error instanceof HttpErrorResponse ? (error.error as ErrorBody | null) : null;
  const fields = form as unknown as Record<string, FieldTree<unknown> | undefined>;
  const errors = Object.entries(body?.errors ?? {}).flatMap(([key, messages]) => {
    // Laravel calls the third tag `tags.2`.
    const fieldTree = fields[key.split('.', 1)[0] ?? key];
    return messages.map((message) =>
      fieldTree ? { kind, message, fieldTree } : { kind, message },
    );
  });
  return errors.length > 0 ? errors : [{ kind, message: messageOf(error) }];
}
