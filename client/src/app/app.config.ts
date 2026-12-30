import { provideHttpClient, withInterceptors } from '@angular/common/http';
import {
  type ApplicationConfig,
  inject,
  provideAppInitializer,
  provideBrowserGlobalErrorListeners,
} from '@angular/core';
import { provideClientHydration, withHttpTransferCacheOptions } from '@angular/platform-browser';
import {
  provideRouter,
  Router,
  withComponentInputBinding,
  withInMemoryScrolling,
  withNavigationErrorHandler,
  withPreloading,
  withRouterConfig,
  withViewTransitions,
} from '@angular/router';
import { csrfRetry } from './api/csrf-retry';
import { routes, showErrorPage } from './app.routes';
import { ReadersFirst } from './readers-first';
import { noticeExpiry } from './session/notice-expiry';
import { Session } from './session/session';

export const appConfig: ApplicationConfig = {
  providers: [
    provideBrowserGlobalErrorListeners(),
    provideHttpClient(withInterceptors([csrfRetry, noticeExpiry])),
    // The API does not allow anybody to store its answers. Handing them over to the browser together with the page that
    // was made from them is fine, though, because both are for the same visitor.
    provideClientHydration(withHttpTransferCacheOptions({ includeNonCacheableRequests: true })),
    provideRouter(
      routes,
      withComponentInputBinding(),
      withInMemoryScrolling({ scrollPositionRestoration: 'enabled', anchorScrolling: 'enabled' }),
      withNavigationErrorHandler(showErrorPage),
      withPreloading(ReadersFirst),
      withRouterConfig({ resolveNavigationPromiseOnError: true }),
      withViewTransitions({
        skipInitialTransition: true,
        // Nobody can click on a page while it fades, and whoever searches is about to click on what they have found.
        // During development, Angular reports this as an "AbortError", but nothing is wrong.
        onViewTransitionCreated: ({ transition }) => {
          if (inject(Router).currentNavigation()?.extras.info === 'search') {
            transition.skipTransition();
          }
        },
      }),
    ),
    provideAppInitializer(() => inject(Session).restore()),
  ],
};
