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
export type LibraryEntryDetail = { entry: LibraryEntry };
export type MediaType = LibraryItem['type'];
export type ConsumptionStatus = Schema<'EntertainmentLibraryEntry'>['status'];
export type CompletionType = 'MAIN' | 'FULL';
