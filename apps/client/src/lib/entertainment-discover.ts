import { MEDIA_TYPES, unique } from '@/lib/entertainment';
import { ratingSource } from '@/lib/entertainment-item';
import type { AgeRating, DiscoverCapabilities, DiscoverOrder, GamePlatform, MediaGenre, MediaType } from '@/types/entertainment';

export type Decade = 'DECADE_2020' | 'DECADE_2010' | 'DECADE_2000' | 'DECADE_1990' | 'EARLIER';
type Direction = 'ASC' | 'DESC';

/** The Descobrir filters as Buscar keeps them in the URL; the panel only shows what the type's source discovers by. */
export type DiscoverFilters = {
  type: MediaType;
  genres: MediaGenre[];
  decade: Decade | null;
  ageRatings: AgeRating[];
  platforms: GamePlatform[];
  rating: [number, number];
  runtime: [number, number];
  /** Null follows the source's default order. */
  order: DiscoverOrder | null;
  direction: Direction;
};

export const DISCOVER_RATING_RANGE: readonly [number, number] = [0, 10];
export const DISCOVER_RATING_STEP = 0.5;
export const DISCOVER_RUNTIME_RANGE: readonly [number, number] = [0, 240];
export const DISCOVER_RUNTIME_STEP = 10;

export const DECADES: readonly (readonly [Decade, string])[] = [
  ['DECADE_2020', 'Anos 2020'], ['DECADE_2010', 'Anos 2010'], ['DECADE_2000', 'Anos 2000'], ['DECADE_1990', 'Anos 1990'],
  ['EARLIER', 'Anterior'],
];
export const AGE_RATING_LABEL: Record<AgeRating, string> = { L: 'L', AGE_10: '10', AGE_12: '12', AGE_14: '14', AGE_16: '16', AGE_18: '18' };
export const PLATFORM_LABEL: Record<GamePlatform, string> = {
  PC: 'PC', PLAYSTATION_5: 'PlayStation 5', XBOX_SERIES: 'Xbox Series', NINTENDO_SWITCH_2: 'Nintendo Switch 2',
};
const AGE_RATINGS = Object.keys(AGE_RATING_LABEL) as AgeRating[];
const PLATFORMS = Object.keys(PLATFORM_LABEL) as GamePlatform[];
const ORDERS: readonly DiscoverOrder[] = ['POPULARITY', 'RATING', 'RELEASE', 'TITLE', 'RELEVANCE'];

/** What each source discovers by, under Fonte in the panel. */
export const DISCOVER_NOTE: Record<MediaType, string> = {
  MOVIE: 'Filtros do TMDB.',
  SERIES: 'Filtros do TMDB. Classificação indicativa não se aplica.',
  ANIME: 'Séries do TMDB no recorte de animes.',
  GAME: 'Filtros do IGDB. Classificação indicativa e duração não se aplicam.',
  BOOK: 'O Google Books só filtra por assunto e ordena por relevância ou novidade. Nota e duração somem.',
};

export const NO_DISCOVER_FILTERS: DiscoverFilters = {
  type: 'MOVIE', genres: [], decade: null, ageRatings: [], platforms: [], rating: [...DISCOVER_RATING_RANGE],
  runtime: [...DISCOVER_RUNTIME_RANGE], order: null, direction: 'DESC',
};

const DISCOVER_PARAMS = ['discover', 'dtype', 'genre', 'decade', 'age', 'platform', 'rating', 'runtime', 'order', 'dir'];

/** "6.5-10" within the range and on its step, else the whole range. */
function range(raw: string | null, [min, max]: readonly [number, number], step: number): [number, number] {
  const [low, high] = (raw ?? '').split('-').map(Number);
  const valid = (value: number) => Number.isFinite(value) && value >= min && value <= max && Number.isInteger(value / step);
  return raw && valid(low) && valid(high) && low <= high ? [low, high] : [min, max];
}

const isFull = (value: readonly [number, number], full: readonly [number, number]) => value[0] === full[0] && value[1] === full[1];

/** Whether Descobrir is on and its filters; unknown values are dropped. */
export function discoverFromParams(params: URLSearchParams): { open: boolean; filters: DiscoverFilters } {
  const [type = NO_DISCOVER_FILTERS.type] = unique(MEDIA_TYPES, params.getAll('dtype'));
  const [decade = null] = unique(DECADES.map(([value]) => value), params.getAll('decade'));
  const [order = null] = unique(ORDERS, params.getAll('order'));
  return {
    open: params.get('discover') === '1',
    filters: {
      type,
      genres: [...new Set(params.getAll('genre'))].filter(value => /^[A-Z_]{1,40}$/.test(value)) as MediaGenre[],
      decade,
      ageRatings: unique(AGE_RATINGS, params.getAll('age')),
      platforms: unique(PLATFORMS, params.getAll('platform')),
      rating: range(params.get('rating'), DISCOVER_RATING_RANGE, DISCOVER_RATING_STEP),
      runtime: range(params.get('runtime'), DISCOVER_RUNTIME_RANGE, DISCOVER_RUNTIME_STEP),
      order,
      direction: params.get('dir') === 'asc' ? 'ASC' : 'DESC',
    },
  };
}

/** Buscar's URL with Descobrir replaced; the term and the search types stay. Defaults are left out. */
export function discoverToParams(current: URLSearchParams, filters: DiscoverFilters, open: boolean): URLSearchParams {
  const next = new URLSearchParams(current);
  DISCOVER_PARAMS.forEach(name => next.delete(name));
  if (open) next.set('discover', '1');
  if (filters.type !== NO_DISCOVER_FILTERS.type) next.set('dtype', filters.type);
  filters.genres.forEach(genre => next.append('genre', genre));
  if (filters.decade) next.set('decade', filters.decade);
  filters.ageRatings.forEach(rating => next.append('age', rating));
  filters.platforms.forEach(platform => next.append('platform', platform));
  if (!isFull(filters.rating, DISCOVER_RATING_RANGE)) next.set('rating', filters.rating.join('-'));
  if (!isFull(filters.runtime, DISCOVER_RUNTIME_RANGE)) next.set('runtime', filters.runtime.join('-'));
  if (filters.order) next.set('order', filters.order);
  if (filters.direction === 'ASC') next.set('dir', 'asc');
  return next;
}

/**
 * The filters the type's source takes, the others dropped: a genre it does not offer, a second subject on Google
 * Books, a slider it lacks. Without capabilities (the source is unavailable) only the type stays.
 */
export function fitDiscover(filters: DiscoverFilters, can: DiscoverCapabilities | null): DiscoverFilters {
  if (!can) return { ...NO_DISCOVER_FILTERS, type: filters.type };
  const genres = filters.genres.filter(genre => can.genres.some(offered => offered.id === genre));
  return {
    type: filters.type,
    genres: can.singleGenre ? genres.slice(0, 1) : genres,
    decade: can.decades ? filters.decade : null,
    ageRatings: filters.ageRatings.filter(rating => can.ageRatings.includes(rating)),
    platforms: filters.platforms.filter(platform => can.platforms.includes(platform)),
    rating: can.rating ? filters.rating : [...DISCOVER_RATING_RANGE],
    runtime: can.runtime ? filters.runtime : [...DISCOVER_RUNTIME_RANGE],
    order: filters.order && can.orders.includes(filters.order) ? filters.order : null,
    direction: can.direction ? filters.direction : 'DESC',
  };
}

/** Filters that narrow the results: each genre, decade, age rating and platform, and each slider off its full range. */
export function activeDiscoverCount(filters: DiscoverFilters) {
  return filters.genres.length + Number(filters.decade !== null) + filters.ageRatings.length + filters.platforms.length
    + Number(!isFull(filters.rating, DISCOVER_RATING_RANGE)) + Number(!isFull(filters.runtime, DISCOVER_RUNTIME_RANGE));
}

/** The API query of fitted filters; a slider at an end of its range does not bound it. */
export function discoverApiParams(filters: DiscoverFilters): URLSearchParams {
  const params = new URLSearchParams({ type: filters.type });
  filters.genres.forEach(genre => params.append('genre', genre));
  if (filters.decade) params.set('decade', filters.decade);
  filters.ageRatings.forEach(rating => params.append('ageRating', rating));
  filters.platforms.forEach(platform => params.append('platform', platform));
  if (filters.rating[0] > DISCOVER_RATING_RANGE[0]) params.set('ratingMin', String(filters.rating[0]));
  if (filters.rating[1] < DISCOVER_RATING_RANGE[1]) params.set('ratingMax', String(filters.rating[1]));
  if (filters.runtime[0] > DISCOVER_RUNTIME_RANGE[0]) params.set('runtimeMin', String(filters.runtime[0]));
  if (filters.runtime[1] < DISCOVER_RUNTIME_RANGE[1]) params.set('runtimeMax', String(filters.runtime[1]));
  if (filters.order) params.set('order', filters.order);
  if (filters.direction === 'ASC') params.set('direction', 'ASC');
  return params;
}

/** The order as the panel names it: the rating carries its source (Nota TMDB); newest books are Mais recentes. */
export function discoverOrderLabel(order: DiscoverOrder, type: MediaType) {
  switch (order) {
    case 'POPULARITY': return 'Popularidade';
    case 'RATING': return `Nota ${ratingSource(type)}`;
    case 'RELEASE': return type === 'BOOK' ? 'Mais recentes' : 'Lançamento';
    case 'TITLE': return 'Título';
    default: return 'Relevância';
  }
}
