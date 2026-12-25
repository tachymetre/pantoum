import { inject, type Signal, signal } from '@angular/core';
import { messageOf } from '../api/errors';
import { Notice } from './notice';

export interface Attempts {
  readonly isBusy: Signal<boolean>;
  /** Tries to do something, and tells the visitor if it did not work. Resolves to whether it did. */
  attempt(action: () => Promise<void>): Promise<boolean>;
}

/** For everything that visitors can do on a page, and that can fail on the way to the server. */
export function injectAttempts(): Attempts {
  const notice = inject(Notice);
  const isBusy = signal(false);

  return {
    isBusy: isBusy.asReadonly(),
    async attempt(action) {
      isBusy.set(true);
      try {
        await action();
        return true;
      } catch (error) {
        notice.show(messageOf(error));
        return false;
      } finally {
        isBusy.set(false);
      }
    },
  };
}
