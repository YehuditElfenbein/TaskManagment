/** User as returned by POST /api/auth/login and /api/auth/register. */
export interface AuthUser {
  readonly id: number;
  readonly name: string;
  readonly email: string;
  /** Global role stored by the server ("user" by default); not used for permissions. */
  readonly role: string;
}

export interface LoginRequest {
  readonly email: string;
  readonly password: string;
}

export interface RegisterRequest {
  readonly name: string;
  readonly email: string;
  readonly password: string;
}

export interface AuthResponse {
  readonly user: AuthUser;
  readonly token: string;
}
