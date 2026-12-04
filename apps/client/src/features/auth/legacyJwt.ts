import { jwtDecode } from 'jwt-decode';

/**
 * Temporary JWT mode for an API with oriens.auth.session-enabled=false. PR5 deletes this file,
 * the probe fallback and jwt-decode; the cookie mode never reads or sends this token.
 */
const KEY = 'authToken';

interface Claims {
  sub: string;
  exp: number;
  userId: number;
  username: string;
  role: string;
}

export interface LegacyIdentity {
  id: number;
  email: string;
  name: string;
  role: string;
}

const identity = (claims: Claims): LegacyIdentity => ({ id: claims.userId, email: claims.sub, name: claims.username, role: claims.role });

export const legacyToken = () => localStorage.getItem(KEY);
export const forgetLegacyToken = () => localStorage.removeItem(KEY);

/** Keeps the token of POST /authenticate, which comes in the Authorization response header. */
export function storeLegacyToken(authorization: string | undefined): LegacyIdentity {
  const token = authorization?.startsWith('Bearer ') ? authorization.slice('Bearer '.length) : '';
  if (!token) throw new Error('Token ausente na resposta de /authenticate.');
  const claims = jwtDecode<Claims>(token);
  localStorage.setItem(KEY, token);
  return identity(claims);
}

/** The identity of the stored token, or null after removing a token that is invalid or expired. */
export function storedLegacyIdentity(now = Date.now()): LegacyIdentity | null {
  const token = legacyToken();
  if (!token) return null;
  try {
    const claims = jwtDecode<Claims>(token);
    if (claims.exp * 1000 > now) return identity(claims);
  } catch {
    // A malformed token is dropped like an expired one.
  }
  forgetLegacyToken();
  return null;
}
