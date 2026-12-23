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
/** A game's page at a store, as IGDB gives it. */
export type StoreLink = Schema<'EntertainmentStoreLink'>;
/** A game's average times in minutes, from IGDB; each is null when the source does not have it. */
export type TimeToBeat = Schema<'EntertainmentTimeToBeat'>;
/** Where a book can be bought and read at Google; whatever the source does not say is null or empty. */
export type BookOffer = {
  [K in keyof Schema<'EntertainmentBookOffer'>]: K extends 'formats' ? Schema<'EntertainmentBookOffer'>[K] : Schema<'EntertainmentBookOffer'>[K] | null
};
/** The full catalog snapshot of an item, with the season structure for the checklist; text fields may be null. */
export type MediaDetail = Omit<Schema<'MediaItemView'>, 'seasons' | 'stores' | 'timeToBeat' | 'bookOffer'> & {
  seasons: SeasonInfo[];
  stores: StoreLink[];
  timeToBeat: TimeToBeat;
  bookOffer: BookOffer;
};
export type ConsumptionRecord = Schema<'EntertainmentConsumptionRecord'>;
/** The item page: the entry, the snapshot, the latest cycle's records and every cycle, oldest first. */
export type LibraryEntryDetail = { entry: LibraryEntry; media: MediaDetail; records: ConsumptionRecord[]; cycles: LibraryCycle[] };
/** A quote kept in a reading cycle; `version` goes to the If-Match of an edit or a removal. */
export type BookQuote = Omit<Schema<'EntertainmentQuote'>, 'page'> & { page: number | null };
export type BookQuotePage = Omit<LibraryPage, 'content'> & { content: BookQuote[] };
export type BookQuoteInput = { text: string; page: number | null; quotedOn: string };
/** Title, air date and runtime are null when the source does not know them. */
export type GuideEpisode = Schema<'EntertainmentGuideEpisode'>;
export type GuideSeason = { number: number; episodes: GuideEpisode[] };
export type EpisodeGuide = { seasons: GuideSeason[] };
export type WatchOffer = Schema<'EntertainmentWatchOffer'>;
/** Where a title can be watched in Brazil; `url` is the TMDB page with every offer. */
export type WatchProviders = Schema<'EntertainmentWatchProviders'>;
/** Cycle fields the item page edits; an explicit null clears one. */
export type CyclePatch = Partial<{ notes: string | null; startedOn: string | null; finishedOn: string | null; totalPages: number | null }>;
export type MediaType = LibraryItem['type'];
export type ReleaseSource = 'POPULAR' | 'MY_LIST';
export type ReleaseInfo = Required<Pick<Schema<'ReleaseInfo'>, 'date' | 'images' | 'title' | 'type'>> & {
  ref: SearchItem['ref'] | null;
  season: number | null;
  episode: number | null;
};
export type ReleaseEvent = { release: ReleaseInfo; entry: LibraryEntry | null };
export type ReleaseCalendar = { events: ReleaseEvent[]; failedTypes: MediaType[] };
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
/** A work tied to the item by its source; `current` is the item itself, in its place in the franchise. */
export type RelatedWork = Pick<Schema<'EntertainmentRelatedWork'>, 'relation' | 'current'> & { item: SearchItem };
/** A trailer's title and its page on YouTube. */
export type Trailer = Schema<'EntertainmentTrailer'>;
export type RelatedContent = { works: RelatedWork[]; trailers: Trailer[] };
/** FAILED: the source errored or timed out; UNAVAILABLE: the type has no configured source. */
export type SearchGroup = { type: MediaType; status: 'OK' | 'FAILED' | 'UNAVAILABLE'; message: string | null; items: SearchItem[] };
export type SearchResult = { groups: SearchGroup[] };

/* ---------- Descobrir ---------- */
type Capabilities = Schema<'EntertainmentDiscoverCapabilities'>;
export type DiscoverGenre = Required<Schema<'EntertainmentDiscoverGenre'>>;
export type MediaGenre = DiscoverGenre['id'];
export type DiscoverOrder = Capabilities['orders'][number];
export type AgeRating = Capabilities['ageRatings'][number];
export type GamePlatform = Capabilities['platforms'][number];
/** What one type's source discovers by: only these filters appear in the panel. */
export type DiscoverCapabilities = Omit<Capabilities, 'genres'> & { genres: DiscoverGenre[] };
/** `capabilities` is null when the type has no source that discovers it; `message` then says why. */
export type DiscoverSource = { type: MediaType; status: 'OK' | 'UNAVAILABLE'; message: string | null; capabilities: DiscoverCapabilities | null };
export type DiscoverResult = { type: MediaType; page: number; hasMore: boolean; items: SearchItem[] };

/* ---------- Resumo ---------- */
export type SummaryPeriod = 'MONTH' | 'YEAR' | 'ALL';
/** Rating and completion rate are null without closed cycles. */
export type SummaryIndicators = Omit<Schema<'EntertainmentSummaryIndicators'>, 'averageRating' | 'completionRate'> & {
  averageRating: number | null;
  completionRate: number | null;
};
/** A day of the month, a month of the year or a year of the history, from `start`. */
export type SummaryPoint = Schema<'EntertainmentSummaryPoint'>;
export type ContinueItem = {
  entry: LibraryEntry;
  /** The next dated episode of an entry awaiting a release. */
  upcomingEpisode: EpisodeRef | null;
  upcomingOn: string | null;
  lastSession: { minutes: number; platform: string | null; playedOn: string } | null;
};
/** A premiere (no episode) or the next episode of a series in progress. */
export type SummaryUpcoming = { entryId: number; item: LibraryItem; date: string; episode: EpisodeRef | null };
export type SummaryActivity = { entryId: number; item: LibraryItem; record: ConsumptionRecord };
/** Entries consumed in the period with a genre shared by the sources, labelled in pt-BR (“Outros” when unknown). */
export type SummaryGenre = Schema<'EntertainmentSummaryGenreCount'>;
/** Entries planned at the end of a day, month or year of the period (today for the current one). */
export type SummaryBacklogPoint = Schema<'EntertainmentSummaryBacklogPoint'>;
/** An entry revisited in the period, with all its cycles. */
export type SummaryRevisited = { entryId: number; item: LibraryItem; cycles: number };

/* ---------- Histórico ---------- */
/** A record with its entry, item and cycle; `cycleVersion` goes to the If-Match of a date edit or a removal. */
export type HistoryRecord = SummaryActivity & { cycleId: number; cycleNumber: number; cycleVersion: number };
export type HistoryPage = Omit<LibraryPage, 'content'> & { content: HistoryRecord[] };
export type LibrarySummary = {
  period: SummaryPeriod;
  from: string;
  to: string;
  inProgress: number;
  backlog: number;
  indicators: SummaryIndicators;
  /** The same days of the previous month or year; null for the whole history. */
  previous: { from: string; to: string; indicators: SummaryIndicators } | null;
  timeline: SummaryPoint[];
  completedByType: { type: MediaType; count: number }[];
  ratings: { rating: number; type: MediaType; count: number }[];
  continueItems: ContinueItem[];
  upcoming: SummaryUpcoming[];
  activity: SummaryActivity[];
  genres: SummaryGenre[];
  backlogTimeline: SummaryBacklogPoint[];
  revisited: SummaryRevisited[];
};

/* ---------- Escolher o que consumir ---------- */
type Count<T> = { value: T; count: number };
/** What the filters leave in the draw; each count is what that option alone would leave, with the other filters kept. */
export type PickPool = {
  eligible: number;
  preview: LibraryItem[];
  types: { type: MediaType; count: number }[];
  statuses: { status: ConsumptionStatus; count: number }[];
  genres: Count<string>[];
  platforms: Count<string>[];
};
/**
 * One drawn entry, or none when nothing passes. `minutes` is the movie or the next episode (`episode`); null for games and
 * books. `repeated`: every eligible entry had been drawn in the session. `reel`: other eligible items for the animation.
 */
export type PickResult = {
  entry: LibraryEntry | null;
  minutes: number | null;
  episode: EpisodeRef | null;
  repeated: boolean;
  eligible: number;
  reel: LibraryItem[];
};

/* ---------- Coleções ---------- */
/**
 * A collection as its card shows it: the item count, the media types inside and the first four items for the mosaic.
 * `version` goes to the If-Match of an edit, a removal or a new order.
 */
export type MediaCollection = Omit<Schema<'EntertainmentCollection'>, 'description' | 'covers' | 'types'> & {
  description: string | null;
  covers: LibraryItem[];
  types: MediaType[];
};
export type MediaCollectionPage = Omit<LibraryPage, 'content'> & { content: MediaCollection[] };
/** The collection and its entries in the manual order. */
export type MediaCollectionDetail = { collection: MediaCollection; items: LibraryEntry[] };
export type MediaCollectionInput = { name: string; description: string | null };
