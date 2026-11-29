import { HttpClient, HttpErrorResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideZonelessChangeDetection } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL } from '../../../testing/api-testing';
import { API_BASE_URL } from '../http/api-base-url';
import { authInterceptor } from './auth.interceptor';
import { AuthService } from './auth.service';

class FakeAuthService {
  currentToken: string | null = 'valid-token';
  expired = false;
  readonly handleUnauthorized = jasmine.createSpy('handleUnauthorized');

  token(): string | null {
    return this.currentToken;
  }

  hasExpiredSession(): boolean {
    return this.expired;
  }
}

describe('authInterceptor', () => {
  let http: HttpClient;
  let controller: HttpTestingController;
  let auth: FakeAuthService;

  beforeEach(() => {
    auth = new FakeAuthService();
    TestBed.configureTestingModule({
      providers: [
        provideZonelessChangeDetection(),
        provideHttpClient(withInterceptors([authInterceptor])),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: TEST_API_URL },
        { provide: AuthService, useValue: auth },
      ],
    });
    http = TestBed.inject(HttpClient);
    controller = TestBed.inject(HttpTestingController);
  });

  afterEach(() => controller.verify());

  it('adds the bearer token to protected API requests', () => {
    http.get(`${TEST_API_URL}/api/teams`).subscribe();
    const request = controller.expectOne(`${TEST_API_URL}/api/teams`);
    expect(request.request.headers.get('Authorization')).toBe('Bearer valid-token');
    request.flush([]);
  });

  it('never sends the token to other hosts, including look-alike hosts', () => {
    const foreignUrls = ['https://example.com/api/teams', `${TEST_API_URL}.evil.com/api/teams`];
    for (const url of foreignUrls) {
      http.get(url).subscribe();
      const request = controller.expectOne(url);
      expect(request.request.headers.has('Authorization')).withContext(url).toBeFalse();
      request.flush({});
    }
  });

  it('does not attach the token to login and register calls', () => {
    http.post(`${TEST_API_URL}/api/auth/login`, {}).subscribe();
    const request = controller.expectOne(`${TEST_API_URL}/api/auth/login`);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush({});
  });

  it('signs the user out when a protected call answers 401 and still reports the error', async () => {
    const result = firstValueFrom(http.get(`${TEST_API_URL}/api/teams`));
    controller
      .expectOne(`${TEST_API_URL}/api/teams`)
      .flush({ error: 'Invalid token' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(result).toBeRejectedWith(jasmine.objectContaining({ status: 401 }));
    expect(auth.handleUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('keeps the session when the login endpoint answers 401 (wrong password)', async () => {
    const result = firstValueFrom(http.post(`${TEST_API_URL}/api/auth/login`, {}));
    controller
      .expectOne(`${TEST_API_URL}/api/auth/login`)
      .flush({ error: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(result).toBeRejected();
    expect(auth.handleUnauthorized).not.toHaveBeenCalled();
  });

  it('keeps the session on 403 and lets the screen show the message', async () => {
    const result = firstValueFrom(http.get(`${TEST_API_URL}/api/tasks`));
    controller
      .expectOne(`${TEST_API_URL}/api/tasks`)
      .flush({ error: 'Not a member of the project team' }, { status: 403, statusText: 'Forbidden' });

    await expectAsync(result).toBeRejectedWith(jasmine.objectContaining({ status: 403 }));
    expect(auth.handleUnauthorized).not.toHaveBeenCalled();
  });

  it('does not send a request with an expired token', async () => {
    auth.expired = true;
    const result = firstValueFrom(http.get(`${TEST_API_URL}/api/teams`));

    controller.expectNone(`${TEST_API_URL}/api/teams`);
    const error = await result.catch((reason: unknown) => reason);
    expect(error instanceof HttpErrorResponse && error.status).toBe(401);
    expect(auth.handleUnauthorized).toHaveBeenCalledTimes(1);
  });

  it('sends protected requests without a header when there is no session', () => {
    auth.currentToken = null;
    http.get(`${TEST_API_URL}/api/teams`).subscribe({ error: () => undefined });
    const request = controller.expectOne(`${TEST_API_URL}/api/teams`);
    expect(request.request.headers.has('Authorization')).toBeFalse();
    request.flush([]);
  });
});
