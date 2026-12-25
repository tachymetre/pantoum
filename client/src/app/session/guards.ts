import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

/** Sends guests to the login page, and brings them back afterwards. */
export const forUsers: CanActivateFn = (_, { url }) =>
  inject(Session).user()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { next: url } });

/** The home page is for everybody, but guests have no friends. */
export const membersHaveFriends: CanActivateFn = (route, state) =>
  route.queryParamMap.get('from') === 'friends' ? forUsers(route, state) : true;

/** Who is logged in already has no use for the login page. */
export const forGuests: CanActivateFn = () =>
  inject(Session).user() ? inject(Router).createUrlTree(['/']) : true;
