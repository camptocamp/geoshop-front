import { isJwtExpired } from './jwt';

function makeJwt(payload: object): string {
  const encode = (value: object) => btoa(JSON.stringify(value))
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  return `${encode({ alg: 'HS256', typ: 'JWT' })}.${encode(payload)}.signature`;
}

const now = () => Math.floor(Date.now() / 1000);

describe('isJwtExpired', () => {
  it('returns false for a token that expires later', () => {
    expect(isJwtExpired(makeJwt({ exp: now() + 3600 }))).toBe(false);
  });

  it('returns true for a token that expired', () => {
    expect(isJwtExpired(makeJwt({ exp: now() - 60 }))).toBe(true);
  });

  it('returns true for a token that expires within the margin', () => {
    expect(isJwtExpired(makeJwt({ exp: now() + 10 }), 30)).toBe(true);
  });

  it('returns true for a token without an exp claim', () => {
    expect(isJwtExpired(makeJwt({ sub: 'user' }))).toBe(true);
  });

  it('returns true for a missing or malformed token', () => {
    expect(isJwtExpired(null)).toBe(true);
    expect(isJwtExpired(undefined)).toBe(true);
    expect(isJwtExpired('')).toBe(true);
    expect(isJwtExpired('not-a-jwt')).toBe(true);
    expect(isJwtExpired('a.%%%.c')).toBe(true);
  });
});
