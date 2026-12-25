import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { tap } from 'rxjs';
import { ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { FriendsStore } from '../friends/friends-store';
import { Session } from '../session/session';

export const loadProfile: ResolveFn<Profile> = ({ paramMap }) => {
  const friends = inject(FriendsStore);
  return inject(ProfilesApi)
    .get(paramMap.get('handle') ?? '')
    .pipe(
      tap(({ handle, isFriend }) => {
        friends.learn(handle, isFriend);
      }),
    );
};

export const loadOwnProfile: ResolveFn<Profile> = () =>
  inject(ProfilesApi).get(inject(Session).user()?.handle ?? '');
