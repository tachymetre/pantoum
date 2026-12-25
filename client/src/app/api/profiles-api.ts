import { HttpClient } from '@angular/common/http';
import { inject, Service } from '@angular/core';
import type { Observable } from 'rxjs';
import type { Profile } from './types';

/** Whatever is left out stays as it is. */
export type ProfileChange = Partial<
  Pick<Profile, 'name' | 'bio' | 'avatar' | 'theme' | 'boxes'>
> & {
  readonly blast?: string;
};

@Service()
export class ProfilesApi {
  private readonly http = inject(HttpClient);

  get(handle: string): Observable<Profile> {
    return this.http.get<Profile>(`/api/v1/users/${encodeURIComponent(handle)}`);
  }

  /** Changes the profile of the visitor. */
  update(change: ProfileChange): Observable<Profile> {
    return this.http.patch<Profile>('/api/v1/profile', change);
  }
}
