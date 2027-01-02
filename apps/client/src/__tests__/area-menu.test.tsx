import { act, fireEvent, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Link } from 'react-router';
import { AppLayout } from '@/components/layout/AppLayout';
import { renderWork } from './work-fixtures';

vi.mock('@/hooks/use-mobile', () => ({ useIsMobile: () => true }));
vi.mock('@/components/common/AppHeader', () => ({ AppHeader: () => <Link to="/stats">Ver métricas</Link> }));
vi.mock('@/components/layout/AppSidebar', () => ({ AppSidebar: () => <Link to="/goals">Metas</Link> }));
vi.mock('@/components/dashboard/NotificationBell', () => ({ NotificationBell: () => null }));
vi.mock('@/components/layout/AppAccountMenu', () => ({ AppAccountMenu: () => null }));
vi.mock('@/components/tasks/TaskEditor', () => ({ TaskEditor: () => null }));
vi.mock('@/components/projects/CreateProjectDialog', () => ({ CreateProjectDialog: () => null }));
vi.mock('@/components/goals/GoalEditor', () => ({ GoalEditorDialog: () => null }));

const media = window.matchMedia;
let reducedMotion = false;

beforeEach(() => {
  vi.useFakeTimers();
  reducedMotion = false;
  window.matchMedia = ((query: string) => ({ ...media(query), matches: query.includes('reduced-motion') && reducedMotion })) as typeof window.matchMedia;
  document.documentElement.style.setProperty('--motion-base', '250ms');
});

afterEach(() => {
  vi.useRealTimers();
  window.matchMedia = media;
  document.documentElement.style.removeProperty('--motion-base');
});

const menu = () => screen.queryByRole('dialog', { name: 'Navegação Oriens' });
const openMenu = () => fireEvent.click(screen.getByRole('button', { name: 'Alternar menu de navegação' }));
const pick = (name: string) => fireEvent.click(within(menu()!).getByRole('link', { name }));

it('trocar de área marca a nova na hora e fecha o menu quando o laranja chega', () => {
  renderWork(<AppLayout />, '/home');
  openMenu();
  pick('Lazer');
  expect(within(menu()!).getByRole('link', { current: 'page' })).toHaveAccessibleName('Lazer');
  act(() => { vi.advanceTimersByTime(249); });
  expect(menu()).toBeInTheDocument();
  act(() => { vi.advanceTimersByTime(1); });
  expect(menu()).not.toBeInTheDocument();
});

it('fecha na hora dentro da mesma área', () => {
  renderWork(<AppLayout />, '/home');
  openMenu();
  pick('Metas');
  expect(menu()).not.toBeInTheDocument();
});

it('fecha na hora com movimento reduzido', () => {
  reducedMotion = true;
  renderWork(<AppLayout />, '/home');
  openMenu();
  pick('Lazer');
  expect(menu()).not.toBeInTheDocument();
});

it('trocar de área pela página não fecha o menu aberto logo depois', () => {
  renderWork(<AppLayout />, '/home');
  fireEvent.click(screen.getByRole('link', { name: 'Ver métricas' }));
  openMenu();
  act(() => { vi.advanceTimersByTime(1000); });
  expect(menu()).toBeInTheDocument();
});
