import axios from 'axios';
import api from '@/services/api';
import type { Schema } from '@/api/schema';
import { readCsrfToken } from './csrf';

type UserView = Schema<'UserView'>;
export type CsrfView = Schema<'CsrfView'>;

/** What the app knows about the signed-in user. */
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

/**
 * GET /auth/csrf sets the CSRF cookie every mutation echoes, the login included, and tells whether
 * sign-up is open. It also drops the token an older version kept in localStorage (ADR 018).
 */
export async function loadCsrf(): Promise<CsrfView> {
  localStorage.removeItem('authToken');
  return (await api.get<CsrfView>('/auth/csrf')).data;
}

/** The CSRF cookie may be missing when the first GET /auth/csrf failed; a mutation fetches it again. */
async function ensureCsrf(): Promise<void> {
  if (!readCsrfToken()) await loadCsrf();
}

/** The signed-in user, or null when this browser has no valid session. */
export async function currentUser(): Promise<AuthUser | null> {
  try {
    return fromView((await api.get<UserView>('/auth/me')).data);
  } catch (error) {
    if (status(error) === 401) return null;
    throw error;
  }
}

export const authService = {
  async login(email: string, password: string): Promise<AuthUser> {
    await ensureCsrf();
    return fromView((await api.post<UserView>('/auth/login', { email, password })).data);
  },
  /** Ends the session on the server: the cookie is HttpOnly, so only the server can end it. */
  async logout(): Promise<void> {
    await api.post('/auth/logout');
  },
  async register(name: string, email: string, password: string): Promise<void> {
    await ensureCsrf();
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

const SIGN_IN_PATHS = ['/auth/'];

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
