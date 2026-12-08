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
