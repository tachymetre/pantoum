import { inject } from '@angular/core';
import { type CanActivateFn, Router } from '@angular/router';
import { Session } from './session';

/** Sends guests to the login page, and brings them back afterwards. */
export const forUsers: CanActivateFn = (_, { url }) =>
  inject(Session).user()
    ? true
    : inject(Router).createUrlTree(['/login'], { queryParams: { next: url } });

/** Who is logged in already has no use for the login page. */
export const forGuests: CanActivateFn = () =>
  inject(Session).user() ? inject(Router).createUrlTree(['/']) : true;
