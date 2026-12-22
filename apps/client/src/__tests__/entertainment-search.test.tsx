import { QueryClientProvider } from '@tanstack/react-query';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { MemoryRouter, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, toast } from '@/components/ui/sonner';
import { TooltipProvider } from '@/components/ui/tooltip';
import EntertainmentSearchPage from '@/pages/EntertainmentSearchPage';
import api from '@/services/api';
import type { DiscoverCapabilities, DiscoverSource, LibraryEntry, SearchGroup, SearchItem } from '@/types/entertainment';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

function result(type: SearchItem['type'], externalId: string, title: string, rest: Partial<SearchItem> = {}): SearchItem {
  return {
    ref: { provider: 'tmdb', externalId }, type, title, originalTitle: null, releaseYear: 2023, images: {}, authors: [],
    sourceUrl: null, externalRating: null, entry: null, ...rest,
  };
}

function entry(id: number, title: string, type: LibraryEntry['item']['type'], status: LibraryEntry['status'] = 'PLANNED') {
  return {
    id, version: 0, status, favorite: false, pinnedAt: null, awaitingRelease: false,
    createdAt: '2026-12-08T12:00:00Z', lastActivityAt: '2026-12-08T12:00:00Z',
    item: { id: id + 100, type, title, releaseYear: 2023, images: {}, platforms: [] },
    cycle: null, progress: {}, nextEpisode: null,
  } as unknown as LibraryEntry;
}

const ok = (type: SearchItem['type'], items: SearchItem[]): SearchGroup => ({ type, status: 'OK', message: null, items });
const error = (status: number, code: string) => new AxiosError(code, String(status), undefined, undefined, {
  status, statusText: code, headers: {}, config: { headers: new AxiosHeaders() }, data: { code, message: code },
});

let groups: SearchGroup[];
const searches = () => get.mock.calls.filter(([url]) => url === '/entertainment/search');
const searchParams = (call: number) => searches()[call][1]?.params as URLSearchParams;

function Location() {
  const { search } = useLocation();
  return <output aria-label="URL">{search}</output>;
}

function renderSearch(route = '/entertainment/search') {
  return renderWork(<><EntertainmentSearchPage /><Location /><Toaster /></>, route);
}

beforeEach(() => {
  vi.clearAllMocks();
  groups = [
    ok('MOVIE', [result('MOVIE', 'movie:1', 'Frieren: o filme', { externalRating: 8.66 })]),
    ok('SERIES', []),
    ok('ANIME', [result('ANIME', 'anime:1', 'Frieren — 2ª temporada', { entry: entry(5, 'Frieren — 2ª temporada', 'ANIME', 'IN_PROGRESS') })]),
    { type: 'GAME', status: 'FAILED', message: 'Jogos indisponíveis no momento.', items: [] },
    ok('BOOK', [result('BOOK', 'vol1', 'Frieren e a jornada', {
      ref: { provider: 'google-books', externalId: 'vol1' }, authors: ['Kanehito Yamada', 'Tsukasa Abe'],
      sourceUrl: 'https://books.google.com/books?id=vol1',
    })]),
  ];
  get.mockImplementation(async url => {
    if (url === '/entertainment/search') return { data: { groups } };
    throw new Error(`unexpected GET ${url}`);
  });
});

afterEach(() => {
  act(() => { toast.dismiss(); });
  vi.useRealTimers();
});

describe('Buscar: debounce e mínimo de caracteres', () => {
  it('não chama a API abaixo de 2 caracteres e faz uma só chamada por pausa de 400 ms', () => {
    vi.useFakeTimers();
    renderSearch();
    const field = screen.getByRole('searchbox', { name: 'Buscar filmes, séries, animes, jogos e livros' });
    expect(screen.getByText(/Digite pelo menos 2 caracteres/)).toBeInTheDocument();

    fireEvent.change(field, { target: { value: 'f' } });
    act(() => { vi.advanceTimersByTime(1000); });
    fireEvent.change(field, { target: { value: '   f  ' } });
    act(() => { vi.advanceTimersByTime(1000); });
    expect(searches()).toHaveLength(0);

    for (const value of ['fr', 'fri', 'frie', 'frier']) {
      fireEvent.change(field, { target: { value } });
      act(() => { vi.advanceTimersByTime(399); });
    }
    expect(searches()).toHaveLength(0);
    act(() => { vi.advanceTimersByTime(1); });
    expect(searches()).toHaveLength(1);
    expect(searchParams(0).get('q')).toBe('frier');
    expect(searchParams(0).getAll('types')).toEqual([]);

    fireEvent.change(field, { target: { value: 'frieren  em   ' } });
    act(() => { vi.advanceTimersByTime(400); });
    expect(searches()).toHaveLength(2);
    expect(searchParams(1).get('q')).toBe('frieren em');
  });

  it('abre com o termo e os tipos da URL e busca só os tipos escolhidos no filtro', async () => {
    renderSearch('/entertainment/search?q=frieren&type=GAME&type=TOY');
    await waitFor(() => expect(searches()).toHaveLength(1));
    expect(searchParams(0).get('q')).toBe('frieren');
    expect(searchParams(0).getAll('types')).toEqual(['GAME']);
    expect(screen.getByRole('searchbox')).toHaveValue('frieren');
  });
});

describe('Buscar: resultados', () => {
  it('agrupa por tipo e mostra o aviso da fonte que caiu, com nova tentativa', async () => {
    const user = userEvent.setup();
    renderSearch('/entertainment/search?q=frieren');

    const movies = await screen.findByRole('region', { name: 'Filmes' });
    expect(within(movies).getByText('Frieren: o filme')).toBeInTheDocument();
    expect(within(movies).getByText('2023, nota 8,7')).toBeInTheDocument();
    expect(within(movies).getByText('1 resultado')).toBeInTheDocument();
    expect(screen.queryByRole('region', { name: 'Séries' })).not.toBeInTheDocument();
    expect(screen.getByRole('region', { name: 'Animes' })).toBeInTheDocument();

    const games = screen.getByRole('region', { name: 'Jogos' });
    expect(within(games).getByRole('alert')).toHaveTextContent('Jogos indisponíveis no momento.');
    expect(within(games).getByRole('alert')).toHaveTextContent('O IGDB não respondeu a tempo.');
    expect(screen.getByRole('status', { name: '' })).toHaveTextContent('3 resultados para “frieren”');

    groups = groups.map(group => (group.type === 'GAME' ? ok('GAME', [result('GAME', '119133', 'Frieren: o jogo')]) : group));
    await user.click(within(games).getByRole('button', { name: 'Tentar de novo' }));
    expect(await within(screen.getByRole('region', { name: 'Jogos' })).findByText('Frieren: o jogo')).toBeInTheDocument();
    expect(searches()).toHaveLength(2);
  });

  it('mostra o item já adicionado como Na biblioteca, com link para o detalhe e sem Adicionar', async () => {
    renderSearch('/entertainment/search?q=frieren');
    const anime = within(await screen.findByRole('region', { name: 'Animes' }));
    expect(anime.getByText(/Na biblioteca/).parentElement).toHaveTextContent('Na biblioteca: Assistindo');
    expect(anime.getByRole('link', { name: 'Frieren — 2ª temporada' })).toHaveAttribute('href', '/entertainment/library/5');
    expect(anime.queryByRole('button', { name: /Adicionar/ })).not.toBeInTheDocument();
  });

  it('livros levam o selo powered by Google, a autoria e o link para a página do Google Books', async () => {
    renderSearch('/entertainment/search?q=frieren');
    const books = within(await screen.findByRole('region', { name: 'Livros' }));
    expect(books.getByText('powered by Google')).toBeInTheDocument();
    expect(books.getByText('2023, Kanehito Yamada, Tsukasa Abe')).toBeInTheDocument();
    const link = books.getByRole('link', { name: /Ver no Google Books/ });
    expect(link).toHaveAttribute('href', 'https://books.google.com/books?id=vol1');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
  });

  it('adiciona como Quero assistir com Idempotency-Key e passa a mostrar o estado', async () => {
    const user = userEvent.setup();
    post.mockImplementation(async (url, body) => {
      if (url === '/entertainment/items/resolve') {
        expect(body).toEqual({ type: 'MOVIE', provider: 'tmdb', externalId: 'movie:1' });
        return { data: { id: 77 } };
      }
      if (url === '/entertainment/library') return { data: entry(9, 'Frieren: o filme', 'MOVIE') };
      throw new Error(`unexpected POST ${url}`);
    });
    renderSearch('/entertainment/search?q=frieren');

    const movies = within(await screen.findByRole('region', { name: 'Filmes' }));
    await user.click(movies.getByRole('button', { name: 'Adicionar Frieren: o filme à lista' }));

    expect((await movies.findByText(/Na biblioteca/)).parentElement).toHaveTextContent('Na biblioteca: Quero assistir');
    expect(movies.getByRole('link', { name: 'Frieren: o filme' })).toHaveAttribute('href', '/entertainment/library/9');
    const add = post.mock.calls.find(([url]) => url === '/entertainment/library');
    expect(add?.[1]).toEqual({ mediaItemId: 77 });
    expect((add?.[2]?.headers as Record<string, string>)['Idempotency-Key']).toMatch(/[0-9a-f-]{36}/);
    expect(await screen.findByText('Frieren: o filme adicionado à sua lista')).toBeInTheDocument();
  });

  it('não duplica um item que já estava na lista e recarrega a busca para mostrar o estado', async () => {
    const user = userEvent.setup();
    post.mockImplementation(async url => {
      if (url === '/entertainment/items/resolve') return { data: { id: 77 } };
      throw error(422, 'ALREADY_IN_LIBRARY');
    });
    renderSearch('/entertainment/search?q=frieren');
    const movies = within(await screen.findByRole('region', { name: 'Filmes' }));
    groups = groups.map(group => (group.type === 'MOVIE'
      ? ok('MOVIE', [result('MOVIE', 'movie:1', 'Frieren: o filme', { entry: entry(9, 'Frieren: o filme', 'MOVIE') })]) : group));

    await user.click(movies.getByRole('button', { name: 'Adicionar Frieren: o filme à lista' }));

    expect(await screen.findByText('Frieren: o filme já está na sua lista')).toBeInTheDocument();
    expect((await movies.findByText(/Na biblioteca/)).parentElement).toHaveTextContent('Na biblioteca: Quero assistir');
    expect(searches()).toHaveLength(2);
  });
});

describe('Buscar: estado da biblioteca', () => {
  it('reabrir a busca recarrega o estado dos resultados, como depois de remover o item na página dele', async () => {
    const { client, unmount } = renderSearch('/entertainment/search?q=frieren');
    expect(await screen.findByRole('link', { name: 'Frieren — 2ª temporada' })).toBeInTheDocument();
    unmount();
    groups = groups.map(group => (group.type === 'ANIME' ? ok('ANIME', [result('ANIME', 'anime:1', 'Frieren — 2ª temporada')]) : group));

    render(<QueryClientProvider client={client}><TooltipProvider><MemoryRouter initialEntries={['/entertainment/search?q=frieren']}><EntertainmentSearchPage /></MemoryRouter></TooltipProvider></QueryClientProvider>);

    expect(await screen.findByRole('button', { name: 'Adicionar Frieren — 2ª temporada à lista' })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: 'Frieren — 2ª temporada' })).not.toBeInTheDocument();
    expect(searches()).toHaveLength(2);
  });
});

describe('Buscar: estados', () => {
  it('mostra o vazio quando nada é encontrado', async () => {
    groups = [ok('MOVIE', []), ok('BOOK', [])];
    renderSearch('/entertainment/search?q=xyzw');
    expect(await screen.findByText('Nada encontrado para “xyzw”')).toBeInTheDocument();
  });

  it('mostra o erro total com nova tentativa quando a busca falha', async () => {
    const user = userEvent.setup();
    get.mockRejectedValueOnce(error(503, 'TEMPORARILY_UNAVAILABLE'));
    renderSearch('/entertainment/search?q=frieren');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar a busca');
    await user.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('region', { name: 'Filmes' })).toBeInTheDocument();
  });
});

describe('Buscar: Descobrir', () => {
  const tmdbMovie: DiscoverCapabilities = {
    genres: [{ id: 'ACTION', label: 'Ação' }, { id: 'DRAMA', label: 'Drama' }], singleGenre: false, genreRequired: false,
    decades: true, ageRatings: ['L', 'AGE_14'], platforms: [], rating: true, runtime: true,
    orders: ['POPULARITY', 'RATING', 'RELEASE', 'TITLE'], direction: true,
  };
  const googleBooks: DiscoverCapabilities = {
    genres: [{ id: 'FANTASY', label: 'Fantasia' }, { id: 'HISTORY', label: 'História' }], singleGenre: true, genreRequired: true,
    decades: false, ageRatings: [], platforms: [], rating: false, runtime: false, orders: ['RELEVANCE', 'RELEASE'], direction: false,
  };
  let sources: DiscoverSource[];
  let discovered: SearchItem[];
  const discovers = () => get.mock.calls.filter(([url]) => url === '/entertainment/discover');
  const discoverParams = (call: number) => discovers()[call][1]?.params as URLSearchParams;
  const panel = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(await screen.findByRole('button', { name: /^Descobrir/ }));
    return screen.findByRole('dialog', { name: 'Descobrir' });
  };
  const section = async (user: ReturnType<typeof userEvent.setup>, dialog: HTMLElement, name: string) => {
    await user.click(within(dialog).getByRole('button', { name }));
  };

  beforeEach(() => {
    sources = [
      { type: 'MOVIE', status: 'OK', message: null, capabilities: tmdbMovie },
      { type: 'SERIES', status: 'OK', message: null, capabilities: { ...tmdbMovie, ageRatings: [] } },
      { type: 'ANIME', status: 'OK', message: null, capabilities: { ...tmdbMovie, ageRatings: [] } },
      { type: 'GAME', status: 'UNAVAILABLE', message: 'Jogos indisponíveis no momento.', capabilities: null },
      { type: 'BOOK', status: 'OK', message: null, capabilities: googleBooks },
    ];
    discovered = [result('MOVIE', 'movie:2', 'Duna: Parte Dois', { releaseYear: 2024, externalRating: 8.2 })];
    get.mockImplementation(async (url, config) => {
      if (url === '/entertainment/search') return { data: { groups } };
      if (url === '/entertainment/discover/sources') return { data: sources };
      if (url === '/entertainment/discover') {
        const params = config?.params as URLSearchParams;
        return { data: { type: params.get('type'), page: Number(params.get('page')), hasMore: false, items: discovered } };
      }
      throw new Error(`unexpected GET ${url}`);
    });
  });

  it('um filtro liga a descoberta, vai para a URL e mostra a nota externa com o nome da fonte', async () => {
    const user = userEvent.setup();
    renderSearch();
    const dialog = await panel(user);
    await section(user, dialog, 'Gêneros');
    await user.click(within(dialog).getByRole('checkbox', { name: 'Drama' }));

    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent('?discover=1&genre=DRAMA'));
    await waitFor(() => expect(discovers()).toHaveLength(1));
    expect(discoverParams(0).toString()).toBe('type=MOVIE&genre=DRAMA&page=1');
    expect(screen.getByRole('button', { name: 'Descobrir, 1 filtro ativo' })).toBeInTheDocument();
    const results = screen.getByRole('region', { name: 'Descobrir' });
    expect(within(results).getByText('1 filtro ativo, ordem por popularidade')).toBeInTheDocument();
    expect(await within(results).findByRole('heading', { name: 'Duna: Parte Dois' })).toBeInTheDocument();
    expect(within(results).getByLabelText('Nota 8,2 de 10 no TMDB, não a sua')).toBeInTheDocument();
    expect(within(results).getByRole('button', { name: 'Adicionar Duna: Parte Dois à lista' })).toBeInTheDocument();
  });

  it('os filtros sobrevivem ao recarregar e Limpar filtros volta ao padrão', async () => {
    const user = userEvent.setup();
    renderSearch('/entertainment/search?discover=1&genre=ACTION&decade=DECADE_2010&age=AGE_14&rating=6-10&runtime=90-240&order=RATING&dir=asc');

    await waitFor(() => expect(discovers()).toHaveLength(1));
    expect(discoverParams(0).toString())
      .toBe('type=MOVIE&genre=ACTION&decade=DECADE_2010&ageRating=AGE_14&ratingMin=6&runtimeMin=90&order=RATING&direction=ASC&page=1');
    const results = screen.getByRole('region', { name: 'Descobrir' });
    expect(within(results).getByText('5 filtros ativos, ordem por nota tmdb, crescente')).toBeInTheDocument();

    const dialog = await panel(user);
    await section(user, dialog, 'Lançamento');
    expect(within(dialog).getByRole('radio', { name: 'Anos 2010' })).toBeChecked();
    await user.click(within(dialog).getByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent(/^$/));
    expect(screen.queryByRole('region', { name: 'Descobrir' })).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Descobrir' })).toBeInTheDocument();
  });

  it('com Livros, nota e duração somem e a descoberta espera um assunto', async () => {
    const user = userEvent.setup();
    renderSearch('/entertainment/search?discover=1&rating=6-10&decade=DECADE_2010');
    const dialog = await panel(user);
    expect(within(dialog).getByRole('button', { name: 'Nota TMDB' })).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Duração' })).toBeInTheDocument();

    // The expanded panel opens on Fonte.
    await user.click(within(dialog).getByRole('radio', { name: 'Livros' }));
    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent('?discover=1&dtype=BOOK'));
    for (const name of ['Nota TMDB', 'Nota Google Books', 'Duração', 'Lançamento', 'Classificação']) {
      expect(within(dialog).queryByRole('button', { name })).not.toBeInTheDocument();
    }
    expect(within(dialog).queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.getByText('Escolha um assunto')).toBeInTheDocument();
    expect(discovers().some(([, config]) => (config?.params as URLSearchParams).get('type') === 'BOOK')).toBe(false);

    await section(user, dialog, 'Gêneros');
    await user.click(within(dialog).getByRole('radio', { name: 'Fantasia' }));
    await waitFor(() => expect(discoverParams(discovers().length - 1).toString()).toBe('type=BOOK&genre=FANTASY&page=1'));
  });

  it('uma fonte sem chave mostra o aviso do grupo sem chamar a descoberta', async () => {
    renderSearch('/entertainment/search?discover=1&dtype=GAME');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Jogos indisponíveis no momento.');
    expect(alert).toHaveTextContent('A conexão com o IGDB não está configurada.');
    expect(within(alert).queryByRole('button')).not.toBeInTheDocument();
    expect(discovers()).toHaveLength(0);
  });

  it('a fonte que falhou responde 503 com Tentar de novo, sem repetir sozinha', async () => {
    const user = userEvent.setup();
    const served = get.getMockImplementation();
    let down = true;
    get.mockImplementation(async (url, config) => {
      if (url === '/entertainment/discover' && down) throw error(503, 'TEMPORARILY_UNAVAILABLE');
      return served?.(url, config);
    });
    renderSearch('/entertainment/search?discover=1');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('O TMDB não respondeu a tempo.');
    expect(discovers()).toHaveLength(1);

    down = false;
    await user.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('heading', { name: 'Duna: Parte Dois' })).toBeInTheDocument();
    expect(discovers()).toHaveLength(2);
  });

  it('uma página vazia que ainda tem a seguinte oferece Carregar mais em vez do vazio', async () => {
    const user = userEvent.setup();
    const served = get.getMockImplementation();
    get.mockImplementation(async (url, config) => {
      const params = config?.params as URLSearchParams | undefined;
      if (url === '/entertainment/discover' && params?.get('page') === '1') {
        return { data: { type: 'SERIES', page: 1, hasMore: true, items: [] } };
      }
      return served?.(url, config);
    });
    renderSearch('/entertainment/search?discover=1&dtype=SERIES');
    await user.click(await screen.findByRole('button', { name: 'Carregar mais' }));
    expect(screen.queryByText('Nada com estes filtros')).not.toBeInTheDocument();
    expect(await screen.findByRole('heading', { name: 'Duna: Parte Dois' })).toBeInTheDocument();
    expect(discoverParams(1).get('page')).toBe('2');
  });

  it('mostra o vazio dos filtros e digitar na busca volta para a busca mantendo os filtros', async () => {
    discovered = [];
    renderSearch('/entertainment/search?q=duna&discover=1&genre=DRAMA');
    expect(await screen.findByText('Nada com estes filtros')).toBeInTheDocument();
    expect(screen.getByRole('searchbox')).toHaveValue('duna');
    expect(searches()).toHaveLength(0);

    fireEvent.change(screen.getByRole('searchbox'), { target: { value: 'fr' } });
    await waitFor(() => expect(screen.getByLabelText('URL')).toHaveTextContent('?q=fr&genre=DRAMA'));
    expect(screen.queryByRole('region', { name: 'Descobrir' })).not.toBeInTheDocument();
    await waitFor(() => expect(searchParams(searches().length - 1).get('q')).toBe('fr'));
  });
});
