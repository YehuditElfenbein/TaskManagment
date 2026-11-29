import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { returnUrlParams } from './return-url';

/** Lets signed-in users through; everyone else goes to /login and comes back after signing in. */
export const authGuard: CanActivateFn = (_route, state) => {
  const auth = inject(AuthService);
  if (auth.hasExpiredSession()) {
    auth.endExpiredSession();
  }
  if (auth.isAuthenticated()) {
    return true;
  }
  return inject(Router).createUrlTree(['/login'], { queryParams: returnUrlParams(state.url) });
};

/** Keeps signed-in users away from the login and register pages. */
export const guestGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  if (auth.hasExpiredSession()) {
    auth.endExpiredSession();
  }
  return auth.isAuthenticated() ? inject(Router).createUrlTree(['/teams']) : true;
};
