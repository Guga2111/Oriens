import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, toast } from '@/components/ui/sonner';
import { canDiscardCycle, canStartCycle, cycleDuration, cycleProgress, rewatchVerb } from '@/lib/entertainment-item';
import EntertainmentItemPage from '@/pages/EntertainmentItemPage';
import EntertainmentLibraryPage from '@/pages/EntertainmentLibraryPage';
import api from '@/services/api';
import type { ConsumptionRecord, LibraryCycle, LibraryEntry, LibraryEntryDetail, MediaDetail } from '@/types/entertainment';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-20' }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const del = vi.mocked(api.delete);

const cycle = (overrides: Partial<LibraryCycle> & { id: number; number: number }): LibraryCycle => ({
  version: 0, status: 'COMPLETED', startedOn: '2026-12-02', finishedOn: '2026-12-02', rating: null, notes: null,
  platform: null, completionType: null, totalPages: null, minutesPlayed: 0, ...overrides,
} as LibraryCycle);

const FIRST = cycle({ id: 31, number: 1, rating: 8, notes: 'Vi no cinema.' });
const SECOND = cycle({ id: 32, number: 2, rating: 10, startedOn: '2026-12-18', finishedOn: '2026-12-19' });

const MOVIE: MediaDetail = {
  id: 103, type: 'MOVIE', title: 'Duna: Parte Dois', originalTitle: null, releaseYear: 2024, releaseDate: '2024-02-29', images: {},
  genres: [], externalRating: null, runtimeMinutes: 166, description: null, edition: null, isbn: null, pageCount: null,
  platforms: [], authors: [], sourceUrl: null, ref: { provider: 'tmdb', externalId: '3' }, fetchedAt: '2026-12-01T12:00:00Z', seasons: [],
} as MediaDetail;

const entry = (current: LibraryCycle, rating: number | null, overrides: Partial<LibraryEntry> = {}): LibraryEntry => ({
  id: 3, version: 5, status: current.status, favorite: false, pinnedAt: null, awaitingRelease: false,
  createdAt: '2026-11-01T12:00:00Z', lastActivityAt: '2026-12-19T12:00:00Z',
  item: { id: 103, type: 'MOVIE', title: 'Duna: Parte Dois', releaseYear: 2024, images: {}, platforms: [], originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: 166 },
  cycle: current, rating, nextEpisode: null,
  progress: { watched: current.status === 'COMPLETED', watchedEpisodes: null, totalEpisodes: null, releasedEpisodes: null, currentPage: null, minutesPlayed: null, pagesRead: null, percent: null, totalPages: null },
  ...overrides,
} as LibraryEntry);

let detail: LibraryEntryDetail;

function renderItem() {
  return renderWork(<><Routes><Route path="/entertainment/library/:entryId" element={<EntertainmentItemPage />} /></Routes><Toaster /></>, '/entertainment/library/3');
}

const cyclesTable = async () => within(await screen.findByRole('table', { name: 'Ciclos de consumo' }));

beforeEach(() => {
  vi.clearAllMocks();
  get.mockImplementation(async url => {
    if (url === '/entertainment/library/3') return { data: detail };
    if (url === '/entertainment/library/3/watch-providers') return { data: { url: null, offers: [] } };
    if (url === '/entertainment/library/3/related') return { data: { works: [], trailers: [] } };
    throw new Error(`unexpected GET ${url}`);
  });
});

afterEach(() => { act(() => { toast.dismiss(); }); });

describe('regras dos ciclos', () => {
  it('nomeia a ação pelo tipo e só abre um ciclo novo depois de concluir ou abandonar', () => {
    expect(['MOVIE', 'SERIES', 'ANIME', 'GAME', 'BOOK'].map(type => rewatchVerb(type as LibraryEntry['item']['type'])))
      .toEqual(['Reassistir', 'Reassistir', 'Reassistir', 'Rejogar', 'Reler']);
    expect(canStartCycle(entry(FIRST, 8))).toBe(true);
    expect(canStartCycle(entry(cycle({ id: 1, number: 1, status: 'DROPPED' }), null))).toBe(true);
    expect(canStartCycle(entry(cycle({ id: 1, number: 1, status: 'IN_PROGRESS', finishedOn: null }), null))).toBe(false);
    expect(canDiscardCycle(entry(cycle({ id: 2, number: 2, status: 'IN_PROGRESS', finishedOn: null }), 8))).toBe(true);
    expect(canDiscardCycle(entry(cycle({ id: 1, number: 1, status: 'IN_PROGRESS', finishedOn: null }), null))).toBe(false);
  });

  it('a duração conta os dias do início à conclusão, as horas do jogo e nada para o ciclo em andamento', () => {
    expect(cycleDuration(FIRST, 'MOVIE')).toBe('1 dia');
    expect(cycleDuration(cycle({ id: 1, number: 1, startedOn: '2026-10-01', finishedOn: '2026-11-18' }), 'SERIES')).toBe('49 dias');
    expect(cycleDuration(cycle({ id: 1, number: 1, status: 'IN_PROGRESS', finishedOn: null }), 'BOOK')).toBe('—');
    expect(cycleDuration(cycle({ id: 1, number: 1, minutesPlayed: 135 }), 'GAME')).toBe('2 h 15 min');
    expect(cycleDuration(cycle({ id: 1, number: 1, minutesPlayed: 0 }), 'GAME')).toBe('—');
  });

  it('descreve o progresso que o descarte apaga', () => {
    const series = entry(cycle({ id: 2, number: 2, status: 'IN_PROGRESS' }), null, {
      item: { ...entry(FIRST, 8).item, type: 'SERIES' }, progress: { watchedEpisodes: 3 } as LibraryEntry['progress'],
    });
    expect(cycleProgress(series, [])).toBe('3 episódios marcados');
    const game = { ...series, item: { ...series.item, type: 'GAME' as const } };
    const session = { type: 'GAME_SESSION' } as ConsumptionRecord;
    expect(cycleProgress(game, [session, session])).toBe('2 sessões');
    expect(cycleProgress(game, [])).toBe('');
  });
});

describe('Ciclos de consumo no item', () => {
  it('um filme assistido com nota 8 e reassistido com nota 10 mostra os dois ciclos, cada um com a sua nota', async () => {
    detail = { entry: entry(SECOND, 10), media: MOVIE, records: [], cycles: [FIRST, SECOND] };
    renderItem();
    const table = await cyclesTable();
    const rows = table.getAllByRole('row').slice(1);
    expect(rows).toHaveLength(2);
    expect(within(rows[0]).getAllByRole('cell').map(c => c.textContent)).toEqual(['1º', 'Assistido', '02/12/2026', '02/12/2026', '8', '1 dia']);
    expect(within(rows[1]).getAllByRole('cell').map(c => c.textContent)).toEqual(['2º, atual', 'Assistido', '18/12/2026', '19/12/2026', '10', '2 dias']);
    expect(screen.getByRole('button', { name: /Sua nota 10/ })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Anotações dos ciclos anteriores' })).toBeInTheDocument();
    expect(screen.getByText('Vi no cinema.')).toBeInTheDocument();
  });

  it('Reassistir envia a versão da entrada e o Desfazer descarta o ciclo aberto', async () => {
    const user = userEvent.setup();
    detail = { entry: entry(FIRST, 8), media: MOVIE, records: [], cycles: [FIRST] };
    const opened = cycle({ id: 33, number: 2, status: 'IN_PROGRESS', startedOn: '2026-12-20', finishedOn: null });
    const after = entry(opened, 8, { version: 6 });
    post.mockImplementation(async () => {
      detail = { entry: after, media: MOVIE, records: [], cycles: [FIRST, opened] };
      return { data: after };
    });
    del.mockResolvedValue({ data: entry(FIRST, 8, { version: 7 }) });
    renderItem();

    expect(await screen.findByText('Abre o 2º ciclo do zero. O 1º fica guardado com datas e nota.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Reassistir' }));
    expect(post).toHaveBeenCalledWith('/entertainment/library/3/cycles', null, { headers: { 'If-Match': '"5"' } });

    const notice = await screen.findByText('2º ciclo de Duna: Parte Dois iniciado do zero');
    expect(await screen.findByText('2º ciclo começou do zero')).toBeInTheDocument();
    await user.click(within(notice.closest('[role="status"]') as HTMLElement).getByRole('button', { name: /Desfazer/ }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/entertainment/library/3/cycles/33', { headers: { 'If-Match': '"6"' } }));
  });

  it('sem ciclo encerrado não oferece Reassistir, e um ciclo com progresso pede confirmação para ser descartado', async () => {
    const user = userEvent.setup();
    const reading = cycle({ id: 34, number: 2, status: 'IN_PROGRESS', startedOn: '2026-12-18', finishedOn: null, minutesPlayed: 45 });
    const game = entry(reading, 8, {
      item: { ...entry(FIRST, 8).item, type: 'GAME', title: 'Hades II' },
      progress: { minutesPlayed: 45 } as LibraryEntry['progress'],
    });
    const session = { id: 900, type: 'GAME_SESSION', minutes: 45, occurredOn: '2026-12-18', createdAt: '2026-12-18T12:00:00Z' } as ConsumptionRecord;
    detail = { entry: game, media: { ...MOVIE, type: 'GAME', title: 'Hades II' }, records: [session], cycles: [cycle({ id: 30, number: 1, minutesPlayed: 600 }), reading] };
    del.mockResolvedValue({ data: entry(cycle({ id: 30, number: 1, minutesPlayed: 600 }), 8, { version: 6, item: game.item }) });
    renderItem();

    const table = await cyclesTable();
    expect(within(table.getAllByRole('row')[1]).getByText('10 h')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Rejogar' })).not.toBeInTheDocument();
    expect(screen.queryByText('2º ciclo começou do zero')).not.toBeInTheDocument();
    expect(screen.getByText('Volta ao 1º ciclo como estava. O progresso deste ciclo (1 sessão) é apagado.')).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: 'Descartar 2º ciclo' }));
    const dialog = await screen.findByRole('alertdialog', { name: 'Descartar o 2º ciclo?' });
    expect(del).not.toHaveBeenCalled();
    await user.click(within(dialog).getByRole('button', { name: 'Descartar ciclo' }));
    await waitFor(() => expect(del).toHaveBeenCalledWith('/entertainment/library/3/cycles/34', { headers: { 'If-Match': '"5"' } }));
  });

  it('a nota de um ciclo novo lembra a do ciclo anterior', async () => {
    const user = userEvent.setup();
    const opened = cycle({ id: 33, number: 2, status: 'IN_PROGRESS', startedOn: '2026-12-20', finishedOn: null });
    detail = { entry: entry(opened, 8), media: MOVIE, records: [], cycles: [FIRST, opened] };
    renderItem();
    await user.click(await screen.findByRole('button', { name: 'Avaliar' }));
    expect(await screen.findByText('Antes: 8 no 1º ciclo')).toBeInTheDocument();
    expect(screen.getByText('2º ciclo')).toBeInTheDocument();
  });
});

describe('card de Minha lista', () => {
  it('mostra a nota do ciclo mais recente que tem nota', async () => {
    const opened = cycle({ id: 33, number: 2, status: 'IN_PROGRESS', startedOn: '2026-12-20', finishedOn: null });
    const rewatched = entry(SECOND, 10, { id: 4, item: { ...entry(FIRST, 8).item, id: 104, title: 'Interestelar' } });
    get.mockImplementation(async url => {
      if (url === '/entertainment/library') return { data: { content: [entry(opened, 8), rewatched], number: 0, size: 60, totalElements: 2, totalPages: 1, last: true } };
      throw new Error(`unexpected GET ${url}`);
    });
    renderWork(<EntertainmentLibraryPage />, '/entertainment/library?view=grid');
    const duna = (await screen.findByRole('link', { name: 'Duna: Parte Dois' })).closest('article');
    const interstellar = screen.getByRole('link', { name: 'Interestelar' }).closest('article');
    expect(within(duna as HTMLElement).getByText('Sua nota').parentElement).toHaveTextContent('Sua nota 8');
    expect(within(interstellar as HTMLElement).getByText('Sua nota').parentElement).toHaveTextContent('Sua nota 10');
  });
});

describe('descartar depois de um conflito', () => {
  it('Tentar de novo descarta o mesmo ciclo, nunca o anterior', async () => {
    const user = userEvent.setup();
    const third = cycle({ id: 35, number: 3, status: 'IN_PROGRESS', startedOn: '2026-12-20', finishedOn: null });
    detail = { entry: entry(third, 10), media: MOVIE, records: [], cycles: [FIRST, SECOND, third] };
    const back = entry(SECOND, 10, { version: 8 });
    del.mockImplementationOnce(async () => {
      // Another session already discarded cycle 3: the item now reads cycle 2.
      detail = { entry: back, media: MOVIE, records: [], cycles: [FIRST, SECOND] };
      throw Object.assign(new Error('conflict'), { isAxiosError: true, response: { status: 409, data: { code: 'VERSION_CONFLICT' } } });
    });
    del.mockRejectedValueOnce(Object.assign(new Error('gone'), {
      isAxiosError: true, response: { status: 404, data: { code: 'NOT_FOUND', message: 'Item da biblioteca não encontrado.' } },
    }));
    renderItem();
    await user.click((await screen.findAllByRole('button', { name: 'Descartar 3º ciclo' }))[0]);
    await user.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(del).toHaveBeenCalledTimes(2));
    expect(del.mock.calls.map(([url]) => url)).toEqual(['/entertainment/library/3/cycles/35', '/entertainment/library/3/cycles/35']);
    expect(del.mock.calls[1][1]).toEqual({ headers: { 'If-Match': '"8"' } });
  });
});
