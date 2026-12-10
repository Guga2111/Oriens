import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { PickButton } from '@/components/entertainment/pick/PickDialog';
import { Toaster } from '@/components/ui/sonner';
import {
  activePickFilterCount, defaultPickFilters, pickApiParams, pickFitLabel, remembered,
} from '@/lib/entertainment-pick';
import api from '@/services/api';
import type { LibraryEntry, LibraryItem, PickPool, PickResult } from '@/types/entertainment';
import { pageOf, renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-20' }));

const get = vi.mocked(api.get);

const item = (id: number, type: LibraryItem['type'], title: string) => ({
  id, type, title, releaseYear: 2026, images: {}, platforms: [], originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: 24,
}) as unknown as LibraryItem;

const frieren = {
  id: 2, version: 0, status: 'IN_PROGRESS', favorite: false, pinnedAt: null, awaitingRelease: false,
  createdAt: '2026-12-01T12:00:00Z', lastActivityAt: '2026-12-19T23:00:00Z', item: item(102, 'ANIME', 'Frieren — 2ª temporada'),
  cycle: null, progress: { watchedEpisodes: 4, releasedEpisodes: 10, totalEpisodes: 10 }, nextEpisode: { season: 1, episode: 5 },
} as unknown as LibraryEntry;
const longMovie = item(101, 'MOVIE', 'Filme longo');
const game = item(103, 'GAME', 'Jogo de fantasia');

/** The spec's library: the 140 min movie, Frieren T2 in progress and a game, all fantasy. */
function poolFor(params: URLSearchParams): PickPool {
  const example = params.has('maxMinutes');
  return {
    eligible: example ? 1 : 3,
    preview: example ? [frieren.item] : [longMovie, frieren.item, game],
    types: [
      { type: 'MOVIE', count: example ? 0 : 1 }, { type: 'SERIES', count: 0 }, { type: 'ANIME', count: 1 },
      { type: 'GAME', count: example ? 0 : 1 }, { type: 'BOOK', count: 0 },
    ],
    statuses: [{ status: 'PLANNED', count: example ? 0 : 2 }, { status: 'IN_PROGRESS', count: 1 },
      { status: 'COMPLETED', count: 0 }, { status: 'DROPPED', count: 0 }],
    genres: [{ value: 'Animação', count: 1 }, { value: 'Fantasia', count: example ? 1 : 3 }],
    platforms: [{ value: 'PC', count: 1 }],
  };
}

const drawn = (rest: Partial<PickResult> = {}): PickResult => ({
  entry: frieren, minutes: 24, episode: { season: 1, episode: 5 }, repeated: false, eligible: 1, reel: [], ...rest,
});

let nextPick: PickResult;
let poolFails = false;

function mockApi() {
  get.mockImplementation(async (url: string, config?: { params?: URLSearchParams }) => {
    if (url === '/entertainment/pick/pool') {
      if (poolFails) throw new Error('offline');
      return { data: poolFor(config!.params!) };
    }
    if (url === '/entertainment/pick') return { data: nextPick };
    if (url === '/entertainment/library') return { data: { ...pageOf([]), totalElements: 3 } };
    throw new Error(`unexpected ${url}`);
  });
}

function delayNextPick() {
  let finish!: () => void;
  get.mockImplementationOnce(() => new Promise(resolve => {
    finish = () => resolve({ data: drawn() });
  }));
  return () => act(async () => { finish(); });
}

const reduceMotion = (reduce: boolean) => {
  const original = window.matchMedia;
  window.matchMedia = ((query: string) => ({ ...original(query), matches: query.includes('reduced-motion') ? reduce : original(query).matches })) as typeof window.matchMedia;
  return () => { window.matchMedia = original; };
};

function Location() {
  return <output aria-label="URL">{useLocation().pathname}</output>;
}

const pickCalls = () => get.mock.calls.filter(([url]) => url === '/entertainment/pick').map(([, c]) => (c as { params: URLSearchParams }).params);
const poolCalls = () => get.mock.calls.filter(([url]) => url === '/entertainment/pick/pool').map(([, c]) => (c as { params: URLSearchParams }).params);

async function openDialog() {
  const user = userEvent.setup();
  renderWork(<><PickButton /><Location /><Toaster /></>, '/entertainment');
  await user.click(screen.getByRole('button', { name: 'Escolher o que consumir' }));
  const dialog = await screen.findByRole('dialog', { name: 'Escolher o que consumir' });
  await within(dialog).findByText('itens no sorteio');
  return { user, dialog };
}

/** Filmes, Animes, Fantasia and the duration limit at 60 min: the spec's example. */
async function specExample(user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement) {
  await user.click(within(dialog).getByRole('button', { name: 'Filmes, 1 item' }));
  await user.click(within(dialog).getByRole('button', { name: 'Animes, 1 item' }));
  await user.click(within(dialog).getByRole('button', { name: 'Fantasia, 3 itens' }));
  await user.click(within(dialog).getByRole('switch', { name: /Limitar a duração/ }));
  await within(dialog).findByText('item no sorteio');
}

describe('Escolher o que consumir', () => {
  let restore: () => void;
  beforeEach(() => {
    poolFails = false;
    nextPick = drawn();
    mockApi();
    restore = reduceMotion(true);
  });
  afterEach(() => restore());

  it('opens from the header action with the pool and its chip counts, and Esc returns the focus', async () => {
    const { user, dialog } = await openDialog();
    expect(within(dialog).getByText('itens no sorteio').closest('p')).toHaveTextContent('3 itens no sorteio');
    expect(within(dialog).getByRole('button', { name: 'Quero consumir, 2 itens' })).toHaveAttribute('aria-pressed', 'true');
    expect(within(dialog).getByRole('button', { name: 'Séries, 0 itens' })).toHaveAttribute('aria-pressed', 'false');
    expect(poolCalls()[0].getAll('status')).toEqual(['PLANNED', 'IN_PROGRESS']);

    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Escolher o que consumir' })).toHaveFocus();
  });

  it('sends the spec example and draws Frieren season 2 with the next episode as the reason', async () => {
    const { user, dialog } = await openDialog();
    await specExample(user, dialog);
    const params = poolCalls().at(-1)!;
    expect(params.getAll('type')).toEqual(['MOVIE', 'ANIME']);
    expect(params.getAll('genre')).toEqual(['Fantasia']);
    expect(params.get('maxMinutes')).toBe('60');
    expect(within(dialog).getByText('Séries e animes usam o próximo episódio. Jogos e livros ficam de fora.')).toBeInTheDocument();

    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    expect(await within(dialog).findByRole('heading', { name: 'Frieren — 2ª temporada' })).toBeInTheDocument();
    expect(within(dialog).getByText('Próximo: episódio 5, 24 min')).toBeInTheDocument();
    expect(within(dialog).getByText('Sorteado entre 1 item')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Aceitar' })).toHaveFocus();
    expect(pickCalls()[0].getAll('exclude')).toEqual([]);
  });

  it('keeps active filters until the delayed draw is revealed', async () => {
    const { user, dialog } = await openDialog();
    const anime = within(dialog).getByRole('button', { name: 'Animes, 1 item' });
    await user.click(anime);
    const finish = delayNextPick();
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));

    const clear = within(dialog).getByRole('button', { name: 'Limpar filtros' });
    expect(clear).toBeDisabled();
    await user.click(clear);
    await finish();
    expect(await within(dialog).findByRole('heading', { name: frieren.item.title })).toBeVisible();
    expect(anime).toHaveAttribute('aria-pressed', 'true');
  });

  it('removes the previous result actions while drawing again', async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    const again = await within(dialog).findByRole('button', { name: 'Sortear de novo' });
    const finish = delayNextPick();
    await user.click(again);
    expect(within(dialog).queryByRole('button', { name: 'Aceitar' })).toBeNull();
    expect(within(dialog).queryByRole('link', { name: 'Ver detalhe' })).toBeNull();
    await finish();
    expect(await within(dialog).findByRole('button', { name: 'Aceitar' })).toHaveFocus();
  });

  it('ignores a delayed draw after closing and reopening the dialog', async () => {
    const { user, dialog } = await openDialog();
    const finish = delayNextPick();
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Escolher o que consumir' }));
    await finish();
    await user.click(screen.getByRole('button', { name: 'Sortear' }));
    expect(pickCalls()[1].getAll('exclude')).toEqual([]);
  });

  it('sends the drawn entries as exclude and warns when the draw had to repeat', async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    await within(dialog).findByRole('heading', { name: 'Frieren — 2ª temporada' });

    nextPick = drawn({ repeated: true });
    await user.click(within(dialog).getByRole('button', { name: 'Sortear de novo' }));
    expect(await within(dialog).findByText('Já tinha saído nesta sessão')).toBeInTheDocument();
    expect(pickCalls()[1].getAll('exclude')).toEqual(['2']);
  });

  it('accepts the drawn entry: closes, opens its page and wishes a good time', async () => {
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    await user.click(await within(dialog).findByRole('button', { name: 'Aceitar' }));
    expect(screen.getByLabelText('URL')).toHaveTextContent('/entertainment/library/2');
    expect(await screen.findByText('Bom proveito com Frieren — 2ª temporada')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('spins the reel before revealing when motion is allowed', async () => {
    restore();
    restore = reduceMotion(false);
    nextPick = drawn({ reel: [longMovie, game], eligible: 3 });
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Animes, 1 item' }));
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    expect(await within(dialog).findByText('Sorteando entre 3 itens…')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Sorteando…' })).toBeDisabled();
    expect(within(dialog).getByRole('button', { name: 'Limpar filtros' })).toBeDisabled();
    expect(await within(dialog).findByRole('heading', { name: 'Frieren — 2ª temporada' }, { timeout: 4000 })).toBeInTheDocument();
  });

  it('keeps a draw closed during the reel out of the session history', async () => {
    restore();
    restore = reduceMotion(false);
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('button', { name: 'Sortear' }));
    await within(dialog).findByText('Sorteando entre 1 item…');
    await user.keyboard('{Escape}');
    await user.click(screen.getByRole('button', { name: 'Escolher o que consumir' }));
    await user.click(screen.getByRole('button', { name: 'Sortear' }));
    expect(pickCalls()[1].getAll('exclude')).toEqual([]);
  });

  it('suggests turning the duration limit off when nothing passes', async () => {
    get.mockImplementation(async (url: string, config?: { params?: URLSearchParams }) => {
      if (url === '/entertainment/pick/pool') {
        const pool = poolFor(config!.params!);
        return { data: config!.params!.has('maxMinutes') ? { ...pool, eligible: 0, preview: [] } : pool };
      }
      return { data: { ...pageOf([]), totalElements: 3 } };
    });
    const { user, dialog } = await openDialog();
    await user.click(within(dialog).getByRole('switch', { name: /Limitar a duração/ }));
    expect(await within(dialog).findByText('Nenhum item passa nestes filtros')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Sortear' })).toBeDisabled();
    await user.click(within(dialog).getByRole('button', { name: 'Desligar o limite de duração' }));
    expect(await within(dialog).findByText('itens no sorteio')).toBeInTheDocument();
  });

  it('shows an error with a retry when the pool does not load', async () => {
    poolFails = true;
    const user = userEvent.setup();
    renderWork(<PickButton />, '/entertainment');
    await user.click(screen.getByRole('button', { name: 'Escolher o que consumir' }));
    expect(await screen.findByText('Não foi possível carregar o sorteio')).toBeInTheDocument();
    poolFails = false;
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('itens no sorteio')).toBeInTheDocument();
  });

  it('leads an empty library to Buscar', async () => {
    get.mockImplementation(async (url: string) => {
      if (url === '/entertainment/pick/pool') return { data: { ...poolFor(new URLSearchParams()), eligible: 0, preview: [], genres: [] } };
      return { data: pageOf([]) };
    });
    const user = userEvent.setup();
    renderWork(<PickButton />, '/entertainment');
    await user.click(screen.getByRole('button', { name: 'Escolher o que consumir' }));
    expect(await screen.findByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
  });
});

describe('entertainment-pick helpers', () => {
  it('sends only what narrows, and the platforms only with games', () => {
    const filters = { ...defaultPickFilters(2027), platforms: ['PC'], minRating: 7.5, years: [2000, 2027] as [number, number] };
    expect(pickApiParams(filters, 2027).toString()).toBe('status=PLANNED&status=IN_PROGRESS&minRating=7.5&yearFrom=2000');
    expect(pickApiParams({ ...filters, types: ['GAME'] }, 2027).getAll('platform')).toEqual(['PC']);
    expect(activePickFilterCount(defaultPickFilters(2027), 2027)).toBe(0);
    expect(activePickFilterCount(filters, 2027)).toBe(3);
  });

  it('remembers up to 20 drawn entries, latest first', () => {
    const many = Array.from({ length: 20 }, (_, i) => i + 1);
    expect(remembered(many, 5)).toHaveLength(20);
    expect(remembered(many, 5)[0]).toBe(5);
    expect(remembered(many, 99)).toEqual([99, ...many.slice(0, 19)]);
  });

  it('explains the fit by type', () => {
    expect(pickFitLabel({ type: 'MOVIE', minutes: 140, episode: null })).toBe('2 h 20 min');
    expect(pickFitLabel({ type: 'ANIME', minutes: 24, episode: { season: 2, episode: 5 } })).toBe('Próximo: temporada 2, episódio 5, 24 min');
    expect(pickFitLabel({ type: 'GAME', minutes: null, episode: null })).toBe('Sem duração estimada');
  });
});
