import type { ResolvedTheme, Theme } from '@/types/settings';

/** The preferences offered, in order; the choice is kept by the API. */
export const THEMES = [
  { value: 'light', label: 'Claro' },
  { value: 'dark', label: 'Escuro' },
  { value: 'system', label: 'Sistema' },
] as const satisfies readonly { value: Theme; label: string }[];

export const DARK_DEVICE = '(prefers-color-scheme: dark)';

/** index.html repeats this rule before the first paint, when no module has loaded yet: change both together. */
export function resolveTheme(theme: Theme | undefined, deviceIsDark: boolean): ResolvedTheme {
  return theme === 'dark' || (theme === 'system' && deviceIsDark) ? 'dark' : 'light';
}

export function applyTheme(theme: ResolvedTheme) {
  const root = document.documentElement;
  root.classList.remove('light', 'dark');
  root.classList.add(theme);
}
