import { HttpClient } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, map, tap } from 'rxjs';
import { API_BASE_URL } from '../http/api-base-url';
import { UnexpectedResponseError } from '../http/http-error';
import { ToastService } from '../notifications/toast.service';
import { AuthResponse, AuthUser, LoginRequest, RegisterRequest } from './auth.models';
import { isJwtExpired } from './jwt';
import { returnUrlParams } from './return-url';

/**
 * The session (token and user) is kept in sessionStorage: it survives reloads in the same tab and
 * is dropped when the tab closes. Passwords are never stored.
 */
const SESSION_STORAGE_KEY = 'wolftasks.session';

interface Session {
  readonly token: string;
  readonly user: AuthUser;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);
  private readonly toast = inject(ToastService);
  private readonly authUrl = `${inject(API_BASE_URL)}/api/auth`;
  private readonly session = signal<Session | null>(readStoredSession());

  readonly currentUser = computed(() => this.session()?.user ?? null);
  readonly isAuthenticated = computed(() => this.session() !== null);

  login(credentials: LoginRequest): Observable<AuthUser> {
    return this.http.post<unknown>(`${this.authUrl}/login`, credentials).pipe(
      map(toAuthResponse),
      tap((response) => this.startSession(response)),
      map((response) => response.user),
    );
  }

  register(details: RegisterRequest): Observable<AuthUser> {
    return this.http.post<unknown>(`${this.authUrl}/register`, details).pipe(
      map(toAuthResponse),
      tap((response) => this.startSession(response)),
      map((response) => response.user),
    );
  }

  /** The bearer token of the current session, or null when signed out. */
  token(): string | null {
    return this.session()?.token ?? null;
  }

  /** True when a session exists but its token has passed its expiry time. */
  hasExpiredSession(): boolean {
    const token = this.token();
    return token !== null && isJwtExpired(token);
  }

  logout(): void {
    this.clearSession();
    this.toast.info('You have been signed out.');
    void this.router.navigateByUrl('/login');
  }

  /** Clears an expired session and tells the user why they have to sign in again. */
  endExpiredSession(): void {
    if (!this.session()) {
      return;
    }
    this.clearSession();
    this.toast.info('Your session has expired. Please sign in again.');
  }

  /**
   * Reaction to a 401 from a protected endpoint: sign out and return to the login page.
   * Several requests can fail together; only the first one (which ends the session) redirects.
   */
  handleUnauthorized(): void {
    if (!this.session()) {
      return;
    }
    this.endExpiredSession();
    const currentUrl = this.router.url;
    if (!currentUrl.startsWith('/login')) {
      void this.router.navigate(['/login'], { queryParams: returnUrlParams(currentUrl) });
    }
  }

  private startSession(response: AuthResponse): void {
    const session: Session = { token: response.token, user: response.user };
    this.session.set(session);
    writeStoredSession(session);
  }

  private clearSession(): void {
    this.session.set(null);
    writeStoredSession(null);
  }
}

function toAuthResponse(body: unknown): AuthResponse {
  if (typeof body !== 'object' || body === null || !('token' in body) || !('user' in body)) {
    throw new UnexpectedResponseError();
  }
  const { token, user } = body;
  if (typeof token !== 'string' || token === '' || !isAuthUser(user)) {
    throw new UnexpectedResponseError();
  }
  return { token, user };
}

function isAuthUser(value: unknown): value is AuthUser {
  if (typeof value !== 'object' || value === null) {
    return false;
  }
  const candidate = value as Partial<Record<keyof AuthUser, unknown>>;
  return (
    typeof candidate.id === 'number' &&
    typeof candidate.name === 'string' &&
    typeof candidate.email === 'string' &&
    typeof candidate.role === 'string'
  );
}

function readStoredSession(): Session | null {
  try {
    const raw = sessionStorage.getItem(SESSION_STORAGE_KEY);
    if (!raw) {
      return null;
    }
    const parsed: unknown = JSON.parse(raw);
    return toAuthResponse(parsed);
  } catch {
    // Unreadable or tampered storage is treated as "signed out".
    writeStoredSession(null);
    return null;
  }
}

function writeStoredSession(session: Session | null): void {
  try {
    if (session) {
      sessionStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(session));
    } else {
      sessionStorage.removeItem(SESSION_STORAGE_KEY);
    }
  } catch {
    // Storage can be unavailable (privacy mode, quota); the session then lasts until reload.
  }
}
