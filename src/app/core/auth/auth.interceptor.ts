import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { catchError, throwError } from 'rxjs';
import { API_BASE_URL } from '../http/api-base-url';
import { AuthService } from './auth.service';

/**
 * Adds the bearer token to protected API calls and signs the user out on 401.
 * The token is only ever sent to the configured API origin, never to other hosts.
 * 403 responses are left to the calling screen, which shows a message without signing out.
 */
export const authInterceptor: HttpInterceptorFn = (request, next) => {
  const apiBaseUrl = inject(API_BASE_URL);
  if (!isApiUrl(request.url, apiBaseUrl) || isAuthEndpoint(request.url, apiBaseUrl)) {
    return next(request);
  }

  const auth = inject(AuthService);
  if (auth.hasExpiredSession()) {
    auth.handleUnauthorized();
    return throwError(
      () => new HttpErrorResponse({ status: 401, statusText: 'Session expired', url: request.url }),
    );
  }

  const token = auth.token();
  const outgoing = token ? request.clone({ setHeaders: { Authorization: `Bearer ${token}` } }) : request;

  return next(outgoing).pipe(
    catchError((error: unknown) => {
      if (error instanceof HttpErrorResponse && error.status === 401) {
        auth.handleUnauthorized();
      }
      return throwError(() => error);
    }),
  );
};

function isApiUrl(url: string, apiBaseUrl: string): boolean {
  // Compare with a trailing slash so that look-alike hosts such as "localhost:3000.evil.com" fail.
  return url === apiBaseUrl || url.startsWith(`${apiBaseUrl}/`);
}

function isAuthEndpoint(url: string, apiBaseUrl: string): boolean {
  return url.startsWith(`${apiBaseUrl}/api/auth/`);
}
