import api from './api';
import type {
  BookQuote, BookQuoteInput, BookQuotePage,
  CompletionType, ConsumptionStatus, CyclePatch, EpisodeGuide, EpisodeRef, HistoryPage, HistoryRecord, LibraryEntry, LibraryEntryDetail, LibraryPage,
  DiscoverResult, DiscoverSource, LibrarySummary, MediaCollection, MediaCollectionDetail, MediaCollectionInput, MediaCollectionPage, MediaDetail, MediaType, PickPool, PickResult, RelatedContent, ReleaseCalendar, ReleaseSource, SearchItem, SearchResult, SummaryPeriod, WatchProviders,
} from '@/types/entertainment';

const ifMatch = (version: number) => ({ 'If-Match': `"${version}"` });
const entryPath = (entryId: number) => `/entertainment/library/${entryId}`;
const collectionPath = (collectionId: number) => `/entertainment/collections/${collectionId}`;

export interface EntryPatch { favorite?: boolean; pinned?: boolean; status?: ConsumptionStatus; completionType?: CompletionType }

export const entertainmentService = {
  /** Unified search over the chosen types (all of them when none); a failing source only flags its own group. */
  search: async (term: string, types: readonly MediaType[], signal?: AbortSignal): Promise<SearchResult> => {
    const params = new URLSearchParams({ q: term });
    types.forEach(type => params.append('types', type));
    return (await api.get<SearchResult>('/entertainment/search', { params, signal })).data;
  },

  /** Every type with the filters its source discovers by. */
  discoverSources: async (signal?: AbortSignal): Promise<DiscoverSource[]> =>
    (await api.get<DiscoverSource[]>('/entertainment/discover/sources', { signal })).data,

  /** One page of discovery; `params` already holds only the filters the type's source takes. */
  discover: async (params: URLSearchParams, page: number, signal?: AbortSignal): Promise<DiscoverResult> => {
    const query = new URLSearchParams(params);
    query.set('page', String(page));
    return (await api.get<DiscoverResult>('/entertainment/discover', { params: query, signal })).data;
  },

  /** Resolves a catalog reference, then creates the entry as PLANNED. */
  addFromCatalog: async (item: Pick<SearchItem, 'type' | 'ref'>, key: string): Promise<LibraryEntry> => {
    const media = (await api.post<MediaDetail>('/entertainment/items/resolve', { type: item.type, ...item.ref })).data;
    return (await api.post<LibraryEntry>('/entertainment/library', { mediaItemId: media.id }, { headers: { 'Idempotency-Key': key } })).data;
  },

  /** Minha lista; `params` repeats `type` and `status` for several values. */
  library: async (params: URLSearchParams, page: number, size: number, signal?: AbortSignal): Promise<LibraryPage> => {
    const query = new URLSearchParams(params);
    query.set('page', String(page));
    query.set('size', String(size));
    return (await api.get<LibraryPage>('/entertainment/library', { params: query, signal })).data;
  },

  /** Histórico: the records of the period, type and title, newest first. */
  history: async (params: URLSearchParams, page: number, size: number, signal?: AbortSignal): Promise<HistoryPage> => {
    const query = new URLSearchParams(params);
    query.set('page', String(page));
    query.set('size', String(size));
    return (await api.get<HistoryPage>('/entertainment/history', { params: query, signal })).data;
  },

  /** Moves a progress record to another day; If-Match carries the version of its cycle. */
  redateRecord: async (row: HistoryRecord, occurredOn: string): Promise<HistoryRecord> =>
    (await api.patch<HistoryRecord>(`/entertainment/history/${row.record.id}`, { occurredOn }, { headers: ifMatch(row.cycleVersion) })).data,

  removeRecord: async (row: HistoryRecord): Promise<void> => {
    await api.delete(`/entertainment/history/${row.record.id}`, { headers: ifMatch(row.cycleVersion) });
  },

  /** Resumo: the month or year so far, or the whole history, on the product's today. */
  summary: async (period: SummaryPeriod, signal?: AbortSignal): Promise<LibrarySummary> =>
    (await api.get<LibrarySummary>('/entertainment/summary', { params: { period }, signal })).data,

  releases: async (month: string, view: ReleaseSource, type: MediaType | null, signal?: AbortSignal): Promise<ReleaseCalendar> =>
    (await api.get<ReleaseCalendar>('/entertainment/releases', { params: { month, view, types: type }, signal })).data,

  /** Escolher o que consumir: how many entries the filters leave, with the count of each chip option. */
  pickPool: async (params: URLSearchParams, signal?: AbortSignal): Promise<PickPool> =>
    (await api.get<PickPool>('/entertainment/pick/pool', { params, signal })).data,

  /** One entry drawn uniformly among the eligible ones, avoiding the ones drawn last (`exclude`). */
  pick: async (params: URLSearchParams, exclude: readonly number[]): Promise<PickResult> => {
    const query = new URLSearchParams(params);
    exclude.forEach(id => query.append('exclude', String(id)));
    return (await api.get<PickResult>('/entertainment/pick', { params: query })).data;
  },

  entry: async (entryId: number, signal?: AbortSignal): Promise<LibraryEntryDetail> =>
    (await api.get<LibraryEntryDetail>(entryPath(entryId), { signal })).data,

  patchEntry: async (entry: LibraryEntry, body: EntryPatch): Promise<LibraryEntry> =>
    (await api.patch<LibraryEntry>(entryPath(entry.id), body, { headers: ifMatch(entry.version) })).data,

  /** Rates the latest cycle; If-Match carries the cycle version and an explicit null clears the rating. */
  rate: async (entry: LibraryEntry, rating: number | null): Promise<LibraryEntry> => entertainmentService.patchCycle(entry, { rating }),

  /**
   * Edits a cycle, the latest unless another one is given (rating, notes, dates, edition pages); If-Match carries the
   * cycle version.
   */
  patchCycle: async (entry: LibraryEntry, body: CyclePatch & { rating?: number | null }, cycle = entry.cycle): Promise<LibraryEntry> => {
    if (!cycle) throw new Error('Este dado pertence a um ciclo iniciado.');
    return (await api.patch<LibraryEntry>(`${entryPath(entry.id)}/cycles/${cycle.id}`, body, { headers: ifMatch(cycle.version) })).data;
  },

  /** Reassistir, Rejogar or Reler: opens the next cycle from zero; If-Match carries the entry version. */
  startCycle: async (entry: LibraryEntry): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entry.id)}/cycles`, null, { headers: ifMatch(entry.version) })).data,

  /** Discards the latest cycle (never the first) with its records and quotes; If-Match carries the entry version. */
  discardCycle: async (entry: LibraryEntry, cycleId: number): Promise<LibraryEntry> =>
    (await api.delete<LibraryEntry>(`${entryPath(entry.id)}/cycles/${cycleId}`, { headers: ifMatch(entry.version) })).data,

  removeEntry: async (entry: LibraryEntry): Promise<void> => {
    await api.delete(entryPath(entry.id), { headers: ifMatch(entry.version) });
  },

  /** Every season of a series or anime with its episodes from the source; 503 while the source is down. */
  episodes: async (entryId: number, signal?: AbortSignal): Promise<EpisodeGuide> =>
    (await api.get<EpisodeGuide>(`${entryPath(entryId)}/episodes`, { signal })).data,

  /** The JustWatch offers in Brazil of a movie, series or anime; 503 while the source is down. */
  watchProviders: async (entryId: number, signal?: AbortSignal): Promise<WatchProviders> =>
    (await api.get<WatchProviders>(`${entryPath(entryId)}/watch-providers`, { signal })).data,

  /** The franchise or related works of a movie, series or anime, and its trailers; 503 while the source is down. */
  related: async (entryId: number, signal?: AbortSignal): Promise<RelatedContent> =>
    (await api.get<RelatedContent>(`${entryPath(entryId)}/related`, { signal })).data,

  markEpisode: async (entryId: number, season: number, episode: number): Promise<LibraryEntry> =>
    entertainmentService.markEpisodes(entryId, [{ season, episode }]),

  /** The exact episodes: one, “até aqui” or a whole season. */
  markEpisodes: async (entryId: number, episodes: EpisodeRef[]): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/episodes`, { episodes })).data,

  unmarkEpisode: async (entryId: number, season: number, episode: number): Promise<LibraryEntry> =>
    (await api.delete<LibraryEntry>(`${entryPath(entryId)}/episodes/${season}/${episode}`)).data,

  gameSession: async (entryId: number, body: { minutes: number; platform?: string }, key: string): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/game-sessions`, body, { headers: { 'Idempotency-Key': key } })).data,

  readingSession: async (entryId: number, body: { startPage: number; endPage: number }, key: string): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/reading-sessions`, body, { headers: { 'Idempotency-Key': key } })).data,

  watch: async (entryId: number): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/watch`, {})).data,

  /** The quotes of every cycle of a book, latest cycle first. */
  quotes: async (entryId: number, page: number, size: number, signal?: AbortSignal): Promise<BookQuotePage> =>
    (await api.get<BookQuotePage>(`${entryPath(entryId)}/quotes`, { params: { page, size }, signal })).data,

  createQuote: async (entryId: number, cycleId: number, body: BookQuoteInput, key: string): Promise<BookQuote> =>
    (await api.post<BookQuote>(`${entryPath(entryId)}/cycles/${cycleId}/quotes`, body, { headers: { 'Idempotency-Key': key } })).data,

  /** Text, page and day together; If-Match carries the quote version. */
  editQuote: async (entryId: number, quote: BookQuote, body: BookQuoteInput): Promise<BookQuote> =>
    (await api.put<BookQuote>(`${entryPath(entryId)}/quotes/${quote.id}`, body, { headers: ifMatch(quote.version) })).data,

  removeQuote: async (entryId: number, quote: BookQuote): Promise<void> => {
    await api.delete(`${entryPath(entryId)}/quotes/${quote.id}`, { headers: ifMatch(quote.version) });
  },

  /** Coleções, oldest first, with what each card shows. */
  collections: async (page: number, size: number, signal?: AbortSignal): Promise<MediaCollectionPage> =>
    (await api.get<MediaCollectionPage>('/entertainment/collections', { params: { page, size }, signal })).data,

  collection: async (collectionId: number, signal?: AbortSignal): Promise<MediaCollectionDetail> =>
    (await api.get<MediaCollectionDetail>(collectionPath(collectionId), { signal })).data,

  createCollection: async (body: MediaCollectionInput, key: string): Promise<MediaCollection> =>
    (await api.post<MediaCollection>('/entertainment/collections', body, { headers: { 'Idempotency-Key': key } })).data,

  /** Name and description together; If-Match carries the collection version. */
  editCollection: async (collection: MediaCollection, body: MediaCollectionInput): Promise<MediaCollection> =>
    (await api.put<MediaCollection>(collectionPath(collection.id), body, { headers: ifMatch(collection.version) })).data,

  /** Removes the collection, never its entries. */
  removeCollection: async (collection: MediaCollection): Promise<void> => {
    await api.delete(collectionPath(collection.id), { headers: ifMatch(collection.version) });
  },

  /** Idempotent: an entry already in the collection stays where it is. */
  addToCollection: async (collectionId: number, entryId: number): Promise<MediaCollection> =>
    (await api.post<MediaCollection>(`${collectionPath(collectionId)}/items`, { entryId })).data,

  removeFromCollection: async (collectionId: number, entryId: number): Promise<MediaCollectionDetail> =>
    (await api.delete<MediaCollectionDetail>(`${collectionPath(collectionId)}/items/${entryId}`)).data,

  /** The whole new order; If-Match carries the collection version, so a stale order answers 409. */
  reorderCollection: async (collection: MediaCollection, entryIds: number[]): Promise<MediaCollectionDetail> =>
    (await api.put<MediaCollectionDetail>(`${collectionPath(collection.id)}/order`, { entryIds }, { headers: ifMatch(collection.version) })).data,
};
