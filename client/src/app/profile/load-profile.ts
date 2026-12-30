import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { tap } from 'rxjs';
import { ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { Players } from '../document/players';
import { FriendsStore } from '../friends/friends-store';
import { Session } from '../session/session';

const hasMusic = ({ boxes: { side, main } }: Profile) =>
  [...side, ...main].some(({ kind }) => kind === 'music');

export const loadProfile: ResolveFn<Profile> = ({ paramMap }) => {
  const friends = inject(FriendsStore);
  const asked = performance.now();
  return inject(ProfilesApi)
    .get(paramMap.get('handle') ?? '')
    .pipe(
      tap(({ handle, isFriend }) => {
        friends.learn(handle, isFriend, asked);
      }),
      inject(Players).loadFor(hasMusic),
    );
};

export const loadOwnProfile: ResolveFn<Profile> = () =>
  inject(ProfilesApi)
    .get(inject(Session).user()?.handle ?? '')
    .pipe(inject(Players).loadFor(hasMusic));
