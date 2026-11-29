import { HttpErrorResponse } from '@angular/common/http';
import { ERROR_MESSAGES, UnexpectedResponseError, describeError } from './http-error';

function httpError(status: number, body: unknown = null): HttpErrorResponse {
  return new HttpErrorResponse({ status, error: body, url: 'http://localhost:3000/api/teams' });
}

describe('describeError', () => {
  it('reports an unreachable server for status 0 while the browser is online', () => {
    spyOnProperty(navigator, 'onLine').and.returnValue(true);
    expect(describeError(httpError(0))).toBe(ERROR_MESSAGES.serverUnavailable);
  });

  it('reports a network problem for status 0 while the browser is offline', () => {
    spyOnProperty(navigator, 'onLine').and.returnValue(false);
    expect(describeError(httpError(0))).toBe(ERROR_MESSAGES.offline);
  });

  it('appends the server explanation for 400 and 409 responses', () => {
    expect(describeError(httpError(400, { error: 'name required' }))).toBe(
      'The server rejected the request as invalid (name required).',
    );
    expect(describeError(httpError(409, { error: 'Email already registered' }))).toBe(
      'This conflicts with existing data (Email already registered).',
    );
  });

  it('drops server explanations that are too long, multi-line or not JSON', () => {
    const plain = `${ERROR_MESSAGES.badRequest}.`;
    expect(describeError(httpError(400, { error: 'x'.repeat(500) }))).toBe(plain);
    expect(describeError(httpError(400, { error: 'first\nsecond' }))).toBe(plain);
    expect(describeError(httpError(400, '<html>Bad request</html>'))).toBe(plain);
    expect(describeError(httpError(400, { error: 42 }))).toBe(plain);
  });

  it('maps 401, 403 and 404 to fixed messages', () => {
    expect(describeError(httpError(401, { error: 'Invalid token' }))).toBe(ERROR_MESSAGES.unauthorized);
    expect(describeError(httpError(403, { error: 'Not a team member' }))).toBe(ERROR_MESSAGES.forbidden);
    expect(describeError(httpError(404, { error: 'Task not found' }))).toBe(ERROR_MESSAGES.notFound);
  });

  it('never exposes the text of server errors', () => {
    const message = describeError(httpError(500, { error: 'FOREIGN KEY constraint failed' }));
    expect(message).toBe(ERROR_MESSAGES.serverError);
    expect(message).not.toContain('FOREIGN KEY');
  });

  it('treats gateway errors as an unavailable server', () => {
    for (const status of [502, 503, 504]) {
      expect(describeError(httpError(status))).toBe(ERROR_MESSAGES.serverUnavailable);
    }
  });

  it('reports unexpected statuses and malformed bodies as unexpected responses', () => {
    expect(describeError(httpError(418))).toBe(ERROR_MESSAGES.unexpectedResponse);
    expect(describeError(new UnexpectedResponseError())).toBe(ERROR_MESSAGES.unexpectedResponse);
  });

  it('falls back to a generic message for errors that are not HTTP errors', () => {
    expect(describeError(new Error('boom'))).toBe(ERROR_MESSAGES.unexpected);
    expect(describeError('boom')).toBe(ERROR_MESSAGES.unexpected);
    expect(describeError(undefined)).toBe(ERROR_MESSAGES.unexpected);
  });

  it('prefers screen-specific overrides', () => {
    const overrides = { 401: 'Incorrect email or password.' };
    expect(describeError(httpError(401), overrides)).toBe('Incorrect email or password.');
    expect(describeError(httpError(403), overrides)).toBe(ERROR_MESSAGES.forbidden);
  });
});
