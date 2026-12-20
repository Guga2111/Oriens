import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { useLocation } from 'react-router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import {
  activityEvents, countdownLabel, dayHeading, formatDelta, formatKpi, inPeriod, periodLabel, previousLabel, upcomingGroup,
} from '@/lib/entertainment-summary';
import EntertainmentSummaryPage from '@/pages/EntertainmentSummaryPage';
import api from '@/services/api';
import type { ConsumptionRecord, LibraryEntry, LibrarySummary, SummaryActivity, SummaryIndicators } from '@/types/entertainment';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), patch: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => '2026-12-20' }));

const get = vi.mocked(api.get);
const post = vi.mocked(api.post);

const item = (id: number, type: LibraryEntry['item']['type'], title: string) => ({
  id, type, title, releaseYear: 2026, images: {}, platforms: [], originalTitle: null, pageCount: null, releaseDate: null, runtimeMinutes: 24,
});

function inProgress(id: number, title: string, rest: Partial<LibraryEntry> = {}) {
  return {
    id, version: 0, status: 'IN_PROGRESS', favorite: false, pinnedAt: null, awaitingRelease: false,
    createdAt: '2026-12-01T12:00:00Z', lastActivityAt: '2026-12-19T23:00:00Z',
    item: item(id + 100, 'ANIME', title),
    cycle: { id: id + 500, number: 1, status: 'IN_PROGRESS', rating: null, version: 0 },
    progress: { watchedEpisodes: 5, totalEpisodes: 10, releasedEpisodes: 10, percent: 50 },
    nextEpisode: { season: 1, episode: 6 },
    ...rest,
  } as unknown as LibraryEntry;
}

function record(id: number, type: ConsumptionRecord['type'], occurredOn: string, rest: Partial<ConsumptionRecord> = {}) {
  return { id, type, occurredOn, createdAt: `${occurredOn}T23:00:00Z`, ...rest } as ConsumptionRecord;
}

const none: SummaryIndicators = {
  completed: 0, dropped: 0, rated: 0, watchedMinutes: 0, playedMinutes: 0, pagesRead: 0, episodes: 0, averageRating: null, completionRate: null,
};

/** The spec's December example: a film, 6 episodes, a session, 24 pages, one completed and one dropped cycle. */
function december(): LibrarySummary {
  const anime = inProgress(1, 'Frieren');
  return {
    period: 'MONTH', from: '2026-12-01', to: '2026-12-20', inProgress: 1, backlog: 3,
    indicators: { completed: 1, dropped: 1, rated: 1, watchedMinutes: 264, playedMinutes: 135, pagesRead: 24, episodes: 6, averageRating: 8, completionRate: 50 },
    previous: { from: '2026-11-01', to: '2026-11-20', indicators: { ...none, episodes: 8, watchedMinutes: 192 } },
    timeline: Array.from({ length: 20 }, (_, i) => ({
      start: `2026-12-${String(i + 1).padStart(2, '0')}`, completed: i === 9 ? 1 : 0, watchedMinutes: 0, playedMinutes: 0, pagesRead: 0, episodes: 0,
    })),
    completedByType: [{ type: 'MOVIE', count: 1 }],
    ratings: [{ rating: 8, type: 'MOVIE', count: 1 }],
    continueItems: [{ entry: anime, upcomingEpisode: null, upcomingOn: null, lastSession: null }],
    upcoming: [{ entryId: 2, item: item(102, 'MOVIE', 'Duna: Messias'), date: '2026-12-24', episode: null }],
    activity: [
      { entryId: 1, item: anime.item, record: record(11, 'EPISODE', '2026-12-19', { season: 1, episode: 5 }) },
      { entryId: 1, item: anime.item, record: record(10, 'EPISODE', '2026-12-19', { season: 1, episode: 4 }) },
    ],
    genres: [
      { genre: 'SCIENCE_FICTION', label: 'Ficção científica', entries: 3 }, { genre: 'DRAMA', label: 'Drama', entries: 2 },
      { genre: 'FANTASY', label: 'Fantasia', entries: 2 }, { genre: 'RPG', label: 'RPG', entries: 1 },
      { genre: 'ACTION', label: 'Ação', entries: 1 }, { genre: 'ANIMATION', label: 'Animação', entries: 1 },
      { genre: 'OTHER', label: 'Outros', entries: 1 },
    ],
    backlogTimeline: Array.from({ length: 20 }, (_, i) => ({ start: `2026-12-${String(i + 1).padStart(2, '0')}`, planned: i < 4 ? 2 : 3 })),
    revisited: [
      { entryId: 4, item: item(104, 'MOVIE', 'Duna: Parte 2'), cycles: 3 },
      { entryId: 5, item: item(105, 'ANIME', 'Frieren — 1ª temporada'), cycles: 2 },
    ],
  };
}

const blank: LibrarySummary = {
  ...december(), inProgress: 0, backlog: 0, indicators: none, previous: null, completedByType: [], ratings: [],
  continueItems: [], upcoming: [], activity: [], genres: [], revisited: [],
  timeline: december().timeline.map(point => ({ ...point, completed: 0 })),
  backlogTimeline: december().backlogTimeline.map(point => ({ ...point, planned: 0 })),
};

const summaryCalls = () => get.mock.calls.filter(([url]) => url === '/entertainment/summary');

function Location() {
  return <output aria-label="URL">{useLocation().search}</output>;
}

const renderSummary = (route = '/entertainment') => renderWork(<><EntertainmentSummaryPage /><Location /><Toaster /></>, route);

beforeEach(() => {
  vi.clearAllMocks();
  get.mockImplementation(async (url) => {
    if (url === '/entertainment/summary') return { data: december() };
    throw new Error(`unexpected GET ${url}`);
  });
});

describe('Resumo helpers', () => {
  it('formats the indicators and the comparison like the prototype', () => {
    expect(formatKpi('time', 264)).toBe('4 h 24 min');
    expect(formatKpi('time', 135)).toBe('2 h 15 min');
    expect(formatKpi('decimal', 8)).toBe('8,0');
    expect(formatKpi('percent', 50)).toBe('50%');
    expect(formatKpi('decimal', null)).toBe('—');
    expect(formatDelta('time', -105)).toBe('−1 h 45 min');
    expect(formatDelta('percent', 17)).toBe('+17 p.p.');
    expect(periodLabel({ period: 'MONTH', to: '2026-12-20' })).toBe('dezembro de 2026');
    expect(inPeriod({ period: 'YEAR', to: '2026-12-20' })).toBe('em 2026');
    expect(inPeriod({ period: 'ALL', to: '2026-12-20' })).toBe('no histórico');
    expect(previousLabel({ from: '2026-11-01', to: '2026-11-07' }, 'MONTH')).toBe('1 a 7 de novembro');
    expect(previousLabel({ from: '2025-01-01', to: '2025-12-07' }, 'YEAR')).toBe('2025 até 7 dez');
  });

  it('counts down to releases and names the days of the activity', () => {
    expect(countdownLabel('2026-12-21', '2026-12-20')).toBe('amanhã');
    expect(countdownLabel('2027-02-18', '2026-12-20')).toBe('em 2 meses');
    expect(upcomingGroup('2026-12-25', '2026-12-20')).toBe('Esta semana');
    expect(upcomingGroup('2026-12-30', '2026-12-20')).toBe('Este mês');
    expect(upcomingGroup('2027-01-02', '2026-12-20')).toBe('Depois');
    expect(dayHeading('2026-12-19', '2026-12-20')).toBe('Ontem');
    expect(dayHeading('2026-12-05', '2026-12-07')).toBe('Sábado, 5 dez');
  });

  it('folds the episodes of one day and season into a single event', () => {
    const anime = item(101, 'ANIME', 'Frieren');
    const activity: SummaryActivity[] = [
      { entryId: 1, item: anime, record: record(3, 'EPISODE', '2026-12-19', { season: 1, episode: 5 }) },
      { entryId: 1, item: anime, record: record(2, 'EPISODE', '2026-12-19', { season: 1, episode: 4 }) },
      { entryId: 1, item: anime, record: record(1, 'EPISODE', '2026-12-18', { season: 1, episode: 3 }) },
    ];
    const events = activityEvents(activity, 4);
    expect(events.map(e => [e.text, e.count])).toEqual([['Episódios 4 e 5', 2], ['Episódio 3', 1]]);
    expect(activityEvents(activity, 1)).toHaveLength(1);
  });
});

describe('EntertainmentSummaryPage', () => {
  it('shows the December example with its comparison, charts and feeds', async () => {
    renderSummary();
    const indicators = await screen.findByRole('region', { name: 'Indicadores' });
    for (const text of ['4 h 24 min', '2 h 15 min', '24', '6', '8,0', '50%']) {
      expect(within(indicators).getAllByText(text, { selector: '.sr-only' }).length).toBeGreaterThan(0);
    }
    expect(within(indicators).getByText('1 de 2 ciclos encerrados')).toBeInTheDocument();
    expect(within(indicators).getByText('vs. 1 a 20 de novembro: 3 h 12 min')).toBeInTheDocument();
    expect(screen.getByText('Dezembro de 2026')).toBeInTheDocument();

    const continueRow = screen.getByRole('region', { name: 'Continue de onde parou' });
    expect(within(continueRow).getByRole('link', { name: 'Frieren' })).toHaveAttribute('href', '/entertainment/library/1');
    expect(within(continueRow).getByRole('button', { name: 'Marcar ep. 6' })).toBeEnabled();

    expect(screen.getByRole('img', { name: /Concluídas em dezembro de 2026: 1 no total; 1 em 10 de dezembro/ })).toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Concluídas por tipo de mídia: Filmes 1' })).toBeInTheDocument();
    expect(screen.getByText('Nota média 8,0')).toBeInTheDocument();
    expect(screen.getByText('1 item concluído em dezembro de 2026 com nota')).toBeInTheDocument();

    const upcoming = screen.getByRole('region', { name: 'Próximos lançamentos da sua lista' });
    expect(within(upcoming).getByRole('link', { name: 'Ver calendário' })).toHaveAttribute('href', '/entertainment/releases?origem=minha-lista');
    expect(within(upcoming).getByText('Esta semana')).toBeInTheDocument();
    expect(within(upcoming).getByText('em 4 dias')).toBeInTheDocument();
    const activity = screen.getByRole('region', { name: 'Atividade recente' });
    expect(within(activity).getByText('Ontem')).toBeInTheDocument();
    expect(within(activity).getByText('Episódios 4 e 5')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Escolher o que consumir' })).toBeEnabled();
  });

  it('shows the backlog evolution, the six most consumed genres and the most revisited entries', async () => {
    renderSummary();
    const backlog = await screen.findByRole('region', { name: 'Evolução do backlog' });
    expect(within(backlog).getByRole('img', { name: /^Itens em Quero consumir em dezembro de 2026: 3 agora; 1 de dezembro: 2, / }))
      .toBeInTheDocument();
    expect(within(backlog).getByText('3 agora')).toBeInTheDocument();
    expect(within(backlog).getByText('itens planejados')).toBeInTheDocument();

    const genres = within(screen.getByRole('region', { name: 'Gêneros mais consumidos' }))
      .getByRole('list', { name: 'Gêneros mais consumidos em dezembro de 2026, em obras' });
    expect(within(genres).getAllByRole('listitem').map(li => li.textContent))
      .toEqual(['Ficção científica3 obras', 'Drama2 obras', 'Fantasia2 obras', 'RPG1 obra', 'Ação1 obra', 'Animação1 obra']);
    expect(within(genres).queryByText('Outros')).not.toBeInTheDocument();

    const revisited = screen.getByRole('region', { name: 'Mais revisitadas' });
    expect(within(revisited).getByRole('link', { name: '1º, Duna: Parte 2, 3 ciclos' })).toHaveAttribute('href', '/entertainment/library/4');
    expect(within(revisited).getByRole('link', { name: '2º, Frieren — 1ª temporada, 2 ciclos' })).toHaveAttribute('href', '/entertainment/library/5');
    expect(within(revisited).getByText('Revisitar é abrir um novo ciclo de algo que você já concluiu.')).toBeInTheDocument();
  });

  it('keeps the period in the URL and asks the API for it', async () => {
    const user = userEvent.setup();
    renderSummary();
    await screen.findByRole('region', { name: 'Indicadores' });
    expect(summaryCalls()[0][1]?.params).toEqual({ period: 'MONTH' });

    await user.click(screen.getByRole('radio', { name: 'Tudo' }));
    expect(screen.getByLabelText('URL')).toHaveTextContent('?periodo=tudo');
    await waitFor(() => expect(summaryCalls().at(-1)?.[1]?.params).toEqual({ period: 'ALL' }));
  });

  it('opens on the year from the URL', async () => {
    renderSummary('/entertainment?periodo=ano');
    await waitFor(() => expect(summaryCalls()[0][1]?.params).toEqual({ period: 'YEAR' }));
  });

  it('refreshes the summary after a quick action', async () => {
    const user = userEvent.setup();
    post.mockResolvedValue({ data: inProgress(1, 'Frieren', { nextEpisode: { season: 1, episode: 7 } }) });
    renderSummary();
    await user.click(await screen.findByRole('button', { name: 'Marcar ep. 6' }));

    expect(post).toHaveBeenCalledWith('/entertainment/library/1/episodes', { episodes: [{ season: 1, episode: 6 }] });
    await waitFor(() => expect(summaryCalls()).toHaveLength(2));
  });

  it('invites to search when the library is blank', async () => {
    get.mockResolvedValue({ data: blank });
    renderSummary();
    expect(await screen.findByText('Seu Lazer ainda está vazio')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
  });

  it('shows the empty state of each chart when nothing closed in the period', async () => {
    get.mockResolvedValue({ data: { ...blank, inProgress: 1, continueItems: december().continueItems } });
    renderSummary();
    expect(await screen.findAllByText('Nenhuma obra concluída em dezembro de 2026.')).toHaveLength(2);
    expect(screen.getByText('Nenhuma nota dada às obras concluídas em dezembro de 2026.')).toBeInTheDocument();
    expect(screen.getByText('Nada com data marcada na sua lista por enquanto.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum registro ainda.')).toBeInTheDocument();
    expect(screen.getByText('Nenhum item em Quero consumir em dezembro de 2026.')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma obra consumida em dezembro de 2026.')).toBeInTheDocument();
    expect(screen.getByText('Nenhuma obra revisitada em dezembro de 2026.')).toBeInTheDocument();
  });

  it('offers a retry when the summary fails', async () => {
    const user = userEvent.setup();
    get.mockRejectedValueOnce(new AxiosError('down', '503', undefined, undefined, {
      status: 503, statusText: 'down', headers: {}, config: { headers: new AxiosHeaders() }, data: {},
    }));
    renderSummary();
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar o resumo');

    await user.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('region', { name: 'Indicadores' })).toBeInTheDocument();
  });
});
