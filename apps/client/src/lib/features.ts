/** The whole Saúde context: off unless the build has `VITE_HEALTH_ENABLED=true` (docs/guides/health-screens.md). */
export const HEALTH_ENABLED = import.meta.env.VITE_HEALTH_ENABLED === 'true';
