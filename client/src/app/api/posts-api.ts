import { HttpClient, HttpParams } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import { type Observable, tap } from 'rxjs';
import { Session } from '../session/session';
import type { Highlights, Likes, Post, PostDraft, PostFilter, PostPage } from './types';

@Service()
export class PostsApi {
  private readonly http = inject(HttpClient);
  private readonly session = inject(Session);
  private changes = 0;

  /**
   * Whatever was loaded in another edition is outdated: since then, the visitor has published, changed or deleted
   * something, or somebody else is reading now.
   */
  get edition(): string {
    return `${this.changes}/${this.session.user()?.handle ?? ''}`;
  }

  list(filter: PostFilter): Observable<PostPage> {
    let params = new HttpParams();
    for (const [name, value] of Object.entries(filter)) {
      if (value) params = params.set(name, value as string | number);
    }
    return this.http.get<PostPage>('/api/v1/posts', { params });
  }

  get(id: number): Observable<Post> {
    return this.http.get<Post>(`/api/v1/posts/${id}`);
  }

  create(draft: PostDraft): Observable<Post> {
    return this.http.post<Post>('/api/v1/posts', draft).pipe(tap(() => this.changes++));
  }

  update(id: number, draft: PostDraft): Observable<Post> {
    return this.http.put<Post>(`/api/v1/posts/${id}`, draft).pipe(tap(() => this.changes++));
  }

  delete(id: number): Observable<unknown> {
    return this.http.delete(`/api/v1/posts/${id}`).pipe(tap(() => this.changes++));
  }

  like(id: number): Observable<Likes> {
    return this.http.put<Likes>(`/api/v1/posts/${id}/like`, null);
  }

  unlike(id: number): Observable<Likes> {
    return this.http.delete<Likes>(`/api/v1/posts/${id}/like`);
  }

  highlights(): Observable<Highlights> {
    return this.http.get<Highlights>('/api/v1/highlights');
  }
}
