import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { RecordingName } from './types';

@Service()
export class RecordingsApi {
  private readonly http = inject(HttpClient);

  /** @param source A service, and what the song or the video is called there, such as `youtube/dQw4w9WgXcQ`. */
  name(source: string): Observable<RecordingName> {
    return this.http.get<RecordingName>(`/api/v1/recordings/${source}`);
  }
}
