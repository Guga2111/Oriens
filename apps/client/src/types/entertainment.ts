import type { Schema } from '@/api/schema';

export type LibraryItem = Schema<'EntertainmentLibraryItem'>;
export type LibraryProgress = Schema<'EntertainmentProgress'>;
export type LibraryCycle = Schema<'EntertainmentConsumptionCycle'>;
export type EpisodeRef = Schema<'EpisodeRef'>;

/** A library entry with its nested records as the API always sends them; cycle and next episode may be null. */
export type LibraryEntry = Omit<Schema<'EntertainmentLibraryEntry'>, 'item' | 'cycle' | 'progress' | 'nextEpisode'> & {
  item: LibraryItem;
  cycle: LibraryCycle | null;
  progress: LibraryProgress;
  nextEpisode: EpisodeRef | null;
};
export type LibraryPage = Omit<Schema<'PageResponseEntertainmentLibraryEntry'>, 'content'> & { content: LibraryEntry[] };
export type SeasonInfo = Schema<'SeasonInfo'>;
/** The full catalog snapshot of an item, with the season structure for the checklist; text fields may be null. */
export type MediaDetail = Omit<Schema<'MediaItemView'>, 'seasons'> & { seasons: SeasonInfo[] };
export type ConsumptionRecord = Schema<'EntertainmentConsumptionRecord'>;
/** The item page: the entry, the snapshot and the latest cycle's records. */
export type LibraryEntryDetail = { entry: LibraryEntry; media: MediaDetail; records: ConsumptionRecord[] };
/** Title, air date and runtime are null when the source does not know them. */
export type GuideEpisode = Schema<'EntertainmentGuideEpisode'>;
export type GuideSeason = { number: number; episodes: GuideEpisode[] };
export type EpisodeGuide = { seasons: GuideSeason[] };
/** Cycle fields the item page edits; an explicit null clears one. */
export type CyclePatch = Partial<{ notes: string | null; startedOn: string | null; finishedOn: string | null; totalPages: number | null }>;
export type MediaType = LibraryItem['type'];
export type ConsumptionStatus = Schema<'EntertainmentLibraryEntry'>['status'];
export type CompletionType = 'MAIN' | 'FULL';
/** One unified search result, in its source's order; `entry` is the account's library entry when it already tracks the item. */
export type SearchItem = {
  ref: { provider: string; externalId: string };
  type: MediaType;
  title: string;
  originalTitle: string | null;
  releaseYear: number | null;
  images: LibraryItem['images'];
  authors: string[];
  /** The item's page at its source (Google Books), or null. */
  sourceUrl: string | null;
  /** The source's score on a 0–10 scale, or null. */
  externalRating: number | null;
  entry: LibraryEntry | null;
};
/** FAILED: the source errored or timed out; UNAVAILABLE: the type has no configured source. */
export type SearchGroup = { type: MediaType; status: 'OK' | 'FAILED' | 'UNAVAILABLE'; message: string | null; items: SearchItem[] };
export type SearchResult = { groups: SearchGroup[] };
