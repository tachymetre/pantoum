import { HttpClient, type HttpErrorResponse, type HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, switchMap, throwError } from 'rxjs';

const PAGE_EXPIRED = 419;

/**
 * Laravel refuses changes without a valid CSRF token, for example when the session has expired. Asking for the session
 * brings a new token as a cookie, and then a second try works.
 */
export const csrfRetry: HttpInterceptorFn = (request, next) => {
  const http = inject(HttpClient);
  return next(request).pipe(
    catchError((error: HttpErrorResponse) =>
      error.status === PAGE_EXPIRED
        ? http.get('/api/v1/csrf-cookie').pipe(switchMap(() => next(request)))
        : throwError(() => error),
    ),
  );
};
