import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { MemoryRouter } from 'react-router';
import { toast } from 'sonner';
import { afterEach, beforeEach, expect, test, vi } from 'vitest';
import { AppAccountMenu } from '@/components/layout/AppAccountMenu';
import { AppearanceSection } from '@/components/settings/AppearanceSection';
import { Toaster } from '@/components/ui/sonner';
import { SettingsProvider } from '@/context/SettingsContext';
import { DARK_DEVICE, resolveTheme } from '@/lib/theme';
import settingsService from '@/services/settingsService';
import type { Theme, UserPreferences } from '@/types/settings';

vi.mock('@/context/AuthContext', () => ({
  useAuth: () => ({ userId: 7, isAuthenticated: true, username: 'Conta de teste', userEmail: 'fixture@example.invalid', profileImageUrl: null, logout: vi.fn() }),
}));
vi.mock('@/hooks/useSound', () => ({ useSound: () => vi.fn() }));
vi.mock('@/hooks/useProfileImage', () => ({ useProfileImage: () => vi.fn() }));
vi.mock('@/services/settingsService', () => ({ default: { getPreferences: vi.fn(), updatePreference: vi.fn() } }));

const root = document.documentElement;
const originalMatchMedia = window.matchMedia;
let deviceIsDark = false;
const listeners = new Set<() => void>();

function switchDevice(dark: boolean) {
  deviceIsDark = dark;
  act(() => listeners.forEach(listener => listener()));
}

const preferences = (theme: Theme): UserPreferences => ({ notifications: true, sound: false, theme, taskView: 'peek' });

async function open(theme: Theme) {
  vi.mocked(settingsService.getPreferences).mockResolvedValue(preferences(theme));
  vi.mocked(settingsService.updatePreference).mockImplementation(async (_, key, value) => ({ ...preferences(theme), [key]: value }));
  render(<MemoryRouter><SettingsProvider><AppearanceSection /><AppAccountMenu /><Toaster /></SettingsProvider></MemoryRouter>);
  await screen.findByRole('group', { name: 'Tema' });
}

const option = (name: string) => within(screen.getByRole('group', { name: 'Tema' })).getByRole('radio', { name });

beforeEach(() => {
  deviceIsDark = false;
  window.matchMedia = ((query: string) => query !== DARK_DEVICE ? originalMatchMedia(query) : {
    ...originalMatchMedia(query),
    get matches() { return deviceIsDark; },
    addEventListener: (_: string, listener: () => void) => listeners.add(listener),
    removeEventListener: (_: string, listener: () => void) => listeners.delete(listener),
  }) as typeof window.matchMedia;
});

afterEach(() => {
  toast.dismiss();
  window.matchMedia = originalMatchMedia;
  listeners.clear();
  root.className = '';
});

test.each([
  ['light', false, 'light'], ['light', true, 'light'],
  ['dark', false, 'dark'], ['dark', true, 'dark'],
  ['system', false, 'light'], ['system', true, 'dark'],
  [undefined, true, 'light'],
] as const)('preferência %s com aparelho escuro=%s mostra %s', (theme, dark, shown) => {
  expect(resolveTheme(theme, dark)).toBe(shown);
});

test('com Sistema, a tela acompanha a troca do aparelho sem recarregar nem salvar', async () => {
  await open('system');
  expect(option('Sistema')).toBeChecked();
  expect(root).toHaveClass('light', { exact: true });

  switchDevice(true);
  expect(root).toHaveClass('dark', { exact: true });
  switchDevice(false);
  expect(root).toHaveClass('light', { exact: true });
  expect(settingsService.updatePreference).not.toHaveBeenCalled();
});

test.each(['light', 'dark'] as const)('com a escolha fixa %s, a troca do aparelho não muda nada', async (theme) => {
  await open(theme);
  for (const dark of [true, false]) {
    switchDevice(dark);
    expect(root).toHaveClass(theme, { exact: true });
  }
});

test('escolher Sistema salva a preferência e aplica o tema do aparelho', async () => {
  deviceIsDark = true;
  await open('light');
  await userEvent.click(option('Sistema'));
  expect(settingsService.updatePreference).toHaveBeenCalledWith(7, 'theme', 'system');
  await waitFor(() => expect(option('Sistema')).toBeChecked());
  expect(root).toHaveClass('dark', { exact: true });
  // The toasts follow the theme on screen too.
  expect(await screen.findByText('O tema agora segue o aparelho')).toBeInTheDocument();
  expect(document.querySelector('[data-sonner-toaster]')).toHaveAttribute('data-sonner-theme', 'dark');
});

test('falha ao salvar volta à escolha anterior, que continua seguindo o aparelho', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {});
  deviceIsDark = true;
  await open('system');
  let fail = (_: Error) => {};
  vi.mocked(settingsService.updatePreference).mockReturnValue(new Promise((_, reject) => { fail = reject; }));

  await userEvent.click(option('Claro'));
  expect(root).toHaveClass('light', { exact: true });
  await act(async () => fail(new Error('offline')));

  expect(option('Sistema')).toBeChecked();
  expect(root).toHaveClass('dark', { exact: true });
  switchDevice(false);
  expect(root).toHaveClass('light', { exact: true });
});

test.each([[true, 'Tema claro', 'light'], [false, 'Tema escuro', 'dark']] as const)(
  'com Sistema e aparelho escuro=%s, o menu da conta oferece "%s" e grava a escolha fixa %s', async (dark, item, chosen) => {
    deviceIsDark = dark;
    await open('system');
    await userEvent.click(screen.getByRole('button', { name: 'Menu da conta' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: item }));
    expect(settingsService.updatePreference).toHaveBeenCalledWith(7, 'theme', chosen);
    await waitFor(() => expect(option(chosen === 'light' ? 'Claro' : 'Escuro')).toBeChecked());
    switchDevice(!dark);
    expect(root).toHaveClass(chosen, { exact: true });
  });
