import { inject, Service, signal, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FriendsApi } from '../api/friends-api';

/** Remembers who is a friend of the visitor, so that all places that show it agree. */
@Service()
export class FriendsStore {
  private readonly api = inject(FriendsApi);
  private readonly known = new Map<string, WritableSignal<boolean>>();
  /** How new that is, by the clock of `performance.now()`. */
  private readonly times = new Map<string, number>();

  /**
   * Remembers what the server has answered, unless something newer is known.
   *
   * @param asked When the server was asked. It did not know yet what the visitor has changed after that.
   */
  learn(handle: string, isFriend: boolean, asked: number): void {
    if (asked >= (this.times.get(handle) ?? 0)) this.change(handle, isFriend, asked);
  }

  of(handle: string): WritableSignal<boolean> {
    let isFriend = this.known.get(handle);
    if (!isFriend) {
      isFriend = signal(false);
      this.known.set(handle, isFriend);
    }
    return isFriend;
  }

  /** Shows the result at once, and takes it back if the server does not agree. */
  async toggle(handle: string): Promise<void> {
    const isFriend = this.of(handle)();
    this.change(handle, !isFriend);
    try {
      await firstValueFrom(isFriend ? this.api.remove(handle) : this.api.add(handle));
      // Only now, the server knows it for sure. Whoever has asked in the meantime may have heard the opposite.
      this.change(handle, !isFriend);
    } catch (error) {
      this.change(handle, isFriend);
      throw error;
    }
  }

  private change(handle: string, isFriend: boolean, time = performance.now()): void {
    this.times.set(handle, time);
    this.of(handle).set(isFriend);
  }
}
