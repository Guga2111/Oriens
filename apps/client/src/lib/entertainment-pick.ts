import { formatMinutes } from '@/lib/entertainment';
import type { ConsumptionStatus, EpisodeRef, MediaType, PickResult } from '@/types/entertainment';

/** The states the draw offers; the API defaults to both. */
export const PICK_STATUSES: readonly ConsumptionStatus[] = ['PLANNED', 'IN_PROGRESS'];
export const PICK_DURATION = { min: 10, max: 240, step: 5 } as const;
export const PICK_RATING = { min: 0, max: 10, step: 0.5 } as const;
export const PICK_YEAR_MIN = 1950;
/** The genre chips shown before “Mais N”. */
export const PICK_GENRES_SHOWN = 8;
/** The drawn entries the client remembers in the session and sends as `exclude`. */
export const PICK_EXCLUDE_MAX = 20;

export interface PickFilters {
  types: MediaType[];
  statuses: ConsumptionStatus[];
  genres: string[];
  durationOn: boolean;
  maxMinutes: number;
  minRating: number;
  years: [number, number];
  platforms: string[];
  /** One of the account's collections, or any; it combines with every other filter. */
  collection: number | null;
}

/** Every type, planned and in progress, no duration limit, any rating, every year up to next year and every collection. */
export function defaultPickFilters(yearMax: number): PickFilters {
  return { types: [], statuses: [...PICK_STATUSES], genres: [], durationOn: false, maxMinutes: 60, minRating: 0,
    years: [PICK_YEAR_MIN, yearMax], platforms: [], collection: null };
}

/** The filters under “Mais filtros” that differ from the default: rating, years, platform and collection. */
export function morePickFilterCount(f: PickFilters, yearMax: number) {
  return (f.minRating > 0 ? 1 : 0) + (f.years[0] > PICK_YEAR_MIN || f.years[1] < yearMax ? 1 : 0) + (f.platforms.length ? 1 : 0)
    + (f.collection != null ? 1 : 0);
}

export function activePickFilterCount(f: PickFilters, yearMax: number) {
  return (f.types.length ? 1 : 0) + (f.statuses.length < PICK_STATUSES.length ? 1 : 0) + (f.genres.length ? 1 : 0)
    + (f.durationOn ? 1 : 0) + morePickFilterCount(f, yearMax);
}

/** The query of the pool and the draw: only what narrows; the platforms only while games are chosen. */
export function pickApiParams(f: PickFilters, yearMax: number) {
  const params = new URLSearchParams();
  f.types.forEach(type => params.append('type', type));
  f.statuses.forEach(status => params.append('status', status));
  f.genres.forEach(genre => params.append('genre', genre));
  if (f.durationOn) params.set('maxMinutes', String(f.maxMinutes));
  if (f.minRating > 0) params.set('minRating', String(f.minRating));
  if (f.years[0] > PICK_YEAR_MIN) params.set('yearFrom', String(f.years[0]));
  if (f.years[1] < yearMax) params.set('yearTo', String(f.years[1]));
  if (f.types.includes('GAME')) f.platforms.forEach(platform => params.append('platform', platform));
  if (f.collection != null) params.set('collection', String(f.collection));
  return params;
}

/** Adds the value or takes it out. */
export const toggled = <T,>(list: readonly T[], value: T) => (list.includes(value) ? list.filter(v => v !== value) : [...list, value]);

/** The latest drawn entry first, without repeats, up to 20. */
export const remembered = (drawn: readonly number[], id: number) => [id, ...drawn.filter(d => d !== id)].slice(0, PICK_EXCLUDE_MAX);

/** 7.5 → “7,5”. */
export const decimal = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

function episodeLine(episode: EpisodeRef) {
  return `Próximo: ${episode.season > 1 ? `temporada ${episode.season}, ` : ''}episódio ${episode.episode}`;
}

/** Why the drawn entry fits: the movie's runtime, the next episode and its length, or no estimated duration. */
export function pickFitLabel(pick: Pick<PickResult, 'minutes' | 'episode'> & { type: MediaType }) {
  if (pick.minutes == null) return 'Sem duração estimada';
  if (pick.type === 'MOVIE') return formatMinutes(pick.minutes);
  return pick.episode ? `${episodeLine(pick.episode)}, ${pick.minutes} min` : `Episódio de ${pick.minutes} min`;
}
