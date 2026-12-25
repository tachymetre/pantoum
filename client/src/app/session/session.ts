import { HttpClient } from '@angular/common/http';
import {
  inject,
  makeStateKey,
  PLATFORM_ID,
  REQUEST,
  Service,
  signal,
  TransferState,
} from '@angular/core';
import { isPlatformServer } from '@angular/common';
import { firstValueFrom } from 'rxjs';
import type { Author } from '../api/types';

interface SessionResponse {
  readonly user: Author | null;
}

export interface Credentials {
  readonly email: string;
  readonly password: string;
  readonly remember: boolean;
}

export interface Registration {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

const USER = makeStateKey<Author | null>('user');

/** Knows who is logged in. */
@Service()
export class Session {
  private readonly http = inject(HttpClient);
  private readonly state = inject(TransferState);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));
  private readonly cookies = inject(REQUEST)?.headers.get('cookie');
  private readonly currentUser = signal<Author | null>(null);

  readonly user = this.currentUser.asReadonly();

  /** Finds out who is there before the app starts. The browser takes over what the server knows already. */
  async restore(): Promise<void> {
    if (this.state.hasKey(USER)) {
      this.currentUser.set(this.state.get(USER, null));
      return;
    }
    // Without cookies, it can only be a guest.
    if (!this.isServer || this.cookies) this.currentUser.set(await this.load());
    if (this.isServer) this.state.set(USER, this.currentUser());
  }

  async logIn(credentials: Credentials): Promise<void> {
    this.currentUser.set(await this.send('session', credentials));
  }

  async register(registration: Registration): Promise<void> {
    this.currentUser.set(await this.send('users', registration));
  }

  async logOut(): Promise<void> {
    await firstValueFrom(this.http.delete('/api/v1/session'));
    this.currentUser.set(null);
  }

  /** The user has a new name or a new avatar. */
  update({ name, handle, avatar }: Author): void {
    this.currentUser.set({ name, handle, avatar });
  }

  /** The session has ended without us. */
  expire(): void {
    this.currentUser.set(null);
  }

  private async load(): Promise<Author | null> {
    try {
      const { user } = await firstValueFrom(
        this.http.get<SessionResponse>('/api/v1/session', { transferCache: false }),
      );
      return user;
    } catch {
      // Reading works without a session, so this is no reason to show nothing at all.
      return null;
    }
  }

  private async send(path: string, body: object): Promise<Author | null> {
    const { user } = await firstValueFrom(this.http.post<SessionResponse>(`/api/v1/${path}`, body));
    return user;
  }
}
