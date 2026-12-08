import api from './api';
import type { CompletionType, ConsumptionStatus, LibraryEntry, LibraryEntryDetail, LibraryPage } from '@/types/entertainment';

const ifMatch = (version: number) => ({ 'If-Match': `"${version}"` });
const entryPath = (entryId: number) => `/entertainment/library/${entryId}`;

export interface EntryPatch { favorite?: boolean; pinned?: boolean; status?: ConsumptionStatus; completionType?: CompletionType }

export const entertainmentService = {
  /** Minha lista; `params` repeats `type` and `status` for several values. */
  library: async (params: URLSearchParams, page: number, size: number, signal?: AbortSignal): Promise<LibraryPage> => {
    const query = new URLSearchParams(params);
    query.set('page', String(page));
    query.set('size', String(size));
    return (await api.get<LibraryPage>('/entertainment/library', { params: query, signal })).data;
  },

  entry: async (entryId: number, signal?: AbortSignal): Promise<LibraryEntryDetail> =>
    (await api.get<LibraryEntryDetail>(entryPath(entryId), { signal })).data,

  patchEntry: async (entry: LibraryEntry, body: EntryPatch): Promise<LibraryEntry> =>
    (await api.patch<LibraryEntry>(entryPath(entry.id), body, { headers: ifMatch(entry.version) })).data,

  /** Rates the latest cycle; If-Match carries the cycle version and an explicit null clears the rating. */
  rate: async (entry: LibraryEntry, rating: number | null): Promise<LibraryEntry> => {
    const { cycle } = entry;
    if (!cycle) throw new Error('A nota pertence a um ciclo iniciado.');
    return (await api.patch<LibraryEntry>(`${entryPath(entry.id)}/cycles/${cycle.id}`, { rating }, { headers: ifMatch(cycle.version) })).data;
  },

  markEpisode: async (entryId: number, season: number, episode: number): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/episodes`, { episodes: [{ season, episode }] })).data,

  unmarkEpisode: async (entryId: number, season: number, episode: number): Promise<LibraryEntry> =>
    (await api.delete<LibraryEntry>(`${entryPath(entryId)}/episodes/${season}/${episode}`)).data,

  gameSession: async (entryId: number, body: { minutes: number; platform?: string }, key: string): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/game-sessions`, body, { headers: { 'Idempotency-Key': key } })).data,

  readingSession: async (entryId: number, body: { startPage: number; endPage: number }, key: string): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/reading-sessions`, body, { headers: { 'Idempotency-Key': key } })).data,

  watch: async (entryId: number): Promise<LibraryEntry> =>
    (await api.post<LibraryEntry>(`${entryPath(entryId)}/watch`, {})).data,
};
