import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AddToCollectionDialog } from '@/components/entertainment/collections/CollectionDialogs';
import { Toaster } from '@/components/ui/sonner';
import { NO_LIBRARY_FILTERS, libraryApiParams, libraryStateFromParams, libraryStateToParams } from '@/lib/entertainment';
import { collectionInput, collectionNameError, itemCount, moved } from '@/lib/entertainment-collections';
import { defaultPickFilters, morePickFilterCount, pickApiParams } from '@/lib/entertainment-pick';
import EntertainmentCollectionPage from '@/pages/EntertainmentCollectionPage';
import EntertainmentCollectionsPage from '@/pages/EntertainmentCollectionsPage';
import api from '@/services/api';
import type { LibraryEntry, LibraryItem, MediaCollection, MediaCollectionDetail } from '@/types/entertainment';
import { pageOf, renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn(), patch: vi.fn() } }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-07' }));

const get = vi.mocked(api.get);
const put = vi.mocked(api.put);
const post = vi.mocked(api.post);
const remove = vi.mocked(api.delete);

const item = (id: number, type: LibraryItem['type'], title: string) => ({
  id, type, title, releaseYear: 2026, images: {}, platforms: [], originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: null,
}) as unknown as LibraryItem;

const entry = (id: number, it: LibraryItem, status: LibraryEntry['status'] = 'PLANNED') => ({
  id, version: 1, item: it, status, favorite: false, pinnedAt: null, lastActivityAt: '2026-12-01T12:00:00Z', createdAt: '2026-12-01T12:00:00Z',
  cycle: null, progress: {}, nextEpisode: null, awaitingRelease: false, rating: null,
}) as unknown as LibraryEntry;

const frieren = entry(1, item(101, 'ANIME', 'Frieren'), 'IN_PROGRESS');
const perfectDays = entry(2, item(102, 'MOVIE', 'Perfect Days'));
const shogun = entry(3, item(103, 'SERIES', 'Shōgun'));

const collection = (id: number, name: string, rest: Partial<MediaCollection> = {}): MediaCollection => ({
  id, version: 4, name, description: null, itemCount: 0, types: [], covers: [], createdAt: '2026-12-01T12:00:00Z', updatedAt: '2026-12-01T12:00:00Z',
  ...rest,
});

const japan = collection(9, 'Japão', {
  description: 'Animes, filmes e séries que se passam no Japão.', itemCount: 3, types: ['ANIME', 'MOVIE', 'SERIES'],
  covers: [frieren.item, perfectDays.item, shogun.item],
});
const detail: MediaCollectionDetail = { collection: japan, items: [frieren, perfectDays, shogun] };

const conflict = () => new AxiosError('conflict', '409', undefined, undefined, {
  status: 409, statusText: 'Conflict', headers: {}, config: { headers: new AxiosHeaders() },
  data: { code: 'VERSION_CONFLICT', message: 'A coleção mudou. Recarregue antes de salvar.' },
});

function routes(url: string) {
  if (url === '/entertainment/collections') return Promise.resolve({ data: pageOf([japan, collection(10, 'Família')]) });
  if (url === '/entertainment/collections/9') return Promise.resolve({ data: detail });
  return Promise.reject(new Error(`unexpected ${url}`));
}

const renderDetail = () => renderWork(<>
  <Routes><Route path="/entertainment/collections/:collectionId" element={<EntertainmentCollectionPage />} /></Routes><Toaster />
</>, '/entertainment/collections/9');

beforeEach(() => {
  vi.clearAllMocks();
  get.mockImplementation(url => routes(url));
});

describe('Coleções helpers', () => {
  it('moves one entry and keeps the others in order', () => {
    expect(moved([1, 2, 3], 2, 0)).toEqual([3, 1, 2]);
    expect(moved([1, 2, 3], 0, 1)).toEqual([2, 1, 3]);
    expect(moved([1, 2, 3], 0, -1)).toEqual([1, 2, 3]);
    expect(itemCount(1)).toBe('1 item');
    expect(itemCount(7)).toBe('7 itens');
    expect(collectionInput('  Japão ', '   ')).toEqual({ name: 'Japão', description: null });
    expect(collectionNameError('  ')).toBe('Informe o nome da coleção.');
    expect(collectionNameError('x'.repeat(81))).toBe('Use até 80 caracteres no nome.');
  });

  it('sends the collection to Minha lista and to the draw, with the other filters', () => {
    const state = libraryStateFromParams(new URLSearchParams('collection=9&type=ANIME'));
    expect(state.filters.collection).toBe(9);
    expect(libraryStateToParams(state).toString()).toBe('type=ANIME&collection=9');
    expect(libraryApiParams(state, '2026-12-07').get('collection')).toBe('9');
    expect(libraryStateFromParams(new URLSearchParams('collection=abc')).filters.collection).toBeNull();
    expect(NO_LIBRARY_FILTERS.collection).toBeNull();

    const filters = { ...defaultPickFilters(2027), types: ['MOVIE' as const], collection: 9 };
    expect(pickApiParams(filters, 2027).toString()).toBe('type=MOVIE&status=PLANNED&status=IN_PROGRESS&collection=9');
    expect(morePickFilterCount(filters, 2027)).toBe(1);
    expect(pickApiParams(defaultPickFilters(2027), 2027).has('collection')).toBe(false);
  });
});

describe('Coleções page', () => {
  it('shows each collection with its count, its types and a link to it', async () => {
    renderWork(<EntertainmentCollectionsPage />, '/entertainment/collections');
    const card = (await screen.findByRole('link', { name: 'Japão' })).closest('article');
    expect(card).not.toBeNull();
    expect(screen.getByRole('link', { name: 'Japão' })).toHaveAttribute('href', '/entertainment/collections/9');
    const scoped = within(card as HTMLElement);
    expect(scoped.getByText('3 itens')).toBeInTheDocument();
    // The chips keep the order the API sends: the first time each type shows up in the collection.
    expect(within(scoped.getByRole('list', { name: 'Tipos na coleção' })).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['Animes', 'Filmes', 'Séries']);
    expect(screen.getByText('0 itens')).toBeInTheDocument();
  });

  it('offers Nova coleção when there is none and retries after an error', async () => {
    get.mockResolvedValueOnce({ data: pageOf([]) });
    renderWork(<EntertainmentCollectionsPage />, '/entertainment/collections');
    expect(await screen.findByText('Nenhuma coleção ainda')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Nova coleção' })).toHaveLength(2);
  });

  it('shows the error with Tentar de novo', async () => {
    get.mockRejectedValueOnce(new Error('down'));
    renderWork(<EntertainmentCollectionsPage />, '/entertainment/collections');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar suas coleções');
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('link', { name: 'Japão' })).toBeInTheDocument();
  });

  it('creates a collection with an Idempotency-Key and asks for a name', async () => {
    post.mockResolvedValue({ data: collection(11, 'Clássicos') });
    renderWork(<><EntertainmentCollectionsPage /><Toaster /></>, '/entertainment/collections');
    await userEvent.click(await screen.findByRole('button', { name: 'Nova coleção' }));
    await userEvent.click(screen.getByRole('button', { name: 'Criar coleção' }));
    expect(await screen.findByText('Informe o nome da coleção.')).toBeInTheDocument();
    await userEvent.type(screen.getByLabelText('Nome'), '  Clássicos ');
    await userEvent.click(screen.getByRole('button', { name: 'Criar coleção' }));
    await waitFor(() => expect(post).toHaveBeenCalledWith('/entertainment/collections', { name: 'Clássicos', description: null },
      { headers: { 'Idempotency-Key': expect.any(String) } }));
  });
});

describe('A collection', () => {
  it('lists the items in order and moves one up with the collection version', async () => {
    const reordered = { ...detail, collection: { ...japan, version: 5 }, items: [perfectDays, frieren, shogun] };
    put.mockImplementation(async () => {
      get.mockImplementation(url => (url === '/entertainment/collections/9' ? Promise.resolve({ data: reordered }) : routes(url)));
      return { data: reordered };
    });
    renderDetail();
    const list = await screen.findByRole('list', { name: 'Itens da coleção, na ordem' });
    expect(within(list).getAllByRole('link').map(link => link.textContent)).toEqual(['Frieren', 'Perfect Days', 'Shōgun']);
    expect(screen.getByText('Anime, Assistindo')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Subir: Frieren' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Descer: Shōgun' })).toBeDisabled();

    await userEvent.click(screen.getByRole('button', { name: 'Subir: Perfect Days' }));
    expect(put).toHaveBeenCalledWith('/entertainment/collections/9/order', { entryIds: [2, 1, 3] }, { headers: { 'If-Match': '"4"' } });
    await waitFor(() => expect(within(list).getAllByRole('link').map(link => link.textContent)).toEqual(['Perfect Days', 'Frieren', 'Shōgun']));
    expect(screen.getByText('Perfect Days na posição 1 de 3.')).toHaveAttribute('role', 'status');
  });

  it('reloads the collection when the order is stale', async () => {
    put.mockRejectedValue(conflict());
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: 'Descer: Frieren' }));
    expect(await screen.findByText('Esta coleção mudou em outra sessão.')).toBeInTheDocument();
    await waitFor(() => expect(get.mock.calls.filter(([url]) => url === '/entertainment/collections/9').length).toBeGreaterThan(1));
  });

  it('puts the order back and reloads when the list it sent is stale', async () => {
    put.mockRejectedValue(new AxiosError('invalid', '400', undefined, undefined, {
      status: 400, statusText: 'Bad Request', headers: {}, config: { headers: new AxiosHeaders() },
      data: { code: 'INVALID_REQUEST', field: 'entryIds', message: 'Envie a nova ordem com todos os itens da coleção, cada um uma vez.' },
    }));
    renderDetail();
    const list = await screen.findByRole('list', { name: 'Itens da coleção, na ordem' });
    await userEvent.click(screen.getByRole('button', { name: 'Descer: Frieren' }));
    await waitFor(() => expect(get.mock.calls.filter(([url]) => url === '/entertainment/collections/9').length).toBeGreaterThan(1));
    expect(within(list).getAllByRole('link').map(link => link.textContent)).toEqual(['Frieren', 'Perfect Days', 'Shōgun']);
  });

  it('takes an item out without touching the entry', async () => {
    remove.mockResolvedValue({ data: { ...detail, items: [perfectDays, shogun] } });
    renderDetail();
    await userEvent.click(await screen.findByRole('button', { name: 'Remover da coleção: Frieren' }));
    expect(remove).toHaveBeenCalledWith('/entertainment/collections/9/items/1');
    expect(remove).not.toHaveBeenCalledWith(expect.stringContaining('/entertainment/library'), expect.anything());
    expect(await screen.findByText('Frieren saiu da coleção')).toBeInTheDocument();
  });

  it('says when the collection does not exist', async () => {
    get.mockRejectedValue(new AxiosError('missing', '404', undefined, undefined, {
      status: 404, statusText: 'Not Found', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'NOT_FOUND' },
    }));
    renderDetail();
    expect(await screen.findByText('Coleção não encontrada')).toBeInTheDocument();
  });
});

describe('Adicionar à coleção', () => {
  it('adds the entry to the chosen collection', async () => {
    post.mockResolvedValue({ data: { ...japan, itemCount: 4 } });
    const onClose = vi.fn();
    renderWork(<><AddToCollectionDialog entry={frieren} onClose={onClose} /><Toaster /></>, '/entertainment/library');
    await userEvent.click(await screen.findByRole('combobox', { name: 'Coleção' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Família' }));
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));
    expect(post).toHaveBeenCalledWith('/entertainment/collections/10/items', { entryId: 1 });
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(await screen.findByText('Adicionado à coleção Família')).toBeInTheDocument();
  });

  it('points to Coleções when there is none yet', async () => {
    get.mockResolvedValue({ data: pageOf([]) });
    renderWork(<AddToCollectionDialog entry={frieren} onClose={vi.fn()} />, '/entertainment/library');
    expect(await screen.findByRole('link', { name: 'Criar uma coleção' })).toHaveAttribute('href', '/entertainment/collections');
    expect(screen.getByRole('button', { name: 'Adicionar' })).toBeDisabled();
  });
});
