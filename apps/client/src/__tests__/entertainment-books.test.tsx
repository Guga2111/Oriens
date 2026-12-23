import { act, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster, clearUndoHistory, toast } from '@/components/ui/sonner';
import { libraryKey } from '@/hooks/useEntertainment';
import { discardLoss } from '@/lib/entertainment-item';
import EntertainmentItemPage from '@/pages/EntertainmentItemPage';
import api from '@/services/api';
import type { BookOffer, BookQuote, LibraryCycle, LibraryEntry, LibraryEntryDetail, MediaDetail } from '@/types/entertainment';
import { pageOf, renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-20' }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), put: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);
const put = vi.mocked(api.put);
const del = vi.mocked(api.delete);

const STORE = 'https://play.google.com/store/books/details?id=x';
const PAGE = 'https://books.google.com/books?id=x';
const NO_OFFER: BookOffer = { saleability: null, buyUrl: null, viewability: null, readerUrl: null, formats: [] };

const cycle = (id: number, number: number, overrides: Partial<LibraryCycle> = {}): LibraryCycle => ({
  id, number, version: 0, status: 'COMPLETED', startedOn: '2026-12-02', finishedOn: '2026-12-10', rating: null, notes: null,
  platform: null, completionType: null, totalPages: 264, minutesPlayed: 0, quotes: 0, ...overrides,
} as LibraryCycle);
const reading = (id: number, number: number, quotes = 0) => cycle(id, number, { status: 'IN_PROGRESS', finishedOn: null, quotes });

const entryOf = (current: LibraryCycle | null, version = 5, currentPage = 0): LibraryEntry => ({
  id: 6, version, status: current?.status ?? 'PLANNED', favorite: false, pinnedAt: null, awaitingRelease: false,
  createdAt: '2026-11-01T12:00:00Z', lastActivityAt: '2026-12-19T12:00:00Z',
  item: { id: 106, type: 'BOOK', title: 'Torto Arado', releaseYear: 2019, images: {}, platforms: [], originalTitle: null, pageCount: 264, releaseDate: null, runtimeMinutes: null },
  cycle: current, rating: null, nextEpisode: null,
  progress: { watched: null, watchedEpisodes: null, totalEpisodes: null, releasedEpisodes: null, currentPage, minutesPlayed: null, pagesRead: currentPage, percent: 0, totalPages: 264 },
} as LibraryEntry);

const quote = (id: number, overrides: Partial<BookQuote> = {}): BookQuote =>
  ({ id, version: 0, cycleId: 61, cycleNumber: 1, text: `Trecho ${id}`, page: null, quotedOn: '2026-12-02', ...overrides });

const media = (bookOffer: BookOffer, sourceUrl: string | null = PAGE) => ({
  id: 106, type: 'BOOK', title: 'Torto Arado', originalTitle: null, releaseYear: 2019, releaseDate: null, images: {}, genres: [],
  externalRating: null, runtimeMinutes: null, description: null, edition: 'Todavia', isbn: null, pageCount: 264, platforms: [], authors: [],
  sourceUrl, ref: { provider: 'googlebooks', externalId: 'x' }, fetchedAt: '2026-12-01T12:00:00Z', seasons: [], stores: [],
  timeToBeat: { mainStoryMinutes: null, completionMinutes: null }, bookOffer,
} as MediaDetail);

let detail: LibraryEntryDetail;
let quotes: BookQuote[];
let quotesFail: boolean;

const show = (cycles: LibraryCycle[], version?: number, currentPage?: number, offer = NO_OFFER) => {
  detail = { entry: entryOf(cycles.at(-1) ?? null, version, currentPage), media: media(offer), records: [], cycles };
};
const failure = (status: number, code: string) => Object.assign(new Error(code), { isAxiosError: true, response: { status, data: { code } } });
const renderItem = () => renderWork(
  <><Routes><Route path="/entertainment/library/:entryId" element={<EntertainmentItemPage />} /></Routes><Toaster /></>, '/entertainment/library/6');

beforeEach(() => {
  vi.resetAllMocks();
  clearUndoHistory();
  quotes = [];
  quotesFail = false;
  show([reading(61, 1)]);
  get.mockImplementation(async (url, config) => {
    if (url === '/entertainment/library/6') return { data: detail };
    if (url === '/entertainment/library/6/quotes') {
      if (quotesFail) throw failure(503, 'TEMPORARILY_UNAVAILABLE');
      const { page, size } = config?.params as { page: number; size: number };
      const content = quotes.slice(page * size, (page + 1) * size);
      return { data: { ...pageOf(content), number: page, last: (page + 1) * size >= quotes.length } };
    }
    throw new Error(`unexpected GET ${url}`);
  });
});

afterEach(() => { act(() => { toast.dismiss(); }); });

describe('Onde comprar', () => {
  it('um livro à venda leva ao Google Play e ao Google Books, com o selo da fonte e o que dá para ler', async () => {
    show([reading(61, 1)], 5, 0, {
      saleability: 'FOR_SALE', buyUrl: STORE, viewability: 'PARTIAL', readerUrl: 'https://play.google.com/books/reader?id=x', formats: ['EPUB', 'PDF'],
    });
    renderItem();
    const section = within((await screen.findByRole('heading', { name: 'Onde comprar' })).closest('section') as HTMLElement);
    const buy = within(section.getByRole('group', { name: 'Comprar' }));
    expect(buy.getByRole('link', { name: 'Google Play Livros, abre em nova aba' })).toHaveAttribute('href', STORE);
    const page = buy.getByRole('link', { name: 'Ver no Google Books, abre em nova aba' });
    expect(page).toHaveAttribute('href', PAGE);
    expect(page).toHaveAttribute('rel', 'noopener noreferrer');
    expect(section.getByRole('link', { name: 'Ler uma amostra, abre em nova aba' })).toHaveAttribute('href', 'https://play.google.com/books/reader?id=x');
    expect(section.getAllByRole('listitem').map(item => item.textContent)).toEqual(['EPUB', 'PDF']);
    expect(section.getByText('powered by Google')).toBeInTheDocument();
  });

  it('um livro NOT_FOR_SALE não mostra link de compra nem se diz lugar para comprar', async () => {
    show([reading(61, 1)], 5, 0, { ...NO_OFFER, saleability: 'NOT_FOR_SALE' });
    renderItem();
    const section = within((await screen.findByRole('heading', { name: 'No Google Books' })).closest('section') as HTMLElement);
    expect(section.getAllByRole('link')).toHaveLength(1);
    expect(within(section.getByRole('group', { name: 'Consultar' })).getByRole('link', { name: /Ver no Google Books/ })).toHaveAttribute('href', PAGE);
    expect(section.getByText('powered by Google')).toBeInTheDocument();
    expect(screen.queryByText(/comprar/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Google Play Livros')).not.toBeInTheDocument();
  });

  it('nomeia a pré-venda e o livro grátis, e some sem nenhum dado', async () => {
    show([reading(61, 1)], 5, 0, { ...NO_OFFER, saleability: 'FOR_PREORDER', buyUrl: STORE });
    const { unmount } = renderItem();
    expect(await screen.findByRole('group', { name: 'Pré-venda' })).toBeInTheDocument();
    unmount();
    show([reading(61, 1)], 5, 0, { ...NO_OFFER, saleability: 'FREE', buyUrl: STORE });
    const free = renderItem();
    expect(await screen.findByRole('group', { name: 'Grátis' })).toBeInTheDocument();
    free.unmount();
    detail = { ...detail, media: media(NO_OFFER, null) };
    renderItem();
    await screen.findByRole('heading', { name: 'Citações e trechos' });
    expect(screen.queryByText('powered by Google')).not.toBeInTheDocument();
  });
});

describe('Citações e trechos', () => {
  it('mostra o texto como texto, com página, data e ciclo, e carrega o resto sob pedido', async () => {
    const user = userEvent.setup();
    quotes = [
      quote(1, { text: '<img src=x onerror=alert(1)>', page: 38, cycleNumber: 2 }),
      ...Array.from({ length: 21 }, (_, i) => quote(i + 2)),
    ];
    show([cycle(60, 1, { quotes: 21 }), reading(61, 2, 1)]);
    const { container } = renderItem();
    const list = await screen.findByRole('list', { name: 'Citações e trechos' });
    expect(within(list).getByText('<img src=x onerror=alert(1)>').tagName).toBe('BLOCKQUOTE');
    expect(container.querySelector('blockquote img')).toBeNull();
    expect(within(list).getByText('Página 38, 02/12/2026, 2º ciclo')).toBeInTheDocument();
    expect(within(list).getAllByRole('listitem')).toHaveLength(20);
    await user.click(screen.getByRole('button', { name: 'Carregar mais' }));
    await waitFor(() => expect(within(list).getAllByRole('listitem')).toHaveLength(22));
    expect(screen.queryByRole('button', { name: 'Carregar mais' })).not.toBeInTheDocument();
  });

  it('sem ciclo explica como começar, vazio convida a guardar e a falha se resolve com Tentar de novo', async () => {
    const user = userEvent.setup();
    show([]);
    const first = renderItem();
    expect(await screen.findByText('Registre a leitura para começar a guardar citações.')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Adicionar citação' })).not.toBeInTheDocument();
    first.unmount();
    show([reading(61, 1)]);
    quotesFail = true;
    renderItem();
    expect(await screen.findByText(/Não foi possível carregar as citações/)).toBeInTheDocument();
    quotesFail = false;
    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Nenhuma citação guardada.')).toBeInTheDocument();
  });

  it('cria só com o teclado; a resposta perdida é repetida com a mesma chave e o mesmo texto', async () => {
    const user = userEvent.setup();
    post.mockRejectedValueOnce(new Error('network'));
    post.mockImplementationOnce(async () => {
      quotes = [quote(9, { text: 'Sem a terra, a gente não é nada.', page: 38 })];
      show([reading(61, 1, 1)], 6);
      return { data: quotes[0] };
    });
    const { client } = renderItem();
    client.setQueryData(libraryKey(7, 'list', ''), { pages: [], pageParams: [] });
    (await screen.findByRole('button', { name: 'Adicionar citação' })).focus();
    await user.keyboard('{Enter}');
    const dialog = within(await screen.findByRole('dialog', { name: 'Nova citação' }));
    expect(dialog.getByLabelText('Citação ou trecho')).toHaveFocus();
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(dialog.getByText('Escreva a citação.')).toBeInTheDocument();
    expect(dialog.getByLabelText('Citação ou trecho')).toBeInvalid();
    expect(post).not.toHaveBeenCalled();

    await user.type(dialog.getByLabelText('Citação ou trecho'), '  Sem a terra, a gente não é nada. ');
    await user.type(dialog.getByLabelText('Página (opcional)'), 'x');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(dialog.getByText('Informe uma página de 1 a 100.000.')).toBeInTheDocument();
    await user.clear(dialog.getByLabelText('Página (opcional)'));
    await user.type(dialog.getByLabelText('Página (opcional)'), '38');
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));
    expect(await dialog.findByRole('alert')).toHaveTextContent('Não foi possível salvar.');
    expect(dialog.getByLabelText('Citação ou trecho')).toBeDisabled();
    await user.click(dialog.getByRole('button', { name: 'Salvar' }));

    expect(await screen.findByText('Citação salva')).toBeInTheDocument();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(await screen.findByText('Sem a terra, a gente não é nada.')).toBeInTheDocument();
    const [firstCall, secondCall] = post.mock.calls;
    expect(firstCall[0]).toBe('/entertainment/library/6/cycles/61/quotes');
    expect(firstCall[1]).toEqual({ text: 'Sem a terra, a gente não é nada.', page: 38, quotedOn: '2026-12-20' });
    expect(secondCall).toEqual(firstCall);
    // Minha lista holds the version from before the quote: a quick action there must not send it.
    expect(client.getQueryState(libraryKey(7, 'list', ''))?.isInvalidated).toBe(true);
  });

  it('fechar com texto digitado pergunta antes de perder o rascunho', async () => {
    const user = userEvent.setup();
    renderItem();
    await user.click(await screen.findByRole('button', { name: 'Adicionar citação' }));
    await user.type(screen.getByLabelText('Citação ou trecho'), 'Rascunho');
    await user.click(screen.getByRole('button', { name: 'Cancelar' }));
    const ask = await screen.findByRole('alertdialog', { name: 'Descartar alterações?' });
    await user.click(within(ask).getByRole('button', { name: 'Cancelar' }));
    expect(screen.getByLabelText('Citação ou trecho')).toHaveValue('Rascunho');
  });

  it('editar em conflito mantém o rascunho e salva sobre a versão atual', async () => {
    const user = userEvent.setup();
    quotes = [quote(1, { text: 'Antes', page: 3 })];
    put.mockImplementationOnce(async () => {
      quotes = [quote(1, { text: 'De outra sessão', version: 1 })];
      throw failure(409, 'VERSION_CONFLICT');
    });
    put.mockImplementationOnce(async () => {
      quotes = [quote(1, { text: 'Depois', version: 2 })];
      return { data: quotes[0] };
    });
    renderItem();
    await user.click(await screen.findByRole('button', { name: 'Ações da citação: Página 3, 02/12/2026' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    const text = await screen.findByLabelText('Citação ou trecho');
    await user.clear(text);
    await user.type(text, 'Depois');
    await user.clear(screen.getByLabelText('Página (opcional)'));
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText(/Esta citação mudou em outra sessão/)).toBeInTheDocument();
    expect(text).toHaveValue('Depois');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Citação atualizada')).toBeInTheDocument();
    expect(put.mock.calls.map(([url, body, config]) => [url, body, config?.headers])).toEqual([
      ['/entertainment/library/6/quotes/1', { text: 'Depois', page: null, quotedOn: '2026-12-02' }, { 'If-Match': '"0"' }],
      ['/entertainment/library/6/quotes/1', { text: 'Depois', page: null, quotedOn: '2026-12-02' }, { 'If-Match': '"1"' }],
    ]);
  });

  it('excluir pede confirmação; cancelar mantém', async () => {
    const user = userEvent.setup();
    quotes = [quote(1)];
    del.mockImplementationOnce(async () => { quotes = []; return { data: null }; });
    renderItem();
    const open = async () => {
      await user.click(await screen.findByRole('button', { name: /Ações da citação/ }));
      await user.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
      return within(await screen.findByRole('alertdialog', { name: 'Excluir esta citação?' }));
    };
    await user.click((await open()).getByRole('button', { name: 'Cancelar' }));
    expect(del).not.toHaveBeenCalled();
    expect(screen.getByText('Trecho 1')).toBeInTheDocument();
    await user.click((await open()).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Nenhuma citação guardada.')).toBeInTheDocument();
    expect(del).toHaveBeenCalledWith('/entertainment/library/6/quotes/1', { headers: { 'If-Match': '"0"' } });
  });
});

describe('o descarte de um ciclo com citações', () => {
  const DISCARD = 'Descartar 2º ciclo';

  it('diz o que se perde: progresso, citações ou os dois', () => {
    expect(discardLoss('', 0, 'future')).toBe('');
    expect(discardLoss('até a página 40', 0, 'future')).toBe('O progresso deste ciclo (até a página 40) será apagado');
    expect(discardLoss('', 1, 'future')).toBe('A citação guardada neste ciclo será apagada');
    expect(discardLoss('', 3, 'present')).toBe('As 3 citações guardadas neste ciclo são apagadas');
    expect(discardLoss('até a página 40', 2, 'future')).toBe('O progresso deste ciclo (até a página 40) e as 2 citações guardadas nele serão apagados');
  });

  it('avisa em todo lugar que oferece o descarte, mesmo sem progresso, e cancelar mantém tudo', async () => {
    const user = userEvent.setup();
    show([cycle(60, 1), reading(61, 2, 2)]);
    quotes = [quote(1, { cycleNumber: 2 }), quote(2, { cycleNumber: 2 })];
    renderItem();
    await screen.findByText('2º ciclo começou do zero');
    expect(screen.getByText('Volta ao 1º ciclo como estava. As 2 citações guardadas neste ciclo são apagadas.')).toBeInTheDocument();
    const warned = async () => {
      const dialog = within(await screen.findByRole('alertdialog', { name: 'Descartar o 2º ciclo?' }));
      expect(dialog.getByText('As 2 citações guardadas neste ciclo serão apagadas e Torto Arado volta ao 1º ciclo como estava.')).toBeInTheDocument();
      await user.click(dialog.getByRole('button', { name: 'Cancelar' }));
    };
    const buttons = screen.getAllByRole('button', { name: DISCARD });
    expect(buttons).toHaveLength(2);
    for (const button of buttons) { await user.click(button); await warned(); }
    await user.click(screen.getByRole('button', { name: 'Mais ações' }));
    await user.click(await screen.findByRole('menuitem', { name: DISCARD }));
    await warned();
    expect(del).not.toHaveBeenCalled();
    expect(screen.getByText('Trecho 1')).toBeInTheDocument();
  });

  it('o Desfazer do Reler não descarta o ciclo que já guarda uma citação', async () => {
    const user = userEvent.setup();
    show([cycle(60, 1)]);
    post.mockImplementation(async url => {
      if (url.endsWith('/quotes')) {
        quotes = [quote(1, { cycleNumber: 2 })];
        show([cycle(60, 1), reading(61, 2, 1)], 7);
        return { data: quotes[0] };
      }
      show([cycle(60, 1), reading(61, 2)], 6);
      return { data: detail.entry };
    });
    renderItem();
    await user.click(await screen.findByRole('button', { name: 'Reler' }));
    const notice = (await screen.findByText('2º ciclo de Torto Arado iniciado do zero')).closest('[role="status"]') as HTMLElement;
    await user.click(screen.getByRole('button', { name: 'Adicionar citação' }));
    await user.type(await screen.findByLabelText('Citação ou trecho'), 'Na releitura');
    await user.click(screen.getByRole('button', { name: 'Salvar' }));
    expect(await screen.findByText('Trecho 1')).toBeInTheDocument();
    await user.click(within(notice).getByRole('button', { name: /Desfazer/ }));
    expect(await screen.findByText('O 2º ciclo de Torto Arado não foi descartado.')).toBeInTheDocument();
    expect(screen.getByText(/Ele guarda 1 citação, que o descarte apagaria/)).toBeInTheDocument();
    expect(del).not.toHaveBeenCalled();
  });

  it('se outra sessão guardou uma citação, o conflito não oferece repetir o descarte sem aviso', async () => {
    const user = userEvent.setup();
    show([cycle(60, 1), reading(61, 2)]);
    del.mockImplementationOnce(async () => {
      show([cycle(60, 1), reading(61, 2, 1)], 6);
      throw failure(409, 'VERSION_CONFLICT');
    });
    renderItem();
    await user.click((await screen.findAllByRole('button', { name: DISCARD }))[0]);
    expect(await screen.findByText(/Ele guarda 1 citação, que o descarte apagaria/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Tentar de novo' })).not.toBeInTheDocument();
    expect(del).toHaveBeenCalledTimes(1);
    await user.click(screen.getAllByRole('button', { name: DISCARD })[0]);
    expect(await screen.findByText(/A citação guardada neste ciclo será apagada/)).toBeInTheDocument();
  });

  it('remover o livro da lista avisa que as citações também saem', async () => {
    const user = userEvent.setup();
    renderItem();
    await user.click(await screen.findByRole('button', { name: 'Mais ações' }));
    await user.click(await screen.findByRole('menuitem', { name: 'Remover da lista' }));
    const dialog = within(await screen.findByRole('alertdialog'));
    expect(dialog.getByText('Os ciclos, registros, anotações e citações deste item serão apagados.')).toBeInTheDocument();
    await user.click(dialog.getByRole('button', { name: 'Cancelar' }));
    expect(del).not.toHaveBeenCalled();
  });
});
