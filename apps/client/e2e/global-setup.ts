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
  const res = await fetch(`${API_BASE_URL}${path}`, {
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

/**
 * Asks GET /auth/csrf, as the SPA does: true and a CSRF cookie in the jar when the API runs with
 * sessions on (ADR 018); false while oriens.auth.session-enabled is off (401 or 404).
 */
export async function sessionsEnabled(jar: Jar = new Map()): Promise<boolean> {
  const res = await fetch(`${API_BASE_URL}/auth/csrf`);
  if (res.status === 401 || res.status === 404) return false;
  if (!res.ok) throw new Error(`globalSetup: GET /auth/csrf -> ${res.status}`);
  keep(jar, res);
  return true;
}

/** Registra uma conta sintética que pode ser isolada por cenário. */
export async function registerTestAccount() {
  const email = `e2e-${Date.now()}-${randomBytes(4).toString("hex")}@oriens.test`;
  const password = `E2e!${randomBytes(16).toString("hex")}`;

  // With sessions on, sign-up needs the CSRF cookie and header.
  const jar: Jar = new Map();
  await sessionsEnabled(jar);
  await call("/user/register", { body: { name: "Conta E2E Oriens", email, password }, jar });
  return { email, password };
}

export interface ApiAuth {
  userId: number;
  headers: Record<string, string>;
}

/** Signs in to the API to seed data: session cookie and CSRF when sessions are on, else the legacy Bearer. */
/**
 * The session of the shared account, signed in once by globalSetup when sessions are on. Reusing it keeps
 * the suite under the API login limit (oriens.auth.login-limit-per-email, 10 per minute).
 */
export function sharedSession(): { userId: number; cookies: [string, string][] } | null {
  return process.env.E2E_SESSION ? JSON.parse(process.env.E2E_SESSION) : null;
}

export async function signInToApi(email: string, password: string): Promise<ApiAuth> {
  const shared = sharedSession();
  if (shared && email === process.env.E2E_EMAIL) {
    return { userId: shared.userId, headers: cookieHeaders(new Map(shared.cookies)) };
  }
  const jar: Jar = new Map();
  if (await sessionsEnabled(jar)) {
    const { data } = await call("/auth/login", { body: { email, password }, jar });
    return { userId: data.id, headers: cookieHeaders(jar) };
  }
  const auth = await call("/authenticate", { body: { email, password } });
  const token = (auth.headers.get("authorization") ?? "").split(" ")[1];
  if (!token) throw new Error("globalSetup: token de autenticação não recebido");
  const userId = JSON.parse(Buffer.from(token.split(".")[1], "base64url").toString()).userId;
  return { userId, headers: { Authorization: `Bearer ${token}` } };
}

/** Compartilha uma conta sintética e seu token com as suítes que usam o setup global. */
export default async function globalSetup() {
  const { email, password } = await registerTestAccount();
  // The seeding suites still use the legacy Bearer, which the API accepts in both modes until PR5.
  const auth = await call("/authenticate", { body: { email, password } });
  const token = (auth.headers.get("authorization") ?? "").split(" ")[1];
  if (!token) {
    throw new Error("globalSetup: token de autenticação não recebido");
  }

  process.env.E2E_EMAIL = email;
  process.env.E2E_PASSWORD = password;
  process.env.E2E_TOKEN = token;

  // With sessions on, sign the shared account in once; login() and signInToApi() reuse this session.
  const jar: Jar = new Map();
  if (await sessionsEnabled(jar)) {
    const { data } = await call("/auth/login", { body: { email, password }, jar });
    process.env.E2E_SESSION = JSON.stringify({ userId: data.id, cookies: [...jar] });
  }
}
