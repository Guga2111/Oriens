import { render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { NotificationBell } from '@/components/dashboard/NotificationBell';
import apiClient from '@/services/api';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), post: vi.fn(), patch: vi.fn(), delete: vi.fn() } }));
vi.mock('sonner', () => ({ toast: { error: vi.fn(), success: vi.fn(), info: vi.fn() } }));

const notification = { id: 1, message: 'Tarefa vence hoje', read: false, createdAt: '2026-12-28T12:00:00' };

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(apiClient.get).mockResolvedValue({ data: [notification] });
});

async function openClearDialog(user: ReturnType<typeof userEvent.setup>) {
  await user.click(await screen.findByRole('button', { name: 'Notificações não lidas' }));
  await user.click(await screen.findByText('Limpar todas'));
  return screen.findByRole('alertdialog', { name: 'Limpar notificações?' });
}

it('confirma a remoção quando a API responde 204 sem corpo', async () => {
  // Axios yields an empty string for a response without a body.
  vi.mocked(apiClient.delete).mockResolvedValue({ status: 204, data: '' });
  const user = userEvent.setup();
  render(<NotificationBell />);

  const dialog = await openClearDialog(user);
  expect(apiClient.delete).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: 'Limpar todas' }));

  await waitFor(() => expect(toast.success).toHaveBeenCalledWith('Notificações removidas.'));
  expect(apiClient.delete).toHaveBeenCalledExactlyOnceWith('/notifications/user/7');
  expect(toast.info).not.toHaveBeenCalled();
  await user.click(await screen.findByRole('button', { name: 'Notificações' }));
  expect(await screen.findByText('Nenhuma notificação nova.')).toBeVisible();
});

it('mantém a lista e mostra o erro quando a API falha', async () => {
  vi.mocked(apiClient.delete).mockRejectedValue(new Error('offline'));
  const user = userEvent.setup();
  render(<NotificationBell />);

  const dialog = await openClearDialog(user);
  await user.click(within(dialog).getByRole('button', { name: 'Limpar todas' }));

  await waitFor(() => expect(toast.error).toHaveBeenCalledWith('Não foi possível remover as notificações. Tente novamente.'));
  expect(toast.success).not.toHaveBeenCalled();
  await user.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
  await user.click(await screen.findByRole('button', { name: 'Notificações não lidas' }));
  expect(await screen.findByText('Tarefa vence hoje')).toBeVisible();
});

it('limpa só com o teclado e devolve o foco ao sino', async () => {
  vi.mocked(apiClient.delete).mockResolvedValue({ status: 204, data: '' });
  const user = userEvent.setup();
  render(<NotificationBell />);
  const bell = await screen.findByRole('button', { name: 'Notificações não lidas' });
  bell.focus();

  await user.keyboard('{Enter}');
  const item = await screen.findByRole('menuitem', { name: 'Limpar todas' });
  await user.keyboard('{End}');
  await waitFor(() => expect(item).toHaveFocus());
  await user.keyboard('{Enter}');
  const dialog = await screen.findByRole('alertdialog');
  await waitFor(() => expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveFocus());

  await user.keyboard('{Escape}');
  await waitFor(() => expect(bell).toHaveFocus());
  expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument();
  expect(apiClient.delete).not.toHaveBeenCalled();

  await user.keyboard('{Enter}');
  await screen.findByRole('menuitem', { name: 'Limpar todas' });
  await user.keyboard('{End}{Enter}');
  await screen.findByRole('alertdialog');
  await user.keyboard('{Tab}{Enter}');
  await waitFor(() => expect(apiClient.delete).toHaveBeenCalledOnce());
  await waitFor(() => expect(bell).toHaveFocus());
});

it('avisa quando as notificações não puderam ser carregadas', async () => {
  vi.mocked(apiClient.get).mockRejectedValue(new Error('offline'));
  const user = userEvent.setup();
  render(<NotificationBell />);

  await user.click(await screen.findByRole('button', { name: 'Notificações' }));

  expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar as notificações.');
  expect(screen.queryByText('Nenhuma notificação nova.')).not.toBeInTheDocument();
});
