import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Picture } from './types';

@Service()
export class PicturesApi {
  private readonly http = inject(HttpClient);

  upload(picture: Blob): Observable<Picture> {
    const body = new FormData();
    body.append('picture', picture);
    return this.http.post<Picture>('/api/v1/pictures', body);
  }
}
