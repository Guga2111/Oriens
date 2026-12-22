import { addDays, endOfMonth, format, startOfMonth } from 'date-fns';
import { productDate } from '@/lib/product-time';
import type { ConsumptionStatus, LibraryEntry, MediaType } from '@/types/entertainment';

export const MEDIA_TYPES: readonly MediaType[] = ['MOVIE', 'SERIES', 'ANIME', 'GAME', 'BOOK'];
export const STATUSES: readonly ConsumptionStatus[] = ['PLANNED', 'IN_PROGRESS', 'COMPLETED', 'DROPPED'];

export const MEDIA_TYPE_LABEL: Record<MediaType, { label: string; plural: string }> = {
  MOVIE: { label: 'Filme', plural: 'Filmes' },
  SERIES: { label: 'Série', plural: 'Séries' },
  ANIME: { label: 'Anime', plural: 'Animes' },
  GAME: { label: 'Jogo', plural: 'Jogos' },
  BOOK: { label: 'Livro', plural: 'Livros' },
};

const WATCH = { PLANNED: 'Quero assistir', IN_PROGRESS: 'Assistindo', COMPLETED: 'Assistido', DROPPED: 'Abandonado' } as const;
const STATUS_BY_TYPE: Record<MediaType, Record<ConsumptionStatus, string>> = {
  MOVIE: WATCH, SERIES: WATCH, ANIME: WATCH,
  GAME: { PLANNED: 'Quero jogar', IN_PROGRESS: 'Jogando', COMPLETED: 'Zerado', DROPPED: 'Abandonado' },
  BOOK: { PLANNED: 'Quero ler', IN_PROGRESS: 'Lendo', COMPLETED: 'Lido', DROPPED: 'Abandonado' },
};
const STATUS_GENERIC: Record<ConsumptionStatus, string> = {
  PLANNED: 'Quero consumir', IN_PROGRESS: 'Em andamento', COMPLETED: 'Concluído', DROPPED: 'Abandonado',
};

/** The state in the words of the type (Quero ler, Zerado…); without a type, the generic word. */
export function statusLabel(status: ConsumptionStatus, type?: MediaType | null) {
  return type ? STATUS_BY_TYPE[type][status] : STATUS_GENERIC[status];
}

export const isEpisodic = (type: MediaType) => type === 'SERIES' || type === 'ANIME';

/** The item page of an entry (detail, task #230). */
export const entryPath = (entry: Pick<LibraryEntry, 'id'>) => `/entertainment/library/${entry.id}`;

/** 135 → “2 h 15 min”; hours never become a percentage. */
export function formatMinutes(minutes: number | null | undefined) {
  if (minutes == null) return '—';
  const hours = Math.floor(minutes / 60);
  const rest = minutes % 60;
  if (!hours) return `${rest} min`;
  return rest ? `${hours} h ${rest} min` : `${hours} h`;
}

const MONTHS = ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'];

/** An instant or a calendar day as “7 dez”, in the product's calendar. */
export function shortDate(value: string) {
  const day = value.length === 10 ? value : new Intl.DateTimeFormat('en-CA', {
    timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit',
  }).format(new Date(value));
  const [, month, date] = day.split('-').map(Number);
  return `${date} ${MONTHS[month - 1]}`;
}

export interface EntryProgress {
  /** Percentage for the progress bar; null when the type has none (games). */
  percent: number | null;
  /** The compact figure: 5/10, 24%, 2 h 15 min or Assistido. */
  text: string;
  /** The same figure in words, for screen readers. */
  label: string;
}

export function entryProgress(entry: LibraryEntry): EntryProgress {
  const p = entry.progress;
  switch (entry.item.type) {
    case 'SERIES': case 'ANIME': {
      const seen = p.watchedEpisodes ?? 0;
      const total = p.totalEpisodes ?? 0;
      return { percent: total ? Math.round((seen / total) * 100) : 0, text: `${seen}/${total}`, label: `${seen} de ${total} episódios` };
    }
    case 'GAME':
      return { percent: null, text: formatMinutes(p.minutesPlayed ?? 0), label: `${formatMinutes(p.minutesPlayed ?? 0)} jogadas` };
    case 'BOOK': {
      const page = p.currentPage ?? 0;
      if (!p.totalPages) return { percent: null, text: `Página ${page}`, label: `Página ${page}` };
      const percent = p.percent ?? 0;
      return { percent, text: `${page}/${p.totalPages}`, label: `Página ${page} de ${p.totalPages}, ${percent}%` };
    }
    default:
      return p.watched
        ? { percent: 100, text: 'Assistido', label: 'Assistido' }
        : { percent: 0, text: 'Não assistido', label: 'Não assistido' };
  }
}

/** The state as shown: Aguardando lançamento wins over Assistindo when every released episode was watched. */
export function entryStatusLabel(entry: LibraryEntry) {
  return entry.awaitingRelease ? 'Aguardando lançamento' : statusLabel(entry.status, entry.item.type);
}

export type QuickAction = 'next-episode' | 'session' | 'page' | 'watched';

/** The one-tap action of an entry still planned or in progress, if any. */
export function quickActionOf(entry: LibraryEntry): QuickAction | null {
  if (entry.status !== 'PLANNED' && entry.status !== 'IN_PROGRESS') return null;
  switch (entry.item.type) {
    case 'SERIES': case 'ANIME': return entry.nextEpisode && !entry.awaitingRelease ? 'next-episode' : null;
    case 'GAME': return 'session';
    case 'BOOK': return 'page';
    default: return 'watched';
  }
}

/** A personal rating belongs to a cycle, so it needs one that has started. */
export const canRate = (entry: LibraryEntry) => entry.status !== 'PLANNED' && entry.cycle != null;

/* ---------- Minha lista: filters and ordering in the URL ---------- */

export type LibrarySort = 'ACTIVITY' | 'ADDED' | 'TITLE' | 'RELEASE' | 'RATING' | 'EXTERNAL_RATING' | 'PROGRESS';
export type SortDirection = 'ASC' | 'DESC';
export type LibraryView = 'table' | 'grid';
export type DatePeriod = 'any' | 'month' | 'year';
export type ActivityWindow = 'any' | '7' | '30' | '90';

export const LIBRARY_SORTS: readonly { field: LibrarySort; label: string; firstDirection: SortDirection }[] = [
  { field: 'ACTIVITY', label: 'Última atividade', firstDirection: 'DESC' },
  { field: 'ADDED', label: 'Data de adição', firstDirection: 'DESC' },
  { field: 'TITLE', label: 'Título', firstDirection: 'ASC' },
  { field: 'RELEASE', label: 'Data de lançamento', firstDirection: 'DESC' },
  { field: 'RATING', label: 'Nota pessoal', firstDirection: 'DESC' },
  { field: 'EXTERNAL_RATING', label: 'Nota externa', firstDirection: 'DESC' },
  { field: 'PROGRESS', label: 'Progresso', firstDirection: 'DESC' },
];
export const DATE_PERIODS: readonly [DatePeriod, string][] = [['any', 'Qualquer data'], ['month', 'Este mês'], ['year', 'Este ano']];
export const ACTIVITY_WINDOWS: readonly [ActivityWindow, string][] = [
  ['any', 'Qualquer data'], ['7', 'Últimos 7 dias'], ['30', 'Últimos 30 dias'], ['90', 'Últimos 3 meses'],
];
export const RATING_RANGE: readonly [number, number] = [1, 10];

export interface LibraryFilters {
  types: MediaType[];
  statuses: ConsumptionStatus[];
  favorite: boolean;
  pinned: boolean;
  rating: [number, number];
  activity: ActivityWindow;
  started: DatePeriod;
  finished: DatePeriod;
  /** One of the account's collections, or any. */
  collection: number | null;
}

export interface LibraryState {
  filters: LibraryFilters;
  query: string;
  sortBy: LibrarySort;
  direction: SortDirection;
  view: LibraryView;
}

export const NO_LIBRARY_FILTERS: LibraryFilters = {
  types: [], statuses: [], favorite: false, pinned: false, rating: [...RATING_RANGE], activity: 'any', started: 'any', finished: 'any',
  collection: null,
};

export const oneOf = <T extends string>(values: readonly T[], value: string | null, fallback: T): T =>
  values.find(item => item === value) ?? fallback;
export const unique = <T extends string>(values: readonly T[], raw: string[]) => values.filter(value => raw.includes(value));

export const SEARCH_MIN_LENGTH = 2;
export const SEARCH_MAX_LENGTH = 100;
export const SEARCH_DEBOUNCE_MS = 400;

/** The term as the API reads it: trimmed, with spaces collapsed. */
export const searchTerm = (raw: string) => raw.trim().replace(/\s+/g, ' ');

/** The types chosen in Buscar's filter; unknown values are dropped. */
export const searchTypesFromParams = (params: URLSearchParams) => unique(MEDIA_TYPES, params.getAll('type'));

/** Reads Minha lista from the URL; anything unknown falls back to the default, so a stale link still opens. */
export function libraryStateFromParams(params: URLSearchParams): LibraryState {
  const [low, high] = (params.get('rating') ?? '').split('-').map(Number);
  const rating: [number, number] = Number.isInteger(low) && Number.isInteger(high) && RATING_RANGE[0] <= low && low <= high && high <= RATING_RANGE[1]
    ? [low, high] : [...RATING_RANGE];
  const periods = DATE_PERIODS.map(([value]) => value);
  const collection = Number(params.get('collection'));
  return {
    filters: {
      types: unique(MEDIA_TYPES, params.getAll('type')),
      statuses: unique(STATUSES, params.getAll('status')),
      favorite: params.get('favorite') === '1',
      pinned: params.get('pinned') === '1',
      rating,
      activity: oneOf(ACTIVITY_WINDOWS.map(([value]) => value), params.get('activity'), 'any'),
      started: oneOf(periods, params.get('started'), 'any'),
      finished: oneOf(periods, params.get('finished'), 'any'),
      collection: Number.isSafeInteger(collection) && collection > 0 ? collection : null,
    },
    query: (params.get('q') ?? '').trim(),
    sortBy: oneOf(LIBRARY_SORTS.map(sort => sort.field), params.get('sort'), 'ACTIVITY'),
    direction: oneOf(['ASC', 'DESC'] as const, params.get('direction'), 'DESC'),
    view: params.get('view') === 'grid' ? 'grid' : 'table',
  };
}

/** Writes only what differs from the default list. */
export function libraryStateToParams(state: LibraryState) {
  const params = new URLSearchParams();
  const f = state.filters;
  f.types.forEach(type => params.append('type', type));
  f.statuses.forEach(status => params.append('status', status));
  if (f.favorite) params.set('favorite', '1');
  if (f.pinned) params.set('pinned', '1');
  if (ratingActive(f)) params.set('rating', `${f.rating[0]}-${f.rating[1]}`);
  if (f.activity !== 'any') params.set('activity', f.activity);
  if (f.started !== 'any') params.set('started', f.started);
  if (f.finished !== 'any') params.set('finished', f.finished);
  if (f.collection != null) params.set('collection', String(f.collection));
  if (state.query) params.set('q', state.query);
  if (state.sortBy !== 'ACTIVITY') params.set('sort', state.sortBy);
  if (state.direction !== 'DESC') params.set('direction', state.direction);
  if (state.view !== 'table') params.set('view', state.view);
  return params;
}

const ratingActive = (f: LibraryFilters) => f.rating[0] !== RATING_RANGE[0] || f.rating[1] !== RATING_RANGE[1];

export function activeLibraryFilterCount(f: LibraryFilters) {
  return f.types.length + f.statuses.length + Number(f.favorite) + Number(f.pinned) + Number(ratingActive(f))
    + [f.activity, f.started, f.finished].filter(value => value !== 'any').length + Number(f.collection != null);
}

function periodRange(period: DatePeriod, today: string): [string, string] | null {
  const day = productDate(today);
  if (period === 'month') return [format(startOfMonth(day), 'yyyy-MM-dd'), format(endOfMonth(day), 'yyyy-MM-dd')];
  if (period === 'year') return [`${today.slice(0, 4)}-01-01`, `${today.slice(0, 4)}-12-31`];
  return null;
}

/**
 * The API query of Minha lista, with the periods resolved on the product's today: “Este mês” covers the whole month,
 * and the last 7 days include today.
 */
export function libraryApiParams(state: Pick<LibraryState, 'filters' | 'query' | 'sortBy' | 'direction'>, today: string) {
  const params = new URLSearchParams();
  const f = state.filters;
  f.types.forEach(type => params.append('type', type));
  f.statuses.forEach(status => params.append('status', status));
  if (f.favorite) params.set('favorite', 'true');
  if (f.pinned) params.set('pinned', 'true');
  if (ratingActive(f)) {
    params.set('ratingMin', String(f.rating[0]));
    params.set('ratingMax', String(f.rating[1]));
  }
  const started = periodRange(f.started, today);
  if (started) { params.set('startedFrom', started[0]); params.set('startedTo', started[1]); }
  const finished = periodRange(f.finished, today);
  if (finished) { params.set('finishedFrom', finished[0]); params.set('finishedTo', finished[1]); }
  if (f.activity !== 'any') params.set('activeSince', format(addDays(productDate(today), 1 - Number(f.activity)), 'yyyy-MM-dd'));
  if (f.collection != null) params.set('collection', String(f.collection));
  if (state.query) params.set('q', state.query);
  params.set('sort', state.sortBy);
  params.set('direction', state.direction);
  return params;
}

/* ---------- Quick action forms ---------- */

export const SESSION_MINUTES_MAX = 10_080;

/** Minutes of a game session: a whole number from 1 to 10080, as the API accepts. */
export function sessionMinutesError(value: string) {
  const minutes = Number(value);
  return /^\d+$/.test(value.trim()) && minutes >= 1 && minutes <= SESSION_MINUTES_MAX ? null : `Informe de 1 a ${SESSION_MINUTES_MAX} minutos.`;
}

/** The new current page goes past the current one and, when the edition is known, up to its last page. */
export function pageError(value: string, current: number, total: number | null | undefined) {
  const page = Number(value);
  if (!/^\d+$/.test(value.trim())) return 'Informe a página atual.';
  if (page <= current) return `Informe uma página depois da ${current}.`;
  if (total && page > total) return `A edição tem ${total} páginas.`;
  return null;
}
