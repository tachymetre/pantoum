import { inject } from '@angular/core';
import type { ResolveFn } from '@angular/router';
import { ProfilesApi } from '../api/profiles-api';
import type { Profile } from '../api/types';
import { Session } from '../session/session';

export const loadProfile: ResolveFn<Profile> = ({ paramMap }) =>
  inject(ProfilesApi).get(paramMap.get('handle') ?? '');

export const loadOwnProfile: ResolveFn<Profile> = () =>
  inject(ProfilesApi).get(inject(Session).user()?.handle ?? '');
