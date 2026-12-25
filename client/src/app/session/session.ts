import { HttpClient } from '@angular/common/http';
import {
  computed,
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
  /** How many notifications the user has not read. */
  readonly news: number;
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

const GUEST: SessionResponse = { user: null, news: 0 };

const SESSION = makeStateKey<SessionResponse>('session');

/** Knows who is logged in. */
@Service()
export class Session {
  private readonly http = inject(HttpClient);
  private readonly state = inject(TransferState);
  private readonly isServer = isPlatformServer(inject(PLATFORM_ID));
  private readonly cookies = inject(REQUEST)?.headers.get('cookie');
  private readonly current = signal(GUEST);

  readonly user = computed(() => this.current().user);
  readonly news = computed(() => this.current().news);

  /** Finds out who is there before the app starts. The browser takes over what the server knows already. */
  async restore(): Promise<void> {
    if (this.state.hasKey(SESSION)) {
      this.current.set(this.state.get(SESSION, GUEST));
      return;
    }
    // Without cookies, it can only be a guest.
    if (!this.isServer || this.cookies) this.current.set(await this.load(GUEST));
    if (this.isServer) this.state.set(SESSION, this.current());
  }

  /** Asks again. If nobody answers, everything stays as it is. */
  async refresh(): Promise<void> {
    this.current.set(await this.load(this.current()));
  }

  async logIn(credentials: Credentials): Promise<void> {
    this.current.set(await this.send('session', credentials));
  }

  async register(registration: Registration): Promise<void> {
    this.current.set(await this.send('users', registration));
  }

  async logOut(): Promise<void> {
    await firstValueFrom(this.http.delete('/api/v1/session'));
    this.current.set(GUEST);
  }

  /** The user has a new name or a new avatar. */
  update({ name, handle, avatar }: Author): void {
    this.current.update((session) => ({ ...session, user: { name, handle, avatar } }));
  }

  /** The user has read all news. */
  catchUp(): void {
    this.current.update((session) => ({ ...session, news: 0 }));
  }

  /** The session has ended without us. */
  expire(): void {
    this.current.set(GUEST);
  }

  private async load(otherwise: SessionResponse): Promise<SessionResponse> {
    try {
      return await firstValueFrom(
        this.http.get<SessionResponse>('/api/v1/session', { transferCache: false }),
      );
    } catch {
      // Reading works without a session, so this is no reason to show nothing at all.
      return otherwise;
    }
  }

  private send(path: string, body: object): Promise<SessionResponse> {
    return firstValueFrom(this.http.post<SessionResponse>(`/api/v1/${path}`, body));
  }
}
