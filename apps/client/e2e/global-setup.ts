import { randomBytes } from "node:crypto";

// API de dev local (container oriens_api_dev).
const API_BASE_URL = process.env.E2E_API_BASE_URL ?? "http://localhost:8080";

/** Cookies a Node client keeps between calls, as the browser would. */
type Jar = Map<string, string>;

function keep(jar: Jar, res: Response) {
  for (const cookie of res.headers.getSetCookie()) {
    const [pair] = cookie.split(";");
    const at = pair.indexOf("=");
    jar.set(pair.slice(0, at), pair.slice(at + 1));
  }
}

/** Headers of a request authenticated by the jar: cookies plus X-XSRF-TOKEN, like the SPA sends. */
function cookieHeaders(jar: Jar): Record<string, string> {
  const headers: Record<string, string> = { Cookie: [...jar].map(([name, value]) => `${name}=${value}`).join("; ") };
  const csrf = jar.get("__Host-XSRF-TOKEN") ?? jar.get("XSRF-TOKEN");
  if (csrf) headers["X-XSRF-TOKEN"] = decodeURIComponent(csrf);
  return headers;
}

async function call(path: string, init: { method?: string; body?: unknown; jar?: Jar } = {}) {
  const res = await fetch(`${API_BASE_URL}/api/v1${path}`, {
    method: init.method ?? "POST",
    headers: { "Content-Type": "application/json", ...(init.jar ? cookieHeaders(init.jar) : {}) },
    body: init.body === undefined ? undefined : JSON.stringify(init.body),
  });
  if (init.jar) keep(init.jar, res);
  const text = await res.text();
  if (!res.ok) {
    throw new Error(`globalSetup: ${init.method ?? "POST"} ${path} -> ${res.status}: ${text}`);
  }
  return { data: text ? JSON.parse(text) : null, headers: res.headers };
}

/** Asks GET /auth/csrf, as the SPA does, and keeps the CSRF cookie in the jar (ADR 018). */
async function loadCsrf(jar: Jar): Promise<void> {
  const res = await fetch(`${API_BASE_URL}/api/v1/auth/csrf`);
  if (!res.ok) throw new Error(`globalSetup: GET /auth/csrf -> ${res.status}`);
  keep(jar, res);
}

/** Registra uma conta sintética que pode ser isolada por cenário. */
export async function registerTestAccount() {
  const email = `e2e-${Date.now()}-${randomBytes(4).toString("hex")}@oriens.test`;
  const password = `E2e!${randomBytes(16).toString("hex")}`;

  // Sign-up needs the CSRF cookie and header.
  const jar: Jar = new Map();
  await loadCsrf(jar);
  await call("/user/register", { body: { name: "Conta E2E Oriens", email, password }, jar });
  return { email, password };
}

export interface ApiAuth {
  userId: number;
  headers: Record<string, string>;
}

/** Signs in to the API to seed data: the session cookie plus the CSRF cookie and header. */
export async function signInToApi(email: string, password: string): Promise<ApiAuth> {
  const jar: Jar = new Map();
  await loadCsrf(jar);
  const { data } = await call("/auth/login", { body: { email, password }, jar });
  return { userId: data.id, headers: cookieHeaders(jar) };
}

/** The API session globalSetup opened for the seeding suites. */
export function apiSession(): ApiAuth {
  const headers = process.env.E2E_API_HEADERS;
  if (!headers) throw new Error("E2E_API_HEADERS ausente — globalSetup não rodou?");
  return { userId: Number(process.env.E2E_USER_ID), headers: JSON.parse(headers) };
}

/**
 * Compartilha uma conta sintética e uma sessão da API com as suítes que usam o setup global.
 * Um logout dessa conta encerra a sessão compartilhada: testes de saída usam contas próprias.
 */
export default async function globalSetup() {
  const { email, password } = await registerTestAccount();
  const { userId, headers } = await signInToApi(email, password);

  process.env.E2E_EMAIL = email;
  process.env.E2E_PASSWORD = password;
  process.env.E2E_USER_ID = String(userId);
  process.env.E2E_API_HEADERS = JSON.stringify(headers);
}

/**
 * The cookies of a session opened by signInToApi. Reusing them keeps the suite under the login limits of the API
 * (oriens.auth.login-limit-per-email, 10 per minute) and of Nginx (10 per minute per IP).
 */
export function sessionCookies(session: ApiAuth): [string, string][] {
  return (session.headers.Cookie ?? "").split("; ").filter(Boolean).map((pair) => {
    const at = pair.indexOf("=");
    return [pair.slice(0, at), pair.slice(at + 1)] as [string, string];
  });
}
