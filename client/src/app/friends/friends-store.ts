import { inject, Service, signal, type WritableSignal } from '@angular/core';
import { firstValueFrom } from 'rxjs';
import { FriendsApi } from '../api/friends-api';

/** Remembers who is a friend of the visitor, so that all places that show it agree. */
@Service()
export class FriendsStore {
  private readonly api = inject(FriendsApi);
  private readonly known = new Map<string, WritableSignal<boolean>>();

  /** Fresh from the server. */
  learn(handle: string, isFriend: boolean): void {
    this.of(handle).set(isFriend);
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
    const state = this.of(handle);
    const isFriend = state();
    state.set(!isFriend);
    try {
      await firstValueFrom(isFriend ? this.api.remove(handle) : this.api.add(handle));
    } catch (error) {
      state.set(isFriend);
      throw error;
    }
  }
}
