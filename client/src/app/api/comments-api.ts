import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Conversation, Message } from './types';

@Service()
export class CommentsApi {
  private readonly http = inject(HttpClient);

  list(post: number, after: number): Observable<Conversation> {
    return this.http.get<Conversation>(`/api/v1/posts/${post}/comments`, { params: { after } });
  }

  create(post: number, body: string): Observable<Message> {
    return this.http.post<Message>(`/api/v1/posts/${post}/comments`, { body });
  }

  delete(comment: number): Observable<unknown> {
    return this.http.delete(`/api/v1/comments/${comment}`);
  }
}
