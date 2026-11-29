import { TestBed } from '@angular/core/testing';
import { HttpTestingController } from '@angular/common/http/testing';
import { Router, provideRouter } from '@angular/router';
import { firstValueFrom } from 'rxjs';
import { TEST_API_URL, provideApiTesting } from '../../../testing/api-testing';
import { buildAuthUser } from '../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../testing/jwt-testing';
import { UnexpectedResponseError } from '../http/http-error';
import { ToastService } from '../notifications/toast.service';
import { AuthService } from './auth.service';

const STORAGE_KEY = 'wolftasks.session';

describe('AuthService', () => {
  const user = buildAuthUser();
  let http: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [...provideApiTesting(), provideRouter([])] });
    http = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
    spyOn(router, 'navigateByUrl').and.resolveTo(true);
    spyOn(router, 'navigate').and.resolveTo(true);
  });

  afterEach(() => {
    http.verify();
    sessionStorage.clear();
  });

  function storeSession(token: string): void {
    sessionStorage.setItem(STORAGE_KEY, JSON.stringify({ token, user }));
  }

  it('starts signed out when nothing is stored', () => {
    const auth = TestBed.inject(AuthService);
    expect(auth.isAuthenticated()).toBeFalse();
    expect(auth.currentUser()).toBeNull();
    expect(auth.token()).toBeNull();
  });

  it('signs in, exposes the user and keeps only token and user in sessionStorage', async () => {
    const auth = TestBed.inject(AuthService);
    const token = buildTokenExpiringIn(3600);
    const result = firstValueFrom(auth.login({ email: user.email, password: 'Secret-123' }));

    const request = http.expectOne(`${TEST_API_URL}/api/auth/login`);
    expect(request.request.method).toBe('POST');
    expect(request.request.body).toEqual({ email: user.email, password: 'Secret-123' });
    request.flush({ user, token });

    expect(await result).toEqual(user);
    expect(auth.currentUser()).toEqual(user);
    expect(auth.isAuthenticated()).toBeTrue();
    expect(auth.token()).toBe(token);
    const stored = sessionStorage.getItem(STORAGE_KEY) ?? '';
    expect(JSON.parse(stored)).toEqual({ token, user });
    expect(stored).not.toContain('Secret-123');
  });

  it('registers and starts a session with the returned token', async () => {
    const auth = TestBed.inject(AuthService);
    const token = buildTokenExpiringIn(3600);
    const result = firstValueFrom(auth.register({ name: user.name, email: user.email, password: 'Secret-123' }));

    const request = http.expectOne(`${TEST_API_URL}/api/auth/register`);
    expect(request.request.body).toEqual({ name: user.name, email: user.email, password: 'Secret-123' });
    request.flush({ user, token }, { status: 201, statusText: 'Created' });

    expect(await result).toEqual(user);
    expect(auth.isAuthenticated()).toBeTrue();
  });

  it('does not start a session when the credentials are rejected', async () => {
    const auth = TestBed.inject(AuthService);
    const result = firstValueFrom(auth.login({ email: user.email, password: 'wrong' }));
    http
      .expectOne(`${TEST_API_URL}/api/auth/login`)
      .flush({ error: 'Invalid credentials' }, { status: 401, statusText: 'Unauthorized' });

    await expectAsync(result).toBeRejected();
    expect(auth.isAuthenticated()).toBeFalse();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('rejects an auth response without a usable token or user', async () => {
    const auth = TestBed.inject(AuthService);
    const result = firstValueFrom(auth.login({ email: user.email, password: 'Secret-123' }));
    http.expectOne(`${TEST_API_URL}/api/auth/login`).flush({ user, token: '' });

    await expectAsync(result).toBeRejectedWithError(UnexpectedResponseError);
    expect(auth.isAuthenticated()).toBeFalse();
  });

  it('restores a stored session after a page reload', () => {
    storeSession(buildTokenExpiringIn(3600));
    const auth = TestBed.inject(AuthService);
    expect(auth.currentUser()).toEqual(user);
    expect(auth.hasExpiredSession()).toBeFalse();
  });

  it('discards unreadable or tampered storage', () => {
    sessionStorage.setItem(STORAGE_KEY, '{"token": 42}');
    const auth = TestBed.inject(AuthService);
    expect(auth.isAuthenticated()).toBeFalse();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('signs out, clears the storage and opens the login page', () => {
    storeSession(buildTokenExpiringIn(3600));
    const auth = TestBed.inject(AuthService);

    auth.logout();

    expect(auth.isAuthenticated()).toBeFalse();
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
    expect(router.navigateByUrl).toHaveBeenCalledWith('/login');
  });

  it('recognizes an expired token', () => {
    storeSession(buildTokenExpiringIn(-60));
    const auth = TestBed.inject(AuthService);
    expect(auth.hasExpiredSession()).toBeTrue();
  });

  it('handles a 401 once: signs out, informs the user and keeps the page as returnUrl', () => {
    storeSession(buildTokenExpiringIn(3600));
    const auth = TestBed.inject(AuthService);
    const toast = TestBed.inject(ToastService);
    spyOnProperty(router, 'url').and.returnValue('/teams/1/projects');

    auth.handleUnauthorized();
    auth.handleUnauthorized();

    expect(auth.isAuthenticated()).toBeFalse();
    expect(router.navigate).toHaveBeenCalledOnceWith(['/login'], { queryParams: { returnUrl: '/teams/1/projects' } });
    expect(toast.toasts().filter((item) => item.message.includes('session has expired')).length).toBe(1);
  });
});
