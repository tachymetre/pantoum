import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Guestbook, Message } from './types';

@Service()
export class GuestbookApi {
  private readonly http = inject(HttpClient);

  /** @param before The oldest entry that is there already. */
  list(host: string, before: number): Observable<Guestbook> {
    return this.http.get<Guestbook>(addressOf(host), { params: { before } });
  }

  write(host: string, body: string): Observable<Message> {
    return this.http.post<Message>(addressOf(host), { body });
  }

  delete(entry: number): Observable<unknown> {
    return this.http.delete(`/api/v1/guestbook/${entry}`);
  }
}

const addressOf = (host: string) => `/api/v1/users/${encodeURIComponent(host)}/guestbook`;
