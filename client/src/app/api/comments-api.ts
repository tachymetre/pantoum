import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Comment, Conversation } from './types';

@Service()
export class CommentsApi {
  private readonly http = inject(HttpClient);

  list(post: number, after: number): Observable<Conversation> {
    return this.http.get<Conversation>(`/api/v1/posts/${post}/comments`, { params: { after } });
  }

  create(post: number, body: string): Observable<Comment> {
    return this.http.post<Comment>(`/api/v1/posts/${post}/comments`, { body });
  }

  delete(comment: number): Observable<unknown> {
    return this.http.delete(`/api/v1/comments/${comment}`);
  }
}
