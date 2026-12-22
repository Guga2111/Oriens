import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, clearUndoHistory, toast } from '@/components/ui/sonner';
import {
  NO_LIBRARY_FILTERS, libraryApiParams, libraryStateFromParams, libraryStateToParams,
} from '@/lib/entertainment';
import EntertainmentLibraryPage from '@/pages/EntertainmentLibraryPage';
import api from '@/services/api';
import type { LibraryEntry } from '@/types/entertainment';
import { pageOf, renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-08' }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const patch = vi.mocked(api.patch);
const post = vi.mocked(api.post);
const del = vi.mocked(api.delete);

function entry(overrides: Partial<LibraryEntry> & { id: number; title: string; type?: LibraryEntry['item']['type'] }): LibraryEntry {
  const { id, title, type = 'MOVIE', ...rest } = overrides;
  return {
    id, version: 1, status: 'IN_PROGRESS', favorite: false, pinnedAt: null, awaitingRelease: false,
    createdAt: '2026-12-01T12:00:00Z', lastActivityAt: '2026-12-07T12:00:00Z',
    item: { id: id + 100, type, title, releaseYear: 2024, images: {}, platforms: [] },
    cycle: { id: id + 200, number: 1, status: 'IN_PROGRESS', version: 0, rating: null },
    progress: {}, nextEpisode: null,
    ...rest,
  };
}

const page = (content: LibraryEntry[], total = content.length) => ({ content, number: 0, size: 60, totalElements: total, totalPages: 1, last: true });
const conflict = () => new AxiosError('conflict', '409', undefined, undefined, {
  status: 409, statusText: 'Conflict', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'VERSION_CONFLICT' },
});

let library: LibraryEntry[];
const listCalls = () => get.mock.calls.filter(([url]) => url === '/entertainment/library');
const lastListParams = () => {
  const calls = listCalls().filter(([, config]) => (config?.params as URLSearchParams).get('size') === '60');
  return calls[calls.length - 1]?.[1]?.params as URLSearchParams;
};

function Location() {
  const { search } = useLocation();
  return <output aria-label="URL">{search}</output>;
}

const table = async () => within(await screen.findByRole('table'));

function renderLibrary(route = '/entertainment/library') {
  return renderWork(<><EntertainmentLibraryPage /><Location /><Toaster /></>, route);
}

beforeEach(() => {
  vi.clearAllMocks();
  library = [entry({ id: 1, title: 'Duna: Parte Dois' }), entry({ id: 2, title: 'Severance', type: 'SERIES', progress: { watchedEpisodes: 3, totalEpisodes: 9 }, nextEpisode: { season: 1, episode: 4 } })];
  get.mockImplementation(async url => {
    if (url === '/entertainment/library') return { data: page(library) };
    if (url === '/entertainment/collections') return { data: pageOf([]) };
    throw new Error(`unexpected GET ${url}`);
  });
});

afterEach(() => { act(() => { toast.dismiss(); }); });

describe('Minha lista na URL', () => {
  it('lê, escreve e ignora valores desconhecidos sem quebrar o link', () => {
    const state = libraryStateFromParams(new URLSearchParams('type=GAME&type=BOOK&type=TOY&status=COMPLETED&favorite=1&rating=7-10&activity=30&started=year&q=zelda&sort=TITLE&direction=ASC&view=grid'));
    expect(state).toEqual({
      filters: { ...NO_LIBRARY_FILTERS, types: ['GAME', 'BOOK'], statuses: ['COMPLETED'], favorite: true, rating: [7, 10], activity: '30', started: 'year' },
      query: 'zelda', sortBy: 'TITLE', direction: 'ASC', view: 'grid',
    });
    expect(libraryStateToParams(state).toString())
      .toBe('type=GAME&type=BOOK&status=COMPLETED&favorite=1&rating=7-10&activity=30&started=year&q=zelda&sort=TITLE&direction=ASC&view=grid');
    expect(libraryStateFromParams(new URLSearchParams('rating=9-2&sort=DROP&view=wall&activity=5'))).toEqual(libraryStateFromParams(new URLSearchParams()));
  });

  it('resolve os períodos pelo dia do produto', () => {
    const state = libraryStateFromParams(new URLSearchParams('activity=7&started=month&finished=year&rating=1-6'));
    expect(Object.fromEntries(libraryApiParams(state, '2026-12-08'))).toEqual({
      ratingMin: '1', ratingMax: '6', startedFrom: '2026-12-01', startedTo: '2026-12-31',
      finishedFrom: '2026-01-01', finishedTo: '2026-12-31', activeSince: '2026-12-02', sort: 'ACTIVITY', direction: 'DESC',
    });
  });
});

describe('Minha lista', () => {
  it('abre com os filtros e a ordem do link e mantém a mudança de ordem na URL', async () => {
    const user = userEvent.setup();
    renderLibrary('/entertainment/library?type=SERIES&sort=TITLE&direction=ASC');
    expect((await table()).getByRole('link', { name: 'Severance' })).toBeInTheDocument();
    expect(lastListParams().getAll('type')).toEqual(['SERIES']);
    expect(lastListParams().get('sort')).toBe('TITLE');
    expect(lastListParams().get('direction')).toBe('ASC');
    expect(screen.getByText(/Mostrando 2 de 2 itens, fixados primeiro/)).toBeInTheDocument();

    await user.click(screen.getByRole('button', { name: /Última atividade/ }));
    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent(/^\?type=SERIES$/));
    await waitFor(() => expect(lastListParams().get('sort')).toBe('ACTIVITY'));
  });

  it('filtra pelo painel aberto em Tipo e guarda o filtro na URL', async () => {
    const user = userEvent.setup();
    renderLibrary();
    await table();
    await user.click(screen.getByRole('button', { name: 'Filtros' }));
    const panel = await screen.findByRole('dialog', { name: 'Filtros' });
    expect(within(panel).getByRole('heading', { name: 'Tipo' })).toBeInTheDocument();
    await user.click(within(panel).getByRole('checkbox', { name: 'Jogos' }));
    await user.click(within(panel).getByRole('button', { name: 'Marcados' }));
    await user.click(within(panel).getByRole('checkbox', { name: 'Favoritos' }));

    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent('?type=GAME&favorite=1'));
    await waitFor(() => expect(lastListParams().get('favorite')).toBe('true'));
    expect(lastListParams().getAll('type')).toEqual(['GAME']);
    await user.keyboard('{Escape}');
    await user.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Filtros' })).not.toBeInTheDocument());
    expect(screen.getByRole('button', { name: 'Filtros (2 ativos)' })).toBeInTheDocument();
  });

  it('favorita direto na linha sem recarregar a lista', async () => {
    const user = userEvent.setup();
    patch.mockResolvedValue({ data: { ...library[0], favorite: true, version: 2 } });
    renderLibrary();
    await (await table()).findByRole('link', { name: 'Duna: Parte Dois' });
    const before = listCalls().length;

    await user.click((await table()).getByRole('button', { name: 'Favoritar Duna: Parte Dois' }));

    expect(await (await table()).findByRole('button', { name: 'Desfavoritar Duna: Parte Dois' })).toHaveAttribute('aria-pressed', 'true');
    expect(patch).toHaveBeenCalledWith('/entertainment/library/1', { favorite: true }, { headers: { 'If-Match': '"1"' } });
    expect(listCalls()).toHaveLength(before);
  });

  it('marca o próximo episódio, atualiza o progresso e desfaz pelo aviso', async () => {
    const user = userEvent.setup();
    const after = { ...library[1], version: 2, progress: { watchedEpisodes: 4, totalEpisodes: 9 }, nextEpisode: { season: 1, episode: 5 } };
    post.mockResolvedValue({ data: after });
    del.mockResolvedValue({ data: { ...library[1], version: 3 } });
    renderLibrary();
    await (await table()).findByText('3/9');

    await user.click(within((await table()).getByRole('row', { name: /Severance/ })).getByRole('button', { name: 'Estado: Assistindo. Alterar estado' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Marcar ep. 4' }));

    expect(await (await table()).findByText('4/9')).toBeInTheDocument();
    expect(post).toHaveBeenCalledWith('/entertainment/library/2/episodes', { episodes: [{ season: 1, episode: 4 }] });
    const notice = await screen.findByText('Episódio 4 de Severance marcado');
    await user.click(within(notice.closest('[role="status"]') as HTMLElement).getByRole('button', { name: /Desfazer/ }));
    expect(del).toHaveBeenCalledWith('/entertainment/library/2/episodes/1/4');
    expect(await (await table()).findByText('3/9')).toBeInTheDocument();
  });

  it('mostra o conflito 409 com a versão atual e aplica de novo pelo Tentar de novo', async () => {
    const user = userEvent.setup();
    const current = { ...library[0], version: 5, pinnedAt: '2026-12-08T10:00:00Z' };
    get.mockImplementation(async url => {
      if (url === '/entertainment/library') return { data: page(library) };
      if (url === '/entertainment/library/1') return { data: { entry: current } };
      throw new Error(`unexpected GET ${url}`);
    });
    patch.mockRejectedValueOnce(conflict()).mockResolvedValueOnce({ data: { ...current, favorite: true, version: 6 } });
    renderLibrary();
    await (await table()).findByRole('link', { name: 'Duna: Parte Dois' });

    await user.click((await table()).getByRole('button', { name: 'Favoritar Duna: Parte Dois' }));

    expect(await screen.findByText('Este item mudou em outra sessão.')).toBeInTheDocument();
    expect(await (await table()).findByRole('button', { name: 'Desafixar Duna: Parte Dois' })).toHaveAttribute('aria-pressed', 'true');
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));

    expect(await (await table()).findByRole('button', { name: 'Desfavoritar Duna: Parte Dois' })).toBeInTheDocument();
    expect(patch).toHaveBeenLastCalledWith('/entertainment/library/1', { favorite: true }, { headers: { 'If-Match': '"5"' } });
  });

  it('registra a sessão de um jogo com a chave de idempotência', async () => {
    const user = userEvent.setup();
    library = [entry({ id: 3, title: 'Hades II', type: 'GAME', item: { id: 103, type: 'GAME', title: 'Hades II', images: {}, platforms: ['PC', 'Switch'] }, progress: { minutesPlayed: 60 } })];
    post.mockResolvedValue({ data: { ...library[0], version: 2, progress: { minutesPlayed: 150 } } });
    renderLibrary();
    await user.click(await (await table()).findByRole('button', { name: 'Estado: Jogando. Alterar estado' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Registrar sessão' }));
    const dialog = await screen.findByRole('dialog', { name: 'Registrar sessão de Hades II' });
    const minutes = within(dialog).getByLabelText('Minutos jogados');
    await user.clear(minutes);
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));
    expect(await within(dialog).findByText('Informe de 1 a 10080 minutos.')).toBeInTheDocument();
    expect(post).not.toHaveBeenCalled();

    await user.type(minutes, '90');
    await user.click(within(dialog).getByRole('button', { name: 'Salvar' }));

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(post).toHaveBeenCalledWith('/entertainment/library/3/game-sessions', { minutes: 90, platform: 'PC' },
      { headers: { 'Idempotency-Key': expect.any(String) } });
    expect(await (await table()).findByText('2 h 30 min')).toBeInTheDocument();
  });

  it('conclui um jogo pelo menu de estado perguntando como foi zerado', async () => {
    const user = userEvent.setup();
    library = [entry({ id: 3, title: 'Hades II', type: 'GAME', item: { id: 103, type: 'GAME', title: 'Hades II', images: {}, platforms: [] }, progress: { minutesPlayed: 60 } })];
    patch.mockResolvedValue({ data: { ...library[0], status: 'COMPLETED', version: 2 } });
    renderLibrary();
    await user.click(await (await table()).findByRole('button', { name: 'Estado: Jogando. Alterar estado' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Zerado' }));
    const dialog = await screen.findByRole('dialog', { name: 'Concluir Hades II' });
    await user.click(within(dialog).getByRole('radio', { name: '100%' }));
    await user.click(within(dialog).getByRole('button', { name: 'Concluir' }));

    expect(await (await table()).findByRole('button', { name: 'Estado: Zerado. Alterar estado' })).toBeInTheDocument();
    expect(patch).toHaveBeenCalledWith('/entertainment/library/3', { status: 'COMPLETED', completionType: 'FULL' }, { headers: { 'If-Match': '"1"' } });
    expect(await screen.findByText('Hades II: Zerado')).toBeInTheDocument();
  });

  it('desfaz a saída de Zerado devolvendo o tipo de conclusão', async () => {
    const user = userEvent.setup();
    const finished = entry({ id: 4, title: 'Celeste', type: 'GAME', status: 'COMPLETED', item: { id: 104, type: 'GAME', title: 'Celeste', images: {}, platforms: [] },
      cycle: { id: 204, number: 1, status: 'COMPLETED', version: 0, rating: 9, completionType: 'FULL' }, progress: { minutesPlayed: 640 } });
    library = [finished];
    patch.mockResolvedValueOnce({ data: { ...finished, status: 'IN_PROGRESS', version: 2 } })
      .mockResolvedValueOnce({ data: { ...finished, version: 3 } });
    renderLibrary();
    await user.click(await (await table()).findByRole('button', { name: 'Estado: Zerado. Alterar estado' }));
    await user.click(await screen.findByRole('menuitemradio', { name: 'Jogando' }));
    const notice = await screen.findByText('Celeste: Jogando');
    await user.click(within(notice.closest('[role="status"]') as HTMLElement).getByRole('button', { name: /Desfazer/ }));

    await waitFor(() => expect(patch).toHaveBeenLastCalledWith('/entertainment/library/4', { status: 'COMPLETED', completionType: 'FULL' },
      { headers: { 'If-Match': '"2"' } }));
  });

  it('esquece o ⌘Z pendente quando a sessão muda', async () => {
    const user = userEvent.setup();
    patch.mockResolvedValue({ data: { ...library[0], pinnedAt: '2026-12-08T12:00:00Z', version: 2 } });
    renderLibrary();
    await user.click(await (await table()).findByRole('button', { name: 'Fixar no topo Duna: Parte Dois' }));
    await screen.findByText('Duna: Parte Dois fixado no topo');
    act(() => { clearUndoHistory(); });
    await user.keyboard('{Control>}z{/Control}');
    expect(patch).toHaveBeenCalledTimes(1);
  });

  it('mostra o vazio com Buscar títulos e o vazio de filtros com Limpar filtros', async () => {
    const user = userEvent.setup();
    library = [];
    const { unmount } = renderLibrary();
    expect(await screen.findByText('Nada na sua lista ainda')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
    unmount();

    renderLibrary('/entertainment/library?status=DROPPED&view=grid');
    expect(await screen.findByText('Nenhum item com estes filtros')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent('?view=grid'));
  });

  it('mostra o erro com Tentar de novo e carrega depois', async () => {
    const user = userEvent.setup();
    const served = get.getMockImplementation();
    let offline = true;
    get.mockImplementation(async (url, config) => {
      if (url === '/entertainment/library' && offline) { offline = false; throw new Error('offline'); }
      return served?.(url, config);
    });
    renderLibrary();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar sua lista');
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await (await table()).findByRole('link', { name: 'Duna: Parte Dois' })).toBeInTheDocument();
  });

  it('mostra capas com marcas pressionadas e o substituto sem capa', async () => {
    library = [entry({ id: 1, title: 'Um título muito longo que precisa quebrar em duas linhas sem estourar o cartão', favorite: true })];
    renderLibrary('/entertainment/library?view=grid');
    const title = await screen.findByRole('link', { name: /Um título muito longo/ });
    const card = title.closest('article') as HTMLElement;
    expect(within(card).getByRole('button', { name: /^Desfavoritar/ })).toHaveAttribute('aria-pressed', 'true');
    expect(within(card).getByRole('button', { name: /^Fixar no topo/ })).toHaveAttribute('aria-pressed', 'false');
    expect(within(card).getByRole('img', { name: /sem capa$/ })).toBeInTheDocument();
  });
});
