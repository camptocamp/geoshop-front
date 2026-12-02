/**
 * Returns true when the JWT is expired, or will expire in the next `marginSeconds`.
 * A token that cannot be decoded, or has no `exp` claim, counts as expired.
 * The signature is not checked: only the backend can do that.
 */
export function isJwtExpired(token: string | null | undefined, marginSeconds = 30): boolean {
  if (!token) {
    return true;
  }
  try {
    const payload = token.split('.')[1];
    const json = atob(payload.replace(/-/g, '+').replace(/_/g, '/'));
    const exp = JSON.parse(json).exp;
    if (typeof exp !== 'number') {
      return true;
    }
    return exp <= Date.now() / 1000 + marginSeconds;
  } catch {
    return true;
  }
}
