import { inject, Service } from '@angular/core';
import type { Picture } from '../api/types';
import type { StoryDocument } from '../document/document';
import type { Theme } from '../look/theme';
import { Session } from '../session/session';

export interface Draft {
  readonly title: string;
  readonly body: StoryDocument;
  readonly tags: string;
  readonly theme: Theme | null;
  /** What the pictures in the text look like. */
  readonly pictures: readonly Picture[];
  readonly savedAt: string;
}

/**
 * Keeps what somebody is writing on their computer, until it is published. So a closed window, a lost connection or an
 * expired session costs nothing.
 */
@Service()
export class Drafts {
  private readonly session = inject(Session);

  /** @param post The id of the post that is changed, or nothing for a new one. */
  read(post?: number): Draft | null {
    try {
      return JSON.parse(localStorage.getItem(this.keyOf(post)) ?? 'null') as Draft | null;
    } catch {
      return null;
    }
  }

  /** Answers whether there was a place to save it. */
  save(draft: Omit<Draft, 'savedAt'>, post?: number): boolean {
    try {
      const savedAt = new Date().toISOString();
      localStorage.setItem(this.keyOf(post), JSON.stringify({ ...draft, savedAt }));
      return true;
    } catch {
      return false;
    }
  }

  discard(post?: number): void {
    localStorage.removeItem(this.keyOf(post));
  }

  private keyOf(post?: number): string {
    return `draft/${this.session.user()?.handle ?? ''}/${post ?? 'new'}`;
  }
}
