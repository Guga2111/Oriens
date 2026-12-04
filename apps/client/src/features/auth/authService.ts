import axios from 'axios';
import api from '@/services/api';
import type { Schema } from '@/api/schema';
import { authMode, setAuthMode, type AuthMode } from './session';
import { forgetLegacyToken, storeLegacyToken, storedLegacyIdentity, type LegacyIdentity } from './legacyJwt';

type UserView = Schema<'UserView'>;
export type CsrfView = Schema<'CsrfView'>;

/** What the app knows about the signed-in user, in both modes. */
export interface AuthUser {
  id: number;
  name: string;
  email: string;
  role: string;
  profileImageUrl: string | null;
  phoneNumber: string | null;
}

const status = (error: unknown) => (axios.isAxiosError(error) ? error.response?.status : undefined);

const fromView = (view: UserView): AuthUser => ({
  id: view.id,
  name: view.name,
  email: view.email,
  role: view.role,
  profileImageUrl: view.profileImageUrl ?? null,
  phoneNumber: view.phoneNumber ?? null,
});

async function fromLegacy(identity: LegacyIdentity): Promise<AuthUser> {
  const { data } = await api.get<Pick<UserView, 'profileImageUrl' | 'phoneNumber'>>(`/user/${identity.id}`);
  return { ...identity, profileImageUrl: data.profileImageUrl ?? null, phoneNumber: data.phoneNumber ?? null };
}

export interface AuthProbe {
  mode: AuthMode;
  registrationEnabled: boolean;
}

/**
 * GET /auth/csrf, sent without Authorization, also sets the CSRF cookie. 200 locks the cookie mode;
 * 401 or 404 mean the session flag is off and lock the legacy mode. Any other failure throws, so
 * a 5xx or a network error never degrades the tab to the token mode.
 */
export async function probeAuth(): Promise<AuthProbe> {
  setAuthMode(null);
  try {
    const { data } = await api.get<CsrfView>('/auth/csrf');
    setAuthMode('cookie');
    forgetLegacyToken();
    return { mode: 'cookie', registrationEnabled: data.registrationEnabled };
  } catch (error) {
    const code = status(error);
    if (code !== 401 && code !== 404) throw error;
    setAuthMode('legacy');
    // The legacy screen always offered sign-up; the API itself refuses it when disabled.
    return { mode: 'legacy', registrationEnabled: true };
  }
}

/** The signed-in user, or null when this browser has no valid session. */
export async function currentUser(): Promise<AuthUser | null> {
  if (authMode() === 'legacy') {
    const identity = storedLegacyIdentity();
    return identity && fromLegacy(identity);
  }
  try {
    return fromView((await api.get<UserView>('/auth/me')).data);
  } catch (error) {
    if (status(error) === 401) return null;
    throw error;
  }
}

export const authService = {
  async login(email: string, password: string): Promise<AuthUser> {
    if (authMode() === null) await probeAuth();
    if (authMode() === 'legacy') {
      const response = await api.post('/authenticate', { email, password });
      return fromLegacy(storeLegacyToken(response.headers.authorization));
    }
    return fromView((await api.post<UserView>('/auth/login', { email, password })).data);
  },
  /** Ends the session on the server; the legacy mode only drops its token, as before. */
  async logout(): Promise<void> {
    if (authMode() === 'legacy') forgetLegacyToken();
    else await api.post('/auth/logout');
  },
  /** Forgets the local credential after the server already ended the session. */
  forget: () => {
    if (authMode() === 'legacy') forgetLegacyToken();
  },
  async register(name: string, email: string, password: string): Promise<void> {
    if (authMode() === null) await probeAuth();
    await api.post('/user/register', { name, email, password });
  },
};

/** pt-BR message for a failed login: the API answers a generic 401, and 429 while throttling. */
export function loginErrorMessage(error: unknown): string {
  const code = status(error);
  if (code === 429) return 'Muitas tentativas. Aguarde alguns minutos e tente de novo.';
  if (code === 401 || code === 403) return 'E-mail ou senha inválidos. Tente novamente.';
  return 'Não foi possível entrar agora. Tente de novo.';
}

const SIGN_IN_PATHS = ['/auth/', '/authenticate'];

/**
 * Calls onExpired when the API answers 401 outside the sign-in routes: the session ended on the
 * server (idle, 7-day limit, logout elsewhere, role change). Returns the function that stops watching.
 */
export function watchSessionExpiry(onExpired: () => void): () => void {
  const id = api.interceptors.response.use(undefined, (error: unknown) => {
    const path = axios.isAxiosError(error) ? error.config?.url ?? '' : '';
    if (status(error) === 401 && !SIGN_IN_PATHS.some((prefix) => path.startsWith(prefix))) onExpired();
    return Promise.reject(error);
  });
  return () => api.interceptors.response.eject(id);
}
