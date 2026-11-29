/** Builds an unsigned JWT-shaped string for tests (the client never verifies signatures). */
export function buildJwt(payload: Record<string, unknown>): string {
  return `${encodeSegment({ alg: 'HS256', typ: 'JWT' })}.${encodeSegment(payload)}.test-signature`;
}

/** A token that expires `secondsFromNow` seconds from now (negative values are already expired). */
export function buildTokenExpiringIn(secondsFromNow: number): string {
  const nowInSeconds = Math.floor(Date.now() / 1000);
  return buildJwt({ id: 3, name: 'QA Alpha', iat: nowInSeconds, exp: nowInSeconds + secondsFromNow });
}

function encodeSegment(value: object): string {
  const bytes = new TextEncoder().encode(JSON.stringify(value));
  const binary = Array.from(bytes, (byte) => String.fromCharCode(byte)).join('');
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
