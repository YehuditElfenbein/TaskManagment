import { inject } from '@angular/core';
import { ToastService } from '../notifications/toast.service';

/**
 * Router navigation error handler. The main error case is a lazy-loaded page whose code cannot
 * be downloaded (offline, or the app was redeployed meanwhile); without this the click would
 * silently do nothing.
 */
export function notifyNavigationError(): void {
  const offline = typeof navigator !== 'undefined' && navigator.onLine === false;
  inject(ToastService).error(
    offline
      ? 'You appear to be offline, so the page could not be opened.'
      : 'The page could not be opened. Please reload and try again.',
  );
}
