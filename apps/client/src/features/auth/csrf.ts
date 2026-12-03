/** Production sends the __Host- cookie; development over HTTP drops the prefix (ADR 018). */
const CSRF_COOKIES = ['__Host-XSRF-TOKEN', 'XSRF-TOKEN'] as const;
const SAFE_METHODS = new Set(['get', 'head', 'options']);

/** The CSRF token the API set in a readable cookie, or null before GET /auth/csrf. */
export function readCsrfToken(cookies: string = document.cookie): string | null {
  const pairs = cookies.split(';').map((pair) => pair.trim());
  for (const name of CSRF_COOKIES) {
    const pair = pairs.find((candidate) => candidate.startsWith(`${name}=`));
    if (pair) return decodeURIComponent(pair.slice(name.length + 1));
  }
  return null;
}

/** Every request that can change state carries X-XSRF-TOKEN, login and logout included. */
export const needsCsrf = (method: string | undefined) => !SAFE_METHODS.has((method ?? 'get').toLowerCase());
