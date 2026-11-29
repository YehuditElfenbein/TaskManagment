/**
 * Reads the `exp` claim of a JWT, in milliseconds since the epoch.
 * The signature is not verified (only the server can do that); the value is used solely to stop
 * sending a token that has already expired. Returns null when the token cannot be read.
 */
export function readJwtExpiry(token: string): number | null {
  const payload = decodePayload(token);
  if (typeof payload !== 'object' || payload === null || !('exp' in payload)) {
    return null;
  }
  return typeof payload.exp === 'number' ? payload.exp * 1000 : null;
}

export function isJwtExpired(token: string, now: number = Date.now()): boolean {
  const expiry = readJwtExpiry(token);
  return expiry !== null && expiry <= now;
}

function decodePayload(token: string): unknown {
  const segments = token.split('.');
  if (segments.length !== 3) {
    return null;
  }
  try {
    const base64 = segments[1].replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, '=');
    const bytes = Uint8Array.from(atob(padded), (char) => char.charCodeAt(0));
    return JSON.parse(new TextDecoder().decode(bytes));
  } catch {
    // A malformed payload has no readable expiry; the server still rejects the token with 401.
    return null;
  }
}
