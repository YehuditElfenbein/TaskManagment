import { TestBed } from '@angular/core/testing';
import {
  ActivatedRouteSnapshot,
  Router,
  RouterStateSnapshot,
  UrlTree,
  provideRouter,
} from '@angular/router';
import { provideApiTesting } from '../../../testing/api-testing';
import { buildAuthUser } from '../../../testing/fixtures';
import { buildTokenExpiringIn } from '../../../testing/jwt-testing';
import { authGuard, guestGuard } from './auth.guard';

const STORAGE_KEY = 'wolftasks.session';

describe('auth guards', () => {
  const route = {} as ActivatedRouteSnapshot;

  function runGuard(guard: typeof authGuard, url: string): ReturnType<typeof authGuard> {
    const state = { url } as RouterStateSnapshot;
    return TestBed.runInInjectionContext(() => guard(route, state));
  }

  function serialize(result: ReturnType<typeof authGuard>): string {
    expect(result).toBeInstanceOf(UrlTree);
    return TestBed.inject(Router).serializeUrl(result as UrlTree);
  }

  function signIn(secondsUntilExpiry = 3600): void {
    sessionStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ token: buildTokenExpiringIn(secondsUntilExpiry), user: buildAuthUser() }),
    );
  }

  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({ providers: [...provideApiTesting(), provideRouter([])] });
  });

  afterEach(() => sessionStorage.clear());

  it('authGuard sends signed-out users to the login page with a returnUrl', () => {
    expect(serialize(runGuard(authGuard, '/teams/1/projects'))).toBe('/login?returnUrl=%2Fteams%2F1%2Fprojects');
  });

  it('authGuard lets signed-in users through', () => {
    signIn();
    expect(runGuard(authGuard, '/teams')).toBeTrue();
  });

  it('authGuard treats an expired token as signed out', () => {
    signIn(-60);
    expect(serialize(runGuard(authGuard, '/teams'))).toBe('/login?returnUrl=%2Fteams');
    expect(sessionStorage.getItem(STORAGE_KEY)).toBeNull();
  });

  it('guestGuard sends signed-in users to their teams', () => {
    signIn();
    expect(serialize(runGuard(guestGuard, '/login'))).toBe('/teams');
  });

  it('guestGuard lets signed-out users open the login page', () => {
    expect(runGuard(guestGuard, '/login')).toBeTrue();
  });
});
