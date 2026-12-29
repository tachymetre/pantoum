import { HttpErrorResponse } from '@angular/common/http';
import { DOCUMENT, inject } from '@angular/core';
import {
  type NavigationError,
  RedirectCommand,
  Router,
  type Routes,
  type UrlMatchResult,
  UrlSegment,
} from '@angular/router';
import { openAuthor, openFeed } from './feed/feed';
import { loadHighlights } from './feed/highlights';
import { loadPost } from './post/post-loader';
import type { EditProfilePage } from './profile/edit-profile-page';
import { loadOwnProfile, loadProfile } from './profile/load-profile';
import { forGuests, forUsers, membersHaveFriends } from './session/guards';

/** Matches "/@kate-hill". */
export function matchProfile(segments: UrlSegment[]): UrlMatchResult | null {
  const [first] = segments;
  return segments.length === 1 && first?.path.startsWith('@')
    ? { consumed: segments, posParams: { handle: new UrlSegment(first.path.slice(1), {}) } }
    : null;
}

export const routes: Routes = [
  {
    path: '',
    pathMatch: 'full',
    title: 'Pantoum – Writing is a passion',
    canActivate: [membersHaveFriends],
    loadComponent: () => import('./feed/feed-page').then((module) => module.FeedPage),
    data: { isForReaders: true },
    resolve: { feed: openFeed, highlights: loadHighlights },
    // Whoever logs out here stays at the same address, but the next visitor needs a page of their own.
    runGuardsAndResolvers: 'always',
  },
  {
    path: 'post/:id',
    data: { isForReaders: true },
    loadComponent: () => import('./post/post-page').then((module) => module.PostPage),
    resolve: { post: loadPost },
  },
  {
    path: 'post/:id/edit',
    title: 'Edit your story · Pantoum',
    canActivate: [forUsers],
    loadComponent: () => import('./write/write-page').then((module) => module.WritePage),
    resolve: { post: loadPost },
  },
  {
    matcher: matchProfile,
    data: { isForReaders: true },
    loadComponent: () => import('./profile/profile-page').then((module) => module.ProfilePage),
    resolve: { profile: loadProfile, feed: openAuthor },
    runGuardsAndResolvers: 'paramsOrQueryParamsChange',
  },
  {
    path: 'me',
    title: 'Change my page · Pantoum',
    canActivate: [forUsers],
    canDeactivate: [(page: EditProfilePage) => page.mayLeave()],
    loadComponent: () =>
      import('./profile/edit-profile-page').then((module) => module.EditProfilePage),
    resolve: { profile: loadOwnProfile },
  },
  {
    path: 'write',
    title: 'Write a story · Pantoum',
    canActivate: [forUsers],
    loadComponent: () => import('./write/write-page').then((module) => module.WritePage),
  },
  {
    path: 'login',
    title: 'Log in · Pantoum',
    canActivate: [forGuests],
    loadComponent: () => import('./account/login-page').then((module) => module.LoginPage),
  },
  {
    path: 'register',
    title: 'Create an account · Pantoum',
    canActivate: [forGuests],
    loadComponent: () => import('./account/register-page').then((module) => module.RegisterPage),
  },
  {
    path: 'error',
    title: 'This did not work · Pantoum',
    data: { status: 503 },
    loadComponent: () => import('./shell/error-page').then((module) => module.ErrorPage),
  },
  {
    path: '**',
    title: 'There is nothing here · Pantoum',
    data: { status: 404 },
    loadComponent: () => import('./shell/error-page').then((module) => module.ErrorPage),
  },
];

function messageFrom(error: unknown): unknown {
  return error instanceof HttpErrorResponse ? error.message : error;
}

/** Takes over when a page could not be loaded. */
export function showErrorPage({ error, url }: NavigationError): RedirectCommand | undefined {
  const router = inject(Router);
  if (router.navigated) {
    // Let the server have a go. It answers with the right status, and if the app has been updated in the meantime, also
    // with the new scripts.
    inject(DOCUMENT).location.assign(url);
    return undefined;
  }

  const isMissing = error instanceof HttpErrorResponse && error.status === 404;
  if (!isMissing) console.error(`${url} could not be loaded.`, messageFrom(error));
  const page = router.createUrlTree([isMissing ? '/not-found' : '/error']);
  return new RedirectCommand(page, { skipLocationChange: true });
}
