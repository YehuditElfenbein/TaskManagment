const AUTH_PAGES = ['/login', '/register'];
const DEFAULT_URL = '/teams';

/** Query params that bring the user back to `url` after signing in (none for "/" or auth pages). */
export function returnUrlParams(url: string): { returnUrl?: string } {
  return url && url !== '/' && !isAuthPage(url) ? { returnUrl: url } : {};
}

/**
 * Validates a `returnUrl` query param before navigating to it: only in-app absolute paths are
 * accepted, so a crafted link cannot redirect anywhere else.
 */
export function safeReturnUrl(url: string | null | undefined): string {
  const isInAppPath = !!url && url.startsWith('/') && !url.startsWith('//') && !url.startsWith('/\\');
  return isInAppPath && !isAuthPage(url) ? url : DEFAULT_URL;
}

function isAuthPage(url: string): boolean {
  return AUTH_PAGES.some((page) => url === page || url.startsWith(`${page}?`) || url.startsWith(`${page}/`));
}
