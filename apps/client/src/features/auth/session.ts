/**
 * Changes on every sign-in and sign-out in this tab. Work queued under one session compares it
 * before reaching the API, so it never runs as another user or after the logout.
 */
let generation = 0;
export const currentSessionGeneration = () => generation;
export const nextSessionGeneration = () => ++generation;
