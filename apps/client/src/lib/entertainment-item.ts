import { formatMinutes, isEpisodic } from '@/lib/entertainment';
import type {
  ConsumptionRecord, EpisodeGuide, EpisodeRef, LibraryCycle, LibraryEntry, MediaDetail, MediaType, SeasonInfo, TimeToBeat, RelatedWork,
} from '@/types/entertainment';

const MONTHS = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];

/** “2026-02-18” → “18 de fevereiro de 2026”. */
export function longDate(day: string) {
  const [year, month, date] = day.split('-').map(Number);
  return `${date} de ${MONTHS[month - 1]} de ${year}`;
}

/** “2026-11-01” → “01/11/2026”. */
export function numericDate(day: string) {
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
}

/** 8.4 → “8,4” and 9.0 → “9”, as the prototype writes scores. */
export const decimal = (value: number) => value.toLocaleString('pt-BR', { maximumFractionDigits: 1 });

/** The source that rates the item, for the score chip and the facts. */
export function ratingSource(type: MediaType) {
  if (type === 'BOOK') return 'Google Books';
  if (type === 'GAME') return 'IGDB';
  return 'TMDB';
}

const orDash = (value: string | number | null | undefined) => (value == null || value === '' ? '—' : String(value));
const listed = (values: string[] | null | undefined) => orDash(values?.join(', '));

/** The rows of the Ficha card, in the prototype's order; a book names its publisher, kept in `edition`. */
export function factRows(media: MediaDetail): [string, string][] {
  const rows: [string, string][] = [
    ['Título original', orDash(media.originalTitle)],
    ['Lançamento', media.releaseDate ? longDate(media.releaseDate) : orDash(media.releaseYear)],
    ['Gêneros', listed(media.genres)],
    [`Nota ${media.type === 'BOOK' ? 'no ' : ''}${ratingSource(media.type)}`, media.externalRating != null ? decimal(media.externalRating) : '—'],
  ];
  if (media.type === 'MOVIE' && media.runtimeMinutes) rows.push(['Duração', formatMinutes(media.runtimeMinutes)]);
  if (isEpisodic(media.type) && media.runtimeMinutes) rows.push(['Duração média', `${media.runtimeMinutes} min por episódio`]);
  if (media.type === 'GAME' && media.platforms?.length) rows.push(['Plataformas', listed(media.platforms)]);
  if (media.type === 'BOOK') rows.push(
    ['Autoria', listed(media.authors)], ['Páginas', orDash(media.pageCount)], ['Editora', orDash(media.edition)], ['ISBN', orDash(media.isbn)],
  );
  return rows;
}

/** An average time in whole hours from 2 h on, since the source only estimates it. */
const estimated = (minutes: number) => (minutes < 120 ? formatMinutes(minutes) : `${Math.round(minutes / 60)} h`);

/** “30 h na história, 95 h para 100%”, only the part the source knows, or null when it knows neither. */
export function timeToBeatText(time: TimeToBeat | null | undefined) {
  const parts = [];
  if (time?.mainStoryMinutes) parts.push(`${estimated(time.mainStoryMinutes)} na história`);
  if (time?.completionMinutes) parts.push(`${estimated(time.completionMinutes)} para 100%`);
  return parts.length ? parts.join(', ') : null;
}

export interface ChecklistEpisode {
  season: number;
  number: number;
  title: string | null;
  airDate: string | null;
  runtimeMinutes: number | null;
  released: boolean;
  watched: boolean;
}

export interface ChecklistSeason {
  number: number;
  episodes: ChecklistEpisode[];
  watched: number;
  total: number;
}

const key = (season: number, episode: number) => `${season}:${episode}`;

/** The episodes watched in the latest cycle, from its records. */
export function watchedEpisodes(records: ConsumptionRecord[]) {
  return new Set(records.filter(record => record.type === 'EPISODE' && record.season != null && record.episode != null)
    .map(record => key(record.season, record.episode)));
}

/**
 * Released episodes of a snapshot season on `today`, as the API counts them: the released count, plus the next one
 * once its air date is today or past, never above the known count.
 */
export function releasedCount(season: SeasonInfo, today: string) {
  const released = Math.max(0, season.releasedCount ?? 0);
  if (!season.nextEpisodeDate || season.nextEpisodeDate > today) return released;
  const cap = season.episodeCount == null ? released + 1 : Math.max(released, season.episodeCount);
  return Math.min(released + 1, cap);
}

/**
 * The checklist by season. With the source's guide, titles, dates and runtimes come from it; without it (the source
 * did not answer) the snapshot's structure still lists every episode by number, so progress stays editable.
 */
export function checklist(media: MediaDetail, guide: EpisodeGuide | null | undefined, watched: Set<string>, today: string): ChecklistSeason[] {
  const seasons = [...media.seasons].sort((a, b) => a.number - b.number);
  return seasons.map(info => {
    const listed = guide?.seasons.find(season => season.number === info.number)?.episodes;
    const episodes: ChecklistEpisode[] = listed
      ? listed.map(e => ({
        season: info.number, number: e.number, title: e.title ?? null, airDate: e.airDate ?? null,
        runtimeMinutes: e.runtimeMinutes ?? null, released: e.released, watched: watched.has(key(info.number, e.number)),
      }))
      : Array.from({ length: Math.max(info.episodeCount ?? 0, releasedCount(info, today)) }, (_, index) => {
        const number = index + 1;
        return {
          season: info.number, number, title: null, airDate: null, runtimeMinutes: null,
          released: number <= releasedCount(info, today), watched: watched.has(key(info.number, number)),
        };
      });
    return { number: info.number, episodes, watched: episodes.filter(e => e.watched).length, total: episodes.length };
  });
}

const ref = (e: ChecklistEpisode): EpisodeRef => ({ season: e.season, episode: e.number });

/** “Até aqui”: every released episode of the season up to the chosen one that is not watched yet. */
export const upTo = (season: ChecklistSeason, number: number) =>
  season.episodes.filter(e => e.number <= number && e.released && !e.watched).map(ref);

/** “Temporada inteira”: every released episode of the season not watched yet. */
export const wholeSeason = (season: ChecklistSeason) => season.episodes.filter(e => e.released && !e.watched).map(ref);

/**
 * Time left to catch up: the runtime of every pending episode (released, not watched) outside the specials, with the
 * item's average runtime for an episode whose own is unknown. Null when a pending episode has no runtime at all.
 */
export function remainingMinutes(seasons: ChecklistSeason[], averageRuntime: number | null | undefined) {
  let total = 0;
  for (const season of seasons) {
    if (season.number === 0) continue;
    for (const episode of season.episodes) {
      if (episode.watched || !episode.released) continue;
      const runtime = episode.runtimeMinutes ?? averageRuntime;
      if (runtime == null) return null;
      total += runtime;
    }
  }
  return total;
}

/** The season shown first: the one of the next episode, else the last regular season. */
export function initialSeason(seasons: ChecklistSeason[], next: EpisodeRef | null) {
  if (next && seasons.some(season => season.number === next.season)) return next.season;
  const regular = seasons.filter(season => season.number > 0);
  return (regular[regular.length - 1] ?? seasons[seasons.length - 1])?.number ?? null;
}

/** The new-cycle action in the words of the type: Reassistir, Rejogar or Reler. */
export function rewatchVerb(type: MediaType) {
  if (type === 'GAME') return 'Rejogar';
  if (type === 'BOOK') return 'Reler';
  return 'Reassistir';
}

/** A new cycle opens only once the latest one is completed or dropped, as the API requires. */
export const canStartCycle = (entry: LibraryEntry) => entry.cycle?.status === 'COMPLETED' || entry.cycle?.status === 'DROPPED';

/** A cycle opened by Reassistir can be discarded while it is under way; cycle 1 never is. */
export const canDiscardCycle = (entry: LibraryEntry) => entry.cycle != null && entry.cycle.number > 1 && entry.cycle.status === 'IN_PROGRESS';

/**
 * How long a cycle took, for the comparison: the hours played for a game, otherwise the calendar days from start to
 * finish (a movie seen on one day took 1 day). A cycle under way or without dates has no duration.
 */
export function cycleDuration(cycle: LibraryCycle, type: MediaType) {
  if (type === 'GAME') return cycle.minutesPlayed ? formatMinutes(cycle.minutesPlayed) : '—';
  if (!cycle.startedOn || !cycle.finishedOn || (cycle.status !== 'COMPLETED' && cycle.status !== 'DROPPED')) return '—';
  const day = (iso: string) => Date.UTC(Number(iso.slice(0, 4)), Number(iso.slice(5, 7)) - 1, Number(iso.slice(8, 10)));
  const days = Math.round((day(cycle.finishedOn) - day(cycle.startedOn)) / 86_400_000) + 1;
  return days === 1 ? '1 dia' : `${days} dias`;
}

/** The progress of the latest cycle that discarding it would erase, in words; empty when there is none. */
export function cycleProgress(entry: LibraryEntry, records: ConsumptionRecord[]) {
  if (isEpisodic(entry.item.type)) {
    const watched = entry.progress.watchedEpisodes ?? 0;
    if (!watched) return '';
    return watched === 1 ? '1 episódio marcado' : `${watched} episódios marcados`;
  }
  if (entry.item.type === 'BOOK') return entry.progress.currentPage ? `até a página ${entry.progress.currentPage}` : '';
  if (entry.item.type === 'GAME') {
    const sessions = records.filter(record => record.type === 'GAME_SESSION').length;
    if (!sessions) return '';
    return sessions === 1 ? '1 sessão' : `${sessions} sessões`;
  }
  return entry.progress.watched ? 'filme assistido' : '';
}

/** What removing the entry from the list erases; the quotes exist only for books. */
export const removalLoss = (type: MediaType) => (type === 'BOOK'
  ? 'Os ciclos, registros, anotações e citações deste item serão apagados.'
  : 'Os ciclos, registros e anotações deste item serão apagados.');

/** How many quotes a cycle holds, as the entry knows it; only the latest cycle comes with the entry. */
export const cycleQuotes = (entry: LibraryEntry, cycleId = entry.cycle?.id) =>
  (entry.cycle && entry.cycle.id === cycleId ? entry.cycle.quotes : 0);

/** “1 citação”, “3 citações”. */
export const quoteCount = (count: number) => (count === 1 ? '1 citação' : `${count} citações`);

/**
 * What discarding the latest cycle erases for good: its progress, its quotes or both, said in the given tense. Empty
 * when the cycle holds neither, so it can go without a confirmation.
 */
export function discardLoss(progress: string, quotes: number, tense: 'present' | 'future') {
  const [one, many] = tense === 'present' ? ['é', 'são'] : ['será', 'serão'];
  const reading = `O progresso deste ciclo (${progress})`;
  if (!quotes) return progress && `${reading} ${one} apagado`;
  const kept = quotes === 1 ? 'a citação guardada' : `as ${quoteCount(quotes)} guardadas`;
  if (progress) return `${reading} e ${kept} nele ${many} apagados`;
  return `${kept.charAt(0).toUpperCase()}${kept.slice(1)} neste ciclo ${quotes === 1 ? `${one} apagada` : `${many} apagadas`}`;
}

const RELATION_LABEL = {
  PREVIOUS_SEASON: 'Temporada anterior', NEXT_SEASON: 'Próxima temporada', ANIME_MOVIE: 'Mesma franquia', RECOMMENDATION: 'Recomendado pelo TMDB',
} as const;

/** How a work relates to the item; the movies of a franchise count from its first release. */
export function relationLabel(relation: RelatedWork['relation'], position: number) {
  return relation === 'FRANCHISE' ? `Parte ${position}` : RELATION_LABEL[relation];
}
