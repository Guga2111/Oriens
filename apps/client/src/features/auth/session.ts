/**
 * How this tab authenticates. The probe of GET /auth/csrf decides once: "cookie" when the API has
 * sessions on (ADR 018), "legacy" while the flag is off (JWT in localStorage, removed in PR5).
 */
export type AuthMode = 'cookie' | 'legacy';

let mode: AuthMode | null = null;
export const authMode = () => mode;
/** null while the probe runs or after it failed: no Bearer and no legacy fallback until it answers. */
export const setAuthMode = (next: AuthMode | null) => {
  mode = next;
};

/**
 * Changes on every sign-in and sign-out in this tab. Work queued under one session compares it
 * before reaching the API, so it never runs as another user or after the logout.
 */
let generation = 0;
export const currentSessionGeneration = () => generation;
export const nextSessionGeneration = () => ++generation;
