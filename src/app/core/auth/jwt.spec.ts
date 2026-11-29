import { buildJwt } from '../../../testing/jwt-testing';
import { isJwtExpired, readJwtExpiry } from './jwt';

describe('jwt helpers', () => {
  it('reads the exp claim in milliseconds', () => {
    expect(readJwtExpiry(buildJwt({ exp: 1_800_000_000 }))).toBe(1_800_000_000_000);
  });

  it('decodes payloads that contain non-ASCII names', () => {
    expect(readJwtExpiry(buildJwt({ name: 'שירה כהן', exp: 1_800_000_000 }))).toBe(1_800_000_000_000);
  });

  it('returns null for malformed tokens or a missing exp claim', () => {
    expect(readJwtExpiry('not-a-token')).toBeNull();
    expect(readJwtExpiry('a.%%%.c')).toBeNull();
    expect(readJwtExpiry(buildJwt({ id: 1 }))).toBeNull();
    expect(readJwtExpiry(buildJwt({ exp: 'soon' }))).toBeNull();
  });

  it('treats a token as expired from its exp time on', () => {
    const token = buildJwt({ exp: 1000 });
    expect(isJwtExpired(token, 999_999)).toBeFalse();
    expect(isJwtExpired(token, 1_000_000)).toBeTrue();
  });

  it('never reports an unreadable token as expired; the server decides', () => {
    expect(isJwtExpired('garbage', Date.now())).toBeFalse();
  });
});
