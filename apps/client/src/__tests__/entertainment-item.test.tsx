import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { Route, Routes } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { checklist, factRows, initialSeason, releasedCount, remainingMinutes, timeToBeatText, upTo, watchedEpisodes, wholeSeason } from '@/lib/entertainment-item';
import EntertainmentItemPage from '@/pages/EntertainmentItemPage';
import api from '@/services/api';
import type { ConsumptionRecord, EpisodeGuide, LibraryEntry, LibraryEntryDetail, MediaDetail, RelatedContent, RelatedWork, WatchProviders } from '@/types/entertainment';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-08' }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const del = vi.mocked(api.delete);
const patch = vi.mocked(api.patch);

const RECORD = {
  createdAt: '2026-12-01T12:00:00Z', endPage: null, episode: null, fromStatus: null, minutes: null, platform: null,
  rating: null, season: null, startPage: null, toStatus: null,
};
const episodeRecords = (season: number, numbers: number[]): ConsumptionRecord[] =>
  numbers.map(episode => ({ ...RECORD, id: season * 100 + episode, type: 'EPISODE', season, episode, occurredOn: '2026-12-01' }));

const MEDIA: MediaDetail = {
  id: 102, type: 'ANIME', title: 'Frieren', originalTitle: 'Sousou no Frieren', releaseYear: 2026, releaseDate: '2026-01-09',
  images: {}, genres: ['Fantasia'], externalRating: 9, runtimeMinutes: 24, description: null, edition: null, isbn: null,
  pageCount: null, platforms: [], authors: [], sourceUrl: null, ref: { provider: 'tmdb', externalId: '1' }, fetchedAt: '2026-12-01T12:00:00Z',
  seasons: [
    { number: 0, episodeCount: 1, releasedCount: 1, nextEpisodeDate: null },
    { number: 1, episodeCount: 10, releasedCount: 8, nextEpisodeDate: '2026-12-12' },
  ],
} as MediaDetail;

const guideEpisode = (number: number, released: boolean) => ({
  number, title: `Capítulo ${number}`, airDate: released ? '2026-11-01' : number === 9 ? '2026-12-12' : null, runtimeMinutes: 24, released,
});
const GUIDE: EpisodeGuide = {
  seasons: [
    { number: 0, episodes: [{ number: 1, title: 'Especial', airDate: '2026-02-01', runtimeMinutes: 10, released: true }] },
    { number: 1, episodes: Array.from({ length: 10 }, (_, i) => guideEpisode(i + 1, i < 8)) },
  ],
};

describe('checklist de episódios', () => {
  it('“até aqui” e depois o próximo deixam 5/10, com especiais à parte', () => {
    const seasons = checklist(MEDIA, GUIDE, watchedEpisodes(episodeRecords(1, [1, 2, 3, 4])), '2026-12-08');
    const regular = seasons[1];
    expect(upTo(regular, 5)).toEqual([{ season: 1, episode: 5 }]);
    const after = checklist(MEDIA, GUIDE, watchedEpisodes(episodeRecords(1, [1, 2, 3, 4, 5])), '2026-12-08')[1];
    expect(after.watched).toBe(5);
    expect(after.total).toBe(10);
    expect(seasons[0]).toMatchObject({ number: 0, watched: 0, total: 1 });
    // The special's runtime never counts: 3 pending released episodes of 24 min each.
    expect(remainingMinutes(checklist(MEDIA, GUIDE, watchedEpisodes(episodeRecords(1, [1, 2, 3, 4, 5])), '2026-12-08'), 24)).toBe(72);
  });

  it('fora de ordem: desmarcar o 3 mantém os demais e “até aqui” só pega o que falta', () => {
    const seasons = checklist(MEDIA, GUIDE, watchedEpisodes(episodeRecords(1, [1, 2, 4, 5, 6])), '2026-12-08');
    expect(seasons[1].watched).toBe(5);
    expect(upTo(seasons[1], 7)).toEqual([{ season: 1, episode: 3 }, { season: 1, episode: 7 }]);
    expect(wholeSeason(seasons[1])).toEqual([3, 7, 8].map(episode => ({ season: 1, episode })));
  });

  it('não lançados nunca entram em “até aqui” nem em “temporada inteira”', () => {
    const season = checklist(MEDIA, GUIDE, new Set(), '2026-12-08')[1];
    expect(upTo(season, 10).map(e => e.episode)).toEqual([1, 2, 3, 4, 5, 6, 7, 8]);
    expect(wholeSeason(season)).toHaveLength(8);
  });

  it('sem o guia, a estrutura salva lista os episódios e aplica a regra de lançamento da API', () => {
    expect(releasedCount(MEDIA.seasons[1], '2026-12-11')).toBe(8);
    expect(releasedCount(MEDIA.seasons[1], '2026-12-12')).toBe(9);
    const season = checklist(MEDIA, undefined, watchedEpisodes(episodeRecords(1, [1])), '2026-12-12')[1];
    expect(season.episodes).toHaveLength(10);
    expect(season.episodes.filter(e => e.released)).toHaveLength(9);
    expect(season.episodes[0]).toMatchObject({ title: null, watched: true });
    expect(initialSeason([season], null)).toBe(1);
  });

  it('a ficha de um livro mostra autoria, editora e ISBN', () => {
    const book = { ...MEDIA, type: 'BOOK', authors: ['Itamar Vieira Junior'], edition: 'Todavia', isbn: '978-6580309313', pageCount: 264, externalRating: null } as MediaDetail;
    expect(factRows(book)).toEqual(expect.arrayContaining([
      ['Autoria', 'Itamar Vieira Junior'], ['Editora', 'Todavia'], ['ISBN', '978-6580309313'], ['Páginas', '264'], ['Nota no Google Books', '—'],
    ]));
  });
});

const ENTRY: LibraryEntry = {
  id: 2, version: 1, status: 'IN_PROGRESS', favorite: false, pinnedAt: null, awaitingRelease: false,
  createdAt: '2026-01-10T12:00:00Z', lastActivityAt: '2026-12-06T15:00:00Z',
  item: { id: 102, type: 'ANIME', title: 'Frieren', releaseYear: 2026, images: {}, platforms: [], originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: 24 },
  cycle: { id: 502, number: 1, status: 'IN_PROGRESS', rating: null, version: 0, completionType: null, finishedOn: null, notes: null, platform: null, startedOn: '2026-11-01', totalPages: null },
  progress: { watchedEpisodes: 4, totalEpisodes: 10, releasedEpisodes: 8, currentPage: null, minutesPlayed: null, pagesRead: null, percent: 40, totalPages: null, watched: null },
  nextEpisode: { season: 1, episode: 5 },
} as LibraryEntry;

let detail: LibraryEntryDetail;
let guide: () => Promise<{ data: EpisodeGuide }>;
let watch: () => Promise<{ data: WatchProviders }>;
let related: () => Promise<{ data: RelatedContent }>;

function renderItem(id = 2) {
  return renderWork(<><Routes><Route path="/entertainment/library/:entryId" element={<EntertainmentItemPage />} /></Routes><Toaster /></>, `/entertainment/library/${id}`);
}

const notFound = () => new AxiosError('not found', '404', undefined, undefined, {
  status: 404, statusText: 'Not Found', headers: {}, config: { headers: new AxiosHeaders() }, data: { code: 'NOT_FOUND' },
});

beforeEach(() => {
  vi.clearAllMocks();
  detail = { entry: ENTRY, media: MEDIA, records: episodeRecords(1, [1, 2, 3, 4]), cycles: ENTRY.cycle ? [ENTRY.cycle] : [] };
  guide = async () => ({ data: GUIDE });
  watch = async () => ({ data: { url: null, offers: [] } });
  related = async () => ({ data: { works: [], trailers: [] } });
  get.mockImplementation(async url => {
    if (url === '/entertainment/library/2') return { data: detail };
    if (url === '/entertainment/library/2/episodes') return guide();
    if (url === '/entertainment/library/2/watch-providers') return watch();
    if (url === '/entertainment/library/2/related') return related();
    if (url === '/entertainment/library/9') throw notFound();
    throw new Error(`unexpected GET ${url}`);
  });
});

describe('página do item', () => {
  it('marca e desmarca só com o teclado, e o não lançado explica por que não pode', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ data: ENTRY });
    del.mockResolvedValue({ data: ENTRY });
    renderItem();
    const list = within(await screen.findByRole('list', { name: 'Episódios de Temporada 1' }));

    // The source's titles arrive after the saved structure.
    const unreleased = await list.findByRole('checkbox', { name: 'Episódio 9, Capítulo 9, ainda não lançado. Lança em 12 dez' });
    unreleased.focus();
    expect(unreleased).toHaveAttribute('aria-disabled', 'true');
    await user.keyboard(' ');
    expect(unreleased).not.toBeChecked();
    expect(post).not.toHaveBeenCalled();
    expect(list.getByRole('checkbox', { name: /Episódio 10, Capítulo 10, ainda não lançado\. Ainda sem data/ })).toBeInTheDocument();

    const fifth = list.getByRole('checkbox', { name: 'Episódio 5, Capítulo 5' });
    fifth.focus();
    await user.keyboard(' ');
    await waitFor(() => expect(post).toHaveBeenCalledWith('/entertainment/library/2/episodes', { episodes: [{ season: 1, episode: 5 }] }));

    const third = list.getByRole('checkbox', { name: 'Episódio 3, Capítulo 3' });
    expect(third).toBeChecked();
    third.focus();
    await user.keyboard(' ');
    await waitFor(() => expect(del).toHaveBeenCalledWith('/entertainment/library/2/episodes/1/3'));

    const upToFifth = list.getByRole('button', { name: 'Marcar até o episódio 5' });
    await waitFor(() => expect(upToFifth).toBeEnabled());
    list.getByRole('checkbox', { name: 'Episódio 4, Capítulo 4' }).focus();
    await user.tab();
    expect(fifth).toHaveFocus();
    await user.tab();
    expect(upToFifth).toHaveFocus();
    await user.keyboard('{Enter}');
    await waitFor(() => expect(post).toHaveBeenLastCalledWith('/entertainment/library/2/episodes', { episodes: [{ season: 1, episode: 5 }] }));
  });

  it('mostra a cópia salva quando a fonte dos episódios não responde', async () => {
    guide = async () => { throw new Error('503'); };
    renderItem();
    expect(await screen.findByText('Dados da fonte desatualizados')).toBeInTheDocument();
    const list = within(screen.getByRole('list', { name: 'Episódios de Temporada 1' }));
    expect(list.getAllByRole('checkbox')).toHaveLength(10);
    expect(list.getByRole('checkbox', { name: 'Episódio 4' })).toBeChecked();
  });

  it('as anotações se salvam ao sair do campo, com a versão do ciclo, e dizem quando salvaram', async () => {
    const user = userEvent.setup();
    patch.mockImplementation(async () => {
      // Like the API: the saved notes come back in the write and in the next read of the item.
      const entry = { ...ENTRY, cycle: { ...ENTRY.cycle!, notes: 'Rever o ep. 3', version: 1 } };
      detail = { ...detail, entry };
      return { data: entry };
    });
    renderItem();
    const notes = await screen.findByRole('textbox', { name: 'Anotações sobre Frieren' });
    await user.type(notes, 'Rever o ep. 3');
    expect(screen.getByText('Alterações não salvas')).toBeInTheDocument();
    await user.tab();
    await waitFor(() => expect(patch).toHaveBeenCalledWith('/entertainment/library/2/cycles/502', { notes: 'Rever o ep. 3' }, { headers: { 'If-Match': '"0"' } }));
    expect(await screen.findByText(/Salvo às \d\d:\d\d/)).toBeInTheDocument();
    expect(notes).toHaveValue('Rever o ep. 3');
  });

  it('item de outra conta ou removido responde como não encontrado', async () => {
    renderItem(9);
    expect(await screen.findByText('Item não encontrado')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
  });
});

describe('onde assistir', () => {
  const PAGE = 'https://www.themoviedb.org/tv/209867-sousou-no-frieren/watch?locale=BR';
  const heading = () => screen.queryByRole('heading', { level: 2, name: 'Onde assistir' });

  it('lista cada tipo de oferta, com a JustWatch e a página do TMDB em cada serviço', async () => {
    watch = async () => ({ data: { url: PAGE, offers: [
      { kind: 'SUBSCRIPTION', providers: ['Crunchyroll', 'Amazon Prime Video', 'Serviço sem marca'] },
      { kind: 'ADS', providers: ['Pluto TV'] },
      { kind: 'BUY', providers: ['Apple TV'] },
    ] } });
    renderItem();

    const subscription = within(await screen.findByRole('list', { name: 'Assinatura' }));
    const links = subscription.getAllByRole('link');
    expect(links.map(link => link.textContent)).toEqual([
      'Crunchyroll: ver no TMDB (abre em nova aba)', 'Amazon Prime Video: ver no TMDB (abre em nova aba)', 'Serviço sem marca: ver no TMDB (abre em nova aba)',
    ]);
    for (const link of [...links, screen.getByRole('link', { name: /^Ver no TMDB/ })]) {
      expect(link).toHaveAttribute('href', PAGE);
      expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    }
    expect(links.map(link => link.querySelector('svg')?.getAttribute('data-service') ?? null)).toEqual(['Crunchyroll', 'Prime Video', null]);
    expect(within(screen.getByRole('list', { name: 'Com anúncios' })).getByRole('link', { name: /^Pluto TV/ })).toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Aluguel' })).not.toBeInTheDocument();
    expect(screen.getByText(/Disponibilidade no Brasil pela JustWatch\./)).toBeInTheDocument();
    expect(screen.getByText('Onde assistir: JustWatch')).toBeInTheDocument();
  });

  it('sem página segura do TMDB, os serviços aparecem sem link', async () => {
    watch = async () => ({ data: { url: null, offers: [{ kind: 'SUBSCRIPTION', providers: ['Netflix'] }] } });
    renderItem();
    const list = within(await screen.findByRole('list', { name: 'Assinatura' }));
    expect(list.getByText('Netflix')).toBeInTheDocument();
    expect(list.queryByRole('link')).not.toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /Ver no TMDB/ })).not.toBeInTheDocument();
    expect(screen.getByText(/pela JustWatch\./)).toBeInTheDocument();
  });

  it('o bloco não aparece carregando nem quando o título não tem oferta no Brasil', async () => {
    let answer: (value: { data: WatchProviders }) => void = () => undefined;
    watch = () => new Promise(resolve => { answer = resolve; });
    renderItem();
    await screen.findByRole('heading', { level: 2, name: 'Ciclos de consumo' });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/entertainment/library/2/watch-providers', expect.anything()));
    expect(heading()).not.toBeInTheDocument();
    answer({ data: { url: PAGE, offers: [] } });
    await new Promise(resolve => setTimeout(resolve, 0));
    expect(heading()).not.toBeInTheDocument();
    expect(screen.queryByText(/pela JustWatch/)).not.toBeInTheDocument();
  });

  it('a falha da fonte fica no bloco, com nova tentativa, e o resto do item funciona', async () => {
    const user = userEvent.setup();
    watch = async () => { throw new Error('503'); };
    renderItem();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível consultar a disponibilidade no Brasil pela JustWatch.');
    expect(heading()).toBeInTheDocument();
    expect(screen.getByRole('list', { name: 'Episódios de Temporada 1' })).toBeInTheDocument();

    watch = async () => ({ data: { url: PAGE, offers: [{ kind: 'SUBSCRIPTION', providers: ['Netflix'] }] } });
    within(alert).getByRole('button', { name: 'Tentar de novo' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('list', { name: 'Assinatura' })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('jogos e livros não consultam onde assistir', async () => {
    detail = { ...detail, entry: { ...ENTRY, item: { ...ENTRY.item, type: 'BOOK' } }, media: { ...MEDIA, type: 'BOOK' } };
    renderItem();
    await screen.findByRole('heading', { level: 2, name: 'Ciclos de consumo' });
    expect(get).not.toHaveBeenCalledWith('/entertainment/library/2/watch-providers', expect.anything());
  });
});

describe('franquia e trailers', () => {
  const YOUTUBE = 'https://www.youtube.com/watch?v=Way9Dexny3w';
  const work = (relation: RelatedWork['relation'], id: string, title: string, overrides: Partial<RelatedWork['item']> = {}, current = false): RelatedWork => ({
    relation, current,
    item: {
      ref: { provider: 'tmdb', externalId: id }, type: 'MOVIE', title, originalTitle: null, releaseYear: 2021, images: {}, authors: [],
      sourceUrl: null, externalRating: null, entry: null, ...overrides,
    } as RelatedWork['item'],
  });
  const answer = (works: RelatedWork[], trailers: RelatedContent['trailers'] = []) => { related = async () => ({ data: { works, trailers } }); };
  const heading = (name = 'Franquia e trailers') => screen.queryByRole('heading', { name });
  const row = (title: string) => within(screen.getByRole('heading', { level: 4, name: title }).closest('li')!);

  it('a franquia numera as partes, marca a obra atual e só liga o que está na lista', async () => {
    const mine = { ...ENTRY, id: 30, status: 'COMPLETED', item: { ...ENTRY.item, type: 'MOVIE' } } as LibraryEntry;
    detail = { ...detail, entry: { ...ENTRY, item: { ...ENTRY.item, type: 'MOVIE' } }, media: { ...MEDIA, type: 'MOVIE', seasons: [] } };
    answer([work('FRANCHISE', 'movie:1', 'Duna', { entry: mine }), work('FRANCHISE', 'movie:2', 'Duna: Parte Dois', { entry: ENTRY }, true),
      work('FRANCHISE', 'movie:3', 'Duna: Messias', { releaseYear: null })]);
    renderItem();

    expect(await screen.findByRole('heading', { level: 3, name: 'Franquia' })).toBeInTheDocument();
    expect(heading('Trailers')).not.toBeInTheDocument();
    expect(row('Duna').getByText('Parte 1')).toBeInTheDocument();
    expect(row('Duna').getByRole('link', { name: 'Duna' })).toHaveAttribute('href', '/entertainment/library/30');
    expect(row('Duna').getByText('Filme · 2021')).toBeInTheDocument();
    const here = screen.getByText('Você está aqui').closest('li')!;
    expect(here).toHaveAttribute('aria-current', 'page');
    expect(within(here).queryByRole('link')).not.toBeInTheDocument();
    expect(within(here).queryByRole('button')).not.toBeInTheDocument();
    expect(row('Duna: Messias').getByText('Fora da sua lista')).toBeInTheDocument();
    expect(row('Duna: Messias').getByText('Filme')).toBeInTheDocument();
    expect(row('Duna: Messias').queryByRole('link')).not.toBeInTheDocument();
  });

  it('nomeia cada relação do anime e mostra o progresso só do que está em andamento', async () => {
    answer([work('PREVIOUS_SEASON', 'anime:1', 'Frieren 1', { type: 'ANIME', entry: { ...ENTRY, id: 31 } }), work('NEXT_SEASON', 'anime:3', 'Frieren 3', { type: 'ANIME' }),
      work('ANIME_MOVIE', 'movie:5', 'Frieren: o filme'), work('RECOMMENDATION', 'tv:6', 'Outra série', { type: 'SERIES' })]);
    renderItem();

    expect(await screen.findByRole('heading', { level: 3, name: 'Obras relacionadas' })).toBeInTheDocument();
    expect(row('Frieren 1').getByText('Temporada anterior')).toBeInTheDocument();
    expect(row('Frieren 1').getByText(', 4/10')).toBeInTheDocument();
    expect(row('Frieren 3').getByText('Próxima temporada')).toBeInTheDocument();
    expect(row('Frieren: o filme').getByText('Mesma franquia')).toBeInTheDocument();
    expect(row('Outra série').getByText('Recomendado pelo TMDB')).toBeInTheDocument();
  });

  it('adiciona pelo teclado com a referência da fonte e a obra passa a abrir a página dela', async () => {
    const user = userEvent.setup();
    const added = { ...ENTRY, id: 40, status: 'PLANNED', item: { ...ENTRY.item, title: 'Duna: Messias', type: 'MOVIE' } } as LibraryEntry;
    const item = (entry: LibraryEntry | null) => work('ANIME_MOVIE', 'movie:3', 'Duna: Messias', { entry });
    answer([item(null)]);
    post.mockImplementation(async url => {
      if (url === '/entertainment/items/resolve') return { data: { ...MEDIA, id: 103 } };
      answer([item(added)]);
      return { data: added };
    });
    renderItem();

    (await screen.findByRole('button', { name: 'Adicionar Duna: Messias à lista' })).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('link', { name: 'Duna: Messias' })).toHaveAttribute('href', '/entertainment/library/40');
    expect(post.mock.calls.map(call => call.slice(0, 2))).toEqual([
      ['/entertainment/items/resolve', { type: 'MOVIE', provider: 'tmdb', externalId: 'movie:3' }], ['/entertainment/library', { mediaItemId: 103 }],
    ]);
    expect(post.mock.calls[1][2]).toMatchObject({ headers: { 'Idempotency-Key': expect.any(String) } });
    expect(screen.queryByRole('button', { name: 'Adicionar Duna: Messias à lista' })).not.toBeInTheDocument();
  });

  it('o trailer abre no YouTube em nova aba, e sem obras o bloco delas não aparece', async () => {
    answer([], [{ title: 'Trailer oficial', url: YOUTUBE }]);
    renderItem();
    const link = await screen.findByRole('link', { name: 'Trailer oficial, abre no YouTube em nova aba' });
    expect(link).toHaveAttribute('href', YOUTUBE);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(heading('Obras relacionadas')).not.toBeInTheDocument();
    expect(heading('Franquia')).not.toBeInTheDocument();
  });

  it('sem obras nem trailers, ou enquanto carrega, a seção não aparece', async () => {
    let resolve!: (value: { data: RelatedContent }) => void;
    related = () => new Promise(done => { resolve = done; });
    renderItem();
    await screen.findByRole('heading', { level: 2, name: 'Ciclos de consumo' });
    await waitFor(() => expect(get).toHaveBeenCalledWith('/entertainment/library/2/related', expect.anything()));
    expect(heading()).not.toBeInTheDocument();
    resolve({ data: { works: [], trailers: [] } });
    await new Promise(done => setTimeout(done, 0));
    expect(heading()).not.toBeInTheDocument();
  });

  it('a falha da fonte fica na seção, com nova tentativa', async () => {
    const user = userEvent.setup();
    related = async () => { throw new Error('503'); };
    renderItem();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível consultar a franquia e os trailers no TMDB.');
    expect(screen.getByRole('list', { name: 'Episódios de Temporada 1' })).toBeInTheDocument();
    answer([], [{ title: 'Teaser', url: YOUTUBE }]);
    within(alert).getByRole('button', { name: 'Tentar de novo' }).focus();
    await user.keyboard('{Enter}');
    expect(await screen.findByRole('link', { name: /Teaser/ })).toBeInTheDocument();
    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('jogos e livros não consultam a franquia', async () => {
    detail = { ...detail, entry: { ...ENTRY, item: { ...ENTRY.item, type: 'BOOK' } }, media: { ...MEDIA, type: 'BOOK' } };
    renderItem();
    await screen.findByRole('heading', { level: 2, name: 'Ciclos de consumo' });
    expect(get).not.toHaveBeenCalledWith('/entertainment/library/2/related', expect.anything());
  });
});

describe('lojas e tempo para zerar', () => {
  const title = 'Lojas e tempo para zerar';
  const game = (media: Partial<MediaDetail>): LibraryEntryDetail => ({
    entry: {
      ...ENTRY, nextEpisode: null, item: { ...ENTRY.item, type: 'GAME', title: 'Hades II' },
      progress: { ...ENTRY.progress, watchedEpisodes: null, totalEpisodes: null, releasedEpisodes: null, percent: null, minutesPlayed: 1120 },
    },
    media: { ...MEDIA, type: 'GAME', title: 'Hades II', seasons: [], platforms: [], stores: [], timeToBeat: { mainStoryMinutes: null, completionMinutes: null }, ...media },
    records: [], cycles: ENTRY.cycle ? [ENTRY.cycle] : [],
  });
  const heading = () => screen.queryByRole('heading', { level: 2, name: title });

  it('escreve só a parte que a fonte conhece, em horas inteiras a partir de 2 h', () => {
    expect(timeToBeatText({ mainStoryMinutes: 1800, completionMinutes: 5700 })).toBe('30 h na história, 95 h para 100%');
    expect(timeToBeatText({ mainStoryMinutes: 1829, completionMinutes: null })).toBe('30 h na história');
    expect(timeToBeatText({ mainStoryMinutes: null, completionMinutes: 90 })).toBe('1 h 30 min para 100%');
    expect(timeToBeatText({ mainStoryMinutes: 45, completionMinutes: 120 })).toBe('45 min na história, 2 h para 100%');
    expect(timeToBeatText({ mainStoryMinutes: null, completionMinutes: null })).toBeNull();
    expect(timeToBeatText(undefined)).toBeNull();
  });

  it('lista as lojas com o link do IGDB, as plataformas e o tempo, sem percentual das horas', async () => {
    const steam = 'https://store.steampowered.com/app/1145350';
    detail = game({
      platforms: ['PC', 'Nintendo Switch 2'], timeToBeat: { mainStoryMinutes: 1800, completionMinutes: 5700 },
      stores: [{ store: 'STEAM', url: steam }, { store: 'XBOX', url: 'https://www.xbox.com/games/hades-2' }],
    });
    renderItem();

    const stores = within(await screen.findByRole('list', { name: 'Lojas' }));
    const link = stores.getByRole('link', { name: 'Steam, abre em nova aba' });
    expect(link).toHaveAttribute('href', steam);
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');
    expect(stores.getByRole('link', { name: 'Xbox, abre em nova aba' })).toHaveAttribute('href', 'https://www.xbox.com/games/hades-2');
    expect(within(screen.getByRole('list', { name: 'Plataformas' })).getAllByRole('listitem').map(item => item.textContent)).toEqual(['PC', 'Nintendo Switch 2']);
    expect(screen.getByText('30 h na história, 95 h para 100%')).toBeInTheDocument();
    expect(screen.getByText('Dados do IGDB.')).toBeInTheDocument();
    expect(screen.queryByRole('progressbar')).not.toBeInTheDocument();
    expect(screen.queryByText(/de ~|\d ?% d/)).not.toBeInTheDocument();
  });

  it('sem tempo estimado a linha some e as lojas ficam', async () => {
    detail = game({ stores: [{ store: 'GOG', url: 'https://www.gog.com/en/game/hades_ii' }] });
    renderItem();
    expect(await screen.findByRole('list', { name: 'Lojas' })).toBeInTheDocument();
    expect(screen.queryByText('Para zerar')).not.toBeInTheDocument();
    expect(screen.queryByRole('list', { name: 'Plataformas' })).not.toBeInTheDocument();
  });

  it('sem nenhum dado, e nos outros tipos, a seção não aparece', async () => {
    detail = game({});
    const { unmount } = renderItem();
    await screen.findByRole('heading', { level: 2, name: 'Ciclos de consumo' });
    expect(heading()).not.toBeInTheDocument();
    unmount();

    detail = { entry: ENTRY, media: { ...MEDIA, platforms: ['PC'] }, records: [], cycles: [] };
    renderItem();
    await screen.findByRole('heading', { level: 2, name: 'Ciclos de consumo' });
    expect(heading()).not.toBeInTheDocument();
  });
});
