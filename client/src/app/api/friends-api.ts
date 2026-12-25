import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Friends } from './types';

/** Whom people have added as friends. */
@Service()
export class FriendsApi {
  private readonly http = inject(HttpClient);

  /** More friends of somebody, who have been there for longer than those before. */
  list(handle: string, before: number): Observable<Friends> {
    return this.http.get<Friends>(`/api/v1/users/${encodeURIComponent(handle)}/friends`, {
      params: { before },
    });
  }

  /** Adds somebody as a friend of the visitor. */
  add(handle: string): Observable<unknown> {
    return this.http.put(`/api/v1/friends/${encodeURIComponent(handle)}`, null);
  }

  remove(handle: string): Observable<unknown> {
    return this.http.delete(`/api/v1/friends/${encodeURIComponent(handle)}`);
  }
}
