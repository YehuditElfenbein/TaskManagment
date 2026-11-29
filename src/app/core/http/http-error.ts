import { HttpErrorResponse } from '@angular/common/http';

/** Per-status messages for one screen, for example `{ 401: 'Incorrect email or password.' }`. */
export type ErrorMessageOverrides = Readonly<Partial<Record<number, string>>>;

/** Thrown when a response arrives with a body that does not match the API contract. */
export class UnexpectedResponseError extends Error {
  constructor() {
    super('The server response did not match the expected format.');
    this.name = 'UnexpectedResponseError';
  }
}

export const ERROR_MESSAGES = {
  serverUnavailable: 'Cannot reach the WolfTasks server. Make sure it is running and try again.',
  offline: 'You appear to be offline. Check your internet connection and try again.',
  badRequest: 'The server rejected the request as invalid',
  unauthorized: 'Your session has expired. Please sign in again.',
  forbidden: 'You do not have permission to do that.',
  notFound: 'We could not find that item. It may have been deleted.',
  conflict: 'This conflicts with existing data',
  serverError: 'Something went wrong on the server. Please try again in a moment.',
  unexpectedResponse: 'The server sent an unexpected response. Please try again.',
  unexpected: 'Something unexpected happened. Please try again.',
} as const;

const MAX_SERVER_DETAIL_LENGTH = 160;

/**
 * Turns any error into a short message that is safe to show to the user.
 * Server texts are only appended for 400 and 409, because they describe the user's input.
 * Texts from 5xx responses can contain raw database errors and are never shown.
 */
export function describeError(error: unknown, overrides: ErrorMessageOverrides = {}): string {
  if (error instanceof UnexpectedResponseError) {
    return ERROR_MESSAGES.unexpectedResponse;
  }
  if (!(error instanceof HttpErrorResponse)) {
    return ERROR_MESSAGES.unexpected;
  }

  const override = overrides[error.status];
  if (override) {
    return override;
  }

  switch (error.status) {
    case 0:
      return isBrowserOffline() ? ERROR_MESSAGES.offline : ERROR_MESSAGES.serverUnavailable;
    case 400:
      return withServerDetail(ERROR_MESSAGES.badRequest, error);
    case 401:
      return ERROR_MESSAGES.unauthorized;
    case 403:
      return ERROR_MESSAGES.forbidden;
    case 404:
      return ERROR_MESSAGES.notFound;
    case 409:
      return withServerDetail(ERROR_MESSAGES.conflict, error);
    case 502:
    case 503:
    case 504:
      return ERROR_MESSAGES.serverUnavailable;
    default:
      return error.status >= 500 ? ERROR_MESSAGES.serverError : ERROR_MESSAGES.unexpectedResponse;
  }
}

function withServerDetail(base: string, error: HttpErrorResponse): string {
  const detail = readServerMessage(error);
  return detail ? `${base} (${detail}).` : `${base}.`;
}

/** Returns the `{ error }` text of an API error body when it is a short single line. */
function readServerMessage(error: HttpErrorResponse): string | null {
  const body: unknown = error.error;
  if (typeof body !== 'object' || body === null || !('error' in body)) {
    return null;
  }
  const message = body.error;
  if (typeof message !== 'string') {
    return null;
  }
  const trimmed = message.trim().replace(/\.$/, '');
  const isShortSingleLine = trimmed.length > 0 && trimmed.length <= MAX_SERVER_DETAIL_LENGTH && !/[\r\n]/.test(trimmed);
  return isShortSingleLine ? trimmed : null;
}

function isBrowserOffline(): boolean {
  return typeof navigator !== 'undefined' && navigator.onLine === false;
}
