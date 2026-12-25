import type { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { tap } from 'rxjs';
import { Session } from './session';

/** The server decides who is logged in. If it says that nobody is, the app must not claim anything else. */
export const noticeExpiry: HttpInterceptorFn = (request, next) => {
  const session = inject(Session);
  return next(request).pipe(
    tap({
      error: ({ status }: HttpErrorResponse) => {
        if (status === 401) session.expire();
      },
    }),
  );
};
