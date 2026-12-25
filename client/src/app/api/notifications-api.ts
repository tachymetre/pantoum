import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { map, type Observable } from 'rxjs';
import type { Notification } from './types';

@Service()
export class NotificationsApi {
  private readonly http = inject(HttpClient);

  /** The latest ones first. */
  list(): Observable<readonly Notification[]> {
    return this.http
      .get<{ notifications: readonly Notification[] }>('/api/v1/notifications')
      .pipe(map(({ notifications }) => notifications));
  }

  /** @param until The latest one that the visitor has seen. */
  markAsRead(until: number): Observable<unknown> {
    return this.http.post('/api/v1/notifications/read', { until });
  }
}
