import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import {
  historyApiParams, historyDayHeading, historyDays, historyStateFromParams, historyStateToParams, historyText,
} from '@/lib/entertainment-history';
import EntertainmentHistoryPage from '@/pages/EntertainmentHistoryPage';
import api from '@/services/api';
import type { ConsumptionRecord, HistoryPage, HistoryRecord, LibraryItem } from '@/types/entertainment';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-07' }));

const get = vi.mocked(api.get);
const patch = vi.mocked(api.patch);
const remove = vi.mocked(api.delete);

const item = (id: number, type: LibraryItem['type'], title: string) => ({
  id, type, title, releaseYear: 2026, images: {}, platforms: [], originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: null,
}) as unknown as LibraryItem;

function row(id: number, entryId: number, it: LibraryItem, type: ConsumptionRecord['type'], occurredOn: string,
             rest: Partial<ConsumptionRecord> = {}, cycleNumber = 1): HistoryRecord {
  return {
    entryId, item: it, cycleId: entryId + 500, cycleNumber, cycleVersion: 3,
    record: { id, type, occurredOn, createdAt: `${occurredOn}T01:41:00Z`, ...rest } as ConsumptionRecord,
  };
}

const frieren = item(101, 'ANIME', 'Frieren — 2ª temporada');
const hades = item(102, 'GAME', 'Hades II');
const torto = item(103, 'BOOK', 'Torto Arado');

/** The prototype's diary: two episodes and a session today, a reading session and a state change before. */
const diary = [
  row(1, 1, frieren, 'EPISODE', '2026-12-07', { season: 1, episode: 5 }),
  row(13, 1, frieren, 'EPISODE', '2026-12-07', { season: 1, episode: 4 }),
  row(2, 2, hades, 'GAME_SESSION', '2026-12-07', { minutes: 90, platform: 'PC' }),
  row(4, 3, torto, 'READING_SESSION', '2026-12-05', { startPage: 24, endPage: 80 }),
  row(9, 2, hades, 'STATUS', '2026-12-01', { fromStatus: 'PLANNED', toStatus: 'IN_PROGRESS' }),
];

const page = (content: HistoryRecord[], last = true): { data: HistoryPage } => ({
  data: { content, last, number: 0, totalElements: content.length, totalPages: 1, size: 50, first: true, empty: !content.length, numberOfElements: content.length } as unknown as HistoryPage,
});

const historyCalls = () => get.mock.calls.filter(([url]) => url === '/entertainment/history');
const lastParams = () => (historyCalls().at(-1)?.[1] as { params: URLSearchParams }).params;

function Location() {
  return <output aria-label="URL">{useLocation().search}</output>;
}

const renderHistory = (route = '/entertainment/history') => renderWork(<><EntertainmentHistoryPage /><Location /><Toaster /></>, route);

beforeEach(() => {
  vi.clearAllMocks();
  get.mockResolvedValue(page(diary));
});

describe('Histórico helpers', () => {
  it('keeps the filters in the URL and resolves the period on the product today', () => {
    expect(historyStateFromParams(new URLSearchParams())).toEqual({ period: '30', type: null, query: '' });
    const state = historyStateFromParams(new URLSearchParams('period=7&type=GAME&q=hades'));
    expect(state).toEqual({ period: '7', type: 'GAME', query: 'hades' });
    expect(historyStateToParams(state).toString()).toBe('period=7&type=GAME&q=hades');
    expect(historyStateFromParams(new URLSearchParams('period=week&type=TOY')).period).toBe('30');

    expect(historyApiParams(state, '2026-12-07').toString()).toBe('from=2026-12-01&to=2026-12-07&type=GAME&q=hades');
    expect(historyApiParams({ period: '30', type: null, query: '' }, '2026-12-07').toString()).toBe('from=2026-11-08&to=2026-12-07');
    expect(historyApiParams({ period: 'year', type: null, query: '' }, '2026-12-07').toString()).toBe('from=2026-01-01&to=2026-12-07');
    expect(historyApiParams({ period: 'all', type: null, query: '' }, '2026-12-07').toString()).toBe('');
  });

  it('groups by day and words each record like the prototype', () => {
    expect(historyDays(diary).map(d => [d.day, d.records.length])).toEqual([['2026-12-07', 3], ['2026-12-05', 1], ['2026-12-01', 1]]);
    expect(historyDayHeading('2026-12-07', '2026-12-07')).toBe('Hoje');
    expect(historyDayHeading('2026-12-05', '2026-12-07')).toBe('Sábado, 5 de dezembro de 2026');
    expect(diary.map(historyText)).toEqual([
      'Episódio 5', 'Episódio 4', 'Sessão de 1 h 30 min no PC', 'Páginas 24 a 80', 'De Quero jogar para Jogando',
    ]);
    expect(historyText(row(8, 4, item(104, 'MOVIE', 'Duna'), 'WATCH', '2026-12-02', {}, 2))).toBe('Assistido pela 2ª vez');
  });
});

describe('EntertainmentHistoryPage', () => {
  it('shows the diary by day with its actions only on progress records', async () => {
    renderHistory();
    const today = await screen.findByRole('region', { name: 'Hoje' });
    expect(within(today).getAllByRole('listitem')).toHaveLength(3);
    expect(within(today).getAllByRole('link', { name: 'Frieren — 2ª temporada' })[0]).toHaveAttribute('href', '/entertainment/library/1');
    expect(within(today).getByText('Sessão de 1 h 30 min no PC')).toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Sábado, 5 de dezembro de 2026' })).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Excluir registro: Torto Arado, Páginas 24 a 80' })).toBeEnabled();
    const trail = screen.getByRole('region', { name: 'Terça, 1 de dezembro de 2026' });
    expect(within(trail).queryByRole('button')).not.toBeInTheDocument();
    expect(lastParams().toString()).toBe('from=2026-11-08&to=2026-12-07&page=0&size=50');
  });

  it('filters by period and type through the panel and keeps them in the URL', async () => {
    const user = userEvent.setup();
    renderHistory();
    await screen.findByRole('region', { name: 'Hoje' });
    await user.click(screen.getByRole('button', { name: /Filtros/ }));
    await user.click(await screen.findByRole('radio', { name: 'Últimos 7 dias' }));
    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent('period=7'));
    await waitFor(() => expect(lastParams().get('from')).toBe('2026-12-01'));
  });

  it('removes a record after confirmation and refreshes the Lazer', async () => {
    const user = userEvent.setup();
    remove.mockResolvedValue({ data: undefined });
    renderHistory();
    await user.click(await screen.findByRole('button', { name: 'Excluir registro: Torto Arado, Páginas 24 a 80' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Excluir este registro?' });
    expect(within(dialog).getByText('Torto Arado: Páginas 24 a 80. O progresso do ciclo é recalculado sem ele.')).toBeInTheDocument();
    get.mockResolvedValue(page(diary.filter(r => r.record.id !== 4)));
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }));

    await waitFor(() => expect(remove).toHaveBeenCalledWith('/entertainment/history/4', { headers: { 'If-Match': '"3"' } }));
    expect(await screen.findByText('Registro excluído e progresso recalculado')).toBeInTheDocument();
    await waitFor(() => expect(screen.queryByRole('region', { name: 'Sábado, 5 de dezembro de 2026' })).not.toBeInTheDocument());
  });

  it('edits the date of a record, never into the future', async () => {
    const user = userEvent.setup();
    patch.mockResolvedValue({ data: diary[2] });
    renderHistory();
    await user.click(await screen.findByRole('button', { name: 'Editar data: Hades II, Sessão de 1 h 30 min no PC' }));
    const dialog = await screen.findByRole('dialog', { name: 'Editar data do registro' });
    const input = within(dialog).getByLabelText('Data');
    expect(input).toHaveAttribute('max', '2026-12-07');
    await user.clear(input);
    await user.type(input, '2026-12-08');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(within(dialog).getByText('A data não pode ser futura.')).toBeInTheDocument();
    expect(patch).not.toHaveBeenCalled();

    await user.clear(input);
    await user.type(input, '2026-12-06');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/entertainment/history/2', { occurredOn: '2026-12-06' }, { headers: { 'If-Match': '"3"' } }));
    expect(await screen.findByText('Data atualizada e progresso recalculado')).toBeInTheDocument();
  });

  it('reloads the diary when the record changed in another session', async () => {
    const user = userEvent.setup();
    const conflict = new AxiosError('conflict', '409', undefined, undefined, {
      status: 409, statusText: 'Conflict', headers: {}, config: { headers: new AxiosHeaders() },
      data: { code: 'VERSION_CONFLICT', message: 'Os dados mudaram.' },
    });
    remove.mockRejectedValue(conflict);
    renderHistory();
    await user.click(await screen.findByRole('button', { name: 'Excluir registro: Torto Arado, Páginas 24 a 80' }));
    const calls = historyCalls().length;
    await user.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Este registro mudou em outra sessão.')).toBeInTheDocument();
    await waitFor(() => expect(historyCalls().length).toBeGreaterThan(calls));
  });

  it('shows the empty state with a way to Buscar', async () => {
    get.mockResolvedValue(page([]));
    renderHistory();
    expect(await screen.findByText('Nenhum registro neste período')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
  });

  it('offers a retry when the diary fails', async () => {
    get.mockRejectedValue(new Error('down'));
    renderHistory();
    const alert = await screen.findByRole('alert', {}, { timeout: 10_000 });
    expect(within(alert).getByText('Não foi possível carregar o histórico')).toBeInTheDocument();
    get.mockResolvedValue(page(diary));
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('region', { name: 'Hoje' })).toBeInTheDocument();
  });

  it('announces the loading state', () => {
    get.mockReturnValue(new Promise(() => {}));
    renderHistory();
    expect(screen.getByText('Carregando o histórico…').closest('[role="status"]')).toBeInTheDocument();
  });
});
