const AUTH_PAGES = ['/login', '/register'];
const DEFAULT_URL = '/teams';

/** Query params that bring the user back to `url` after signing in (none for "/" or auth pages). */
export function returnUrlParams(url: string): { returnUrl?: string } {
  return url && url !== '/' && !isAuthPage(url) ? { returnUrl: url } : {};
}

/**
 * Returns `value` when it is a safe in-app path, otherwise null. Query params can arrive as
 * arrays (`?returnUrl=a&returnUrl=b`), so anything that is not a single string is rejected.
 * Only absolute in-app paths are accepted, so a crafted link cannot redirect anywhere else.
 */
export function validReturnUrl(value: unknown): string | null {
  if (typeof value !== 'string') {
    return null;
  }
  const isInAppPath = value.startsWith('/') && !value.startsWith('//') && !value.startsWith('/\\');
  return isInAppPath && !isAuthPage(value) ? value : null;
}

/** The page to open after signing in. */
export function safeReturnUrl(value: unknown): string {
  return validReturnUrl(value) ?? DEFAULT_URL;
}

function isAuthPage(url: string): boolean {
  return AUTH_PAGES.some((page) => url === page || url.startsWith(`${page}?`) || url.startsWith(`${page}/`));
}
