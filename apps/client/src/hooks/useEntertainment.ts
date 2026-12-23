import { keepPreviousData, useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { isAxiosError } from 'axios';
import { toast, undoToast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { workKey } from '@/hooks/useWork';
import { SEARCH_MIN_LENGTH, entryPath, formatMinutes, libraryApiParams, statusLabel, type LibraryState } from '@/lib/entertainment';
import { historyApiParams, type HistoryState } from '@/lib/entertainment-history';
import { apiError } from '@/lib/api-error';
import { cycleQuotes, quoteCount } from '@/lib/entertainment-item';
import { isWorkVersionConflict, workError } from '@/lib/work-form';
import { entertainmentService, type EntryPatch } from '@/services/entertainmentService';
import type {
  ConsumptionStatus, CyclePatch, DiscoverResult, EpisodeRef, HistoryPage, HistoryRecord, LibraryCycle, LibraryEntry, LibraryEntryDetail, LibraryPage, MediaType, SearchItem, SearchResult,
  RelatedContent, ReleaseCalendar, ReleaseSource, SummaryPeriod,
} from '@/types/entertainment';

const LIBRARY = 'entertainment/library';
const SEARCH = 'entertainment/search';
const PAGE_SIZE = 60;
const PINNED_MAX = 20;

/** Every Lazer query of the account: the lists, the item pages, the Resumo, the draw and the collections. */
export const libraryKey = (user: number | null, ...params: unknown[]) => workKey(user, LIBRARY, ...params);

/** Minha lista, filtered and ordered by the API, a page at a time; pinned entries come first. */
export function useLibrary(state: Pick<LibraryState, 'filters' | 'query' | 'sortBy' | 'direction'>, today: string) {
  const { userId } = useAuth();
  const params = libraryApiParams(state, today);
  return useInfiniteQuery({
    queryKey: libraryKey(userId, 'list', params.toString()),
    enabled: userId !== null,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => entertainmentService.library(params, pageParam, PAGE_SIZE, signal),
    getNextPageParam: (last: LibraryPage) => (last.last ? undefined : last.number + 1),
  });
}

/** How many entries the library holds, whatever the filters. */
export function useLibrarySize() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'size'),
    enabled: userId !== null,
    queryFn: ({ signal }) => entertainmentService.library(new URLSearchParams(), 0, 1, signal),
    select: page => page.totalElements,
  });
}

/** The pinned entries of the sidebar, most recently pinned first. */
export function usePinnedEntries() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'pinned'),
    enabled: userId !== null,
    queryFn: ({ signal }) => entertainmentService.library(new URLSearchParams({ pinned: 'true' }), 0, PINNED_MAX, signal),
    select: page => page.content,
  });
}

const HISTORY_PAGE_SIZE = 50;

/** Histórico: the records of the period, type and title, newest first, a page at a time. */
export function useHistory(state: HistoryState, today: string) {
  const { userId } = useAuth();
  const params = historyApiParams(state, today);
  return useInfiniteQuery({
    queryKey: libraryKey(userId, 'history', params.toString()),
    enabled: userId !== null,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => entertainmentService.history(params, pageParam, HISTORY_PAGE_SIZE, signal),
    getNextPageParam: (last: HistoryPage) => (last.last ? undefined : last.number + 1),
  });
}

/**
 * Corrections from the Histórico. The API recalculates the cycle in the same transaction, so everything the Lazer
 * caches (lists, item page, Resumo, the diary itself) is refreshed. A 409 reloads the diary to show the current record.
 */
export function useHistoryActions() {
  const client = useQueryClient();
  const { userId } = useAuth();
  const run = async (perform: () => Promise<unknown>, success: string): Promise<ActionResult> => {
    try {
      await perform();
      await client.invalidateQueries({ queryKey: libraryKey(userId) });
      toast.success(success);
      return { ok: true };
    } catch (error) {
      if (isWorkVersionConflict(error) || isNotFound(error)) {
        void client.invalidateQueries({ queryKey: libraryKey(userId) });
        toast.error('Este registro mudou em outra sessão.', { description: 'O histórico mostra a versão atual. Tente de novo.' });
      } else toast.error(workError(error));
      return { ok: false, error };
    }
  };
  return {
    redate: (row: HistoryRecord, day: string) =>
      run(() => entertainmentService.redateRecord(row, day), 'Data atualizada e progresso recalculado'),
    remove: (row: HistoryRecord) =>
      run(() => entertainmentService.removeRecord(row), 'Registro excluído e progresso recalculado'),
  };
}

/** Resumo of the chosen period; any change made from a quick action refreshes it. */
export function useLibrarySummary(period: SummaryPeriod) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'summary', period),
    enabled: userId !== null,
    queryFn: ({ signal }) => entertainmentService.summary(period, signal),
    placeholderData: keepPreviousData,
  });
}

export function useReleaseCalendar(month: string, source: ReleaseSource, type: MediaType | null) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'releases', month, source, type),
    enabled: userId !== null,
    queryFn: ({ signal }) => entertainmentService.releases(month, source, type, signal),
    retry: false,
  });
}

/** Escolher o que consumir: the pool of the filters; the previous counts stay while the next ones load. */
export function usePickPool(params: URLSearchParams, enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'pick', params.toString()),
    enabled: enabled && userId !== null,
    queryFn: ({ signal }) => entertainmentService.pickPool(params, signal),
    placeholderData: keepPreviousData,
  });
}

/** One draw; never cached, since each call draws again. */
export function useDrawPick() {
  return useMutation({
    mutationFn: ({ params, exclude }: { params: URLSearchParams; exclude: readonly number[] }) => entertainmentService.pick(params, exclude),
  });
}

export const entryKey = (user: number | null, id: number) => libraryKey(user, 'entry', id);

/** The item page: entry, snapshot and the latest cycle's records. */
export function useLibraryEntry(id: number) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: entryKey(userId, id),
    enabled: userId !== null && Number.isSafeInteger(id) && id > 0,
    queryFn: ({ signal }) => entertainmentService.entry(id, signal),
    retry: (count, error) => !isNotFound(error) && count < 2,
  });
}

/** The episode titles, dates and runtimes of a series or anime; the API caches them for 24 h. */
export function useEpisodeGuide(id: number, enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'episodes', id),
    enabled: enabled && userId !== null,
    queryFn: ({ signal }) => entertainmentService.episodes(id, signal),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

/**
 * Where a title can be watched in Brazil. The API caches it for 24 h, and tracking never changes it, so its key stays
 * outside the library's, which every write invalidates.
 */
export function useWatchProviders(id: number, enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: workKey(userId, 'entertainment/watch-providers', id),
    enabled: enabled && userId !== null,
    queryFn: ({ signal }) => entertainmentService.watchProviders(id, signal),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

/**
 * Franquia e trailers of an item. The works carry the account's entries, so the key is the library's and every write
 * refreshes them; the API keeps the source's part for 24 h. No polling, which would insist on a source that is down.
 */
export function useRelatedWorks(id: number, enabled: boolean) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: libraryKey(userId, 'related', id),
    enabled: enabled && userId !== null,
    queryFn: ({ signal }) => entertainmentService.related(id, signal),
    refetchInterval: false,
    retry: false,
  });
}

export const isNotFound = (error: unknown) => isAxiosError(error) && error.response?.status === 404;

type Pages = InfiniteData<LibraryPage, number>;

/** Puts the entry returned by a write in every loaded list and on its item page, in place. */
function replaceEntry(client: QueryClient, user: number | null, entry: LibraryEntry) {
  client.setQueriesData<Pages>({ queryKey: libraryKey(user, 'list') }, data => data && {
    ...data,
    pages: data.pages.map(page => ({ ...page, content: page.content.map(item => (item.id === entry.id ? entry : item)) })),
  });
  client.setQueryData<LibraryEntryDetail>(entryKey(user, entry.id), data => data && { ...data, entry });
}

/** The entry as the cache knows it now, so an undo sends the current versions. */
function cachedEntry(client: QueryClient, user: number | null, id: number) {
  const detail = client.getQueryData<LibraryEntryDetail>(entryKey(user, id));
  if (detail) return detail.entry;
  for (const [, data] of client.getQueriesData<Pages>({ queryKey: libraryKey(user, 'list') })) {
    const found = data?.pages.flatMap(page => page.content).find(item => item.id === id);
    if (found) return found;
  }
  return null;
}

/** An earlier cycle as the item page knows it now, so a retry sends its current version. */
function cachedCycle(client: QueryClient, user: number | null, entryId: number, cycleId: number) {
  return client.getQueryData<LibraryEntryDetail>(entryKey(user, entryId))?.cycles.find(cycle => cycle.id === cycleId) ?? null;
}

type EntryAction = {
  entry: LibraryEntry;
  perform: (entry: LibraryEntry) => Promise<LibraryEntry>;
  done?: (after: LibraryEntry, before: LibraryEntry) => void;
  /** The sidebar lists pinned entries, so a pin change refreshes it. */
  pins?: boolean;
  /** The caller shows the failure itself: no toast. */
  quiet?: boolean;
  /** The entry no longer exists afterwards: nothing to put back in the cache. */
  removes?: boolean;
  /** After a conflict, why the same change must not be repeated over the current version; null when it may. */
  refuse?: (current: LibraryEntry) => string | null;
};

/** Why a cycle was kept instead of discarded unseen. */
const keepsQuotes = (entry: LibraryEntry) =>
  `Ele guarda ${quoteCount(cycleQuotes(entry))}, que o descarte apagaria. Para continuar, use Descartar ciclo na página do item.`;

const ACTION_KEY = ['entertainment', 'entry-action'] as const;

export type ActionResult = { ok: boolean; error?: unknown };

async function runAction(client: QueryClient, user: number | null, action: EntryAction): Promise<ActionResult> {
  try {
    const after = await action.perform(action.entry);
    if (action.pins) void client.invalidateQueries({ queryKey: libraryKey(user, 'pinned') });
    void client.invalidateQueries({ queryKey: libraryKey(user, 'summary') });
    void client.invalidateQueries({ queryKey: libraryKey(user, 'releases') });
    void client.invalidateQueries({ queryKey: libraryKey(user, 'related') });
    if (!action.removes) {
      replaceEntry(client, user, after);
      // The item page lists the cycle's records (episodes, sessions): the action ends once they are fresh.
      await client.invalidateQueries({ queryKey: entryKey(user, after.id) });
    }
    action.done?.(after, action.entry);
    return { ok: true };
  } catch (error) {
    if (!isWorkVersionConflict(error)) {
      if (!action.quiet) toast.error(workError(error));
      return { ok: false, error };
    }
    // Show what changed elsewhere right away; the retry applies the same change over the current version.
    const current = await entertainmentService.entry(action.entry.id).then(detail => detail.entry, () => null);
    if (current) replaceEntry(client, user, current);
    void client.invalidateQueries({ queryKey: entryKey(user, action.entry.id) });
    void client.invalidateQueries({ queryKey: libraryKey(user, 'releases') });
    void client.invalidateQueries({ queryKey: libraryKey(user, 'related') });
    if (action.quiet) return { ok: false, error };
    const refused = current && action.refuse?.(current);
    if (refused) {
      toast.error('Este item mudou em outra sessão.', { description: refused });
      return { ok: false, error };
    }
    toast.error('Este item mudou em outra sessão.', {
      description: current ? 'A lista mostra a versão atual. Tente de novo para aplicar a sua alteração.' : 'Recarregue a lista para ver a versão atual.',
      action: current ? { label: 'Tentar de novo', onClick: () => void runAction(client, user, { ...action, entry: current }) } : undefined,
    });
    return { ok: false, error };
  }
}

/** Ids of the entries with a quick action on the way, to hold their buttons. */
export function usePendingEntryIds() {
  return useMutationState({ filters: { mutationKey: ACTION_KEY, status: 'pending' }, select: m => (m.state.variables as EntryAction).entry.id });
}

/**
 * Quick actions of Minha lista. Each one updates its card from the API answer without reloading the list; a 409
 * shows the conflict with Tentar de novo; reversible changes offer Desfazer.
 */
export function useLibraryActions() {
  const client = useQueryClient();
  const { userId } = useAuth();
  const mutation = useMutation({ mutationKey: ACTION_KEY, mutationFn: (action: EntryAction) => runAction(client, userId, action) });
  const run = (action: EntryAction) => mutation.mutateAsync(action);
  const latest = (entry: LibraryEntry) => cachedEntry(client, userId, entry.id) ?? entry;
  const patch = (body: EntryPatch) => (entry: LibraryEntry) => entertainmentService.patchEntry(entry, body);
  const title = (entry: LibraryEntry) => entry.item.title;

  /**
   * Discards that cycle, never another one. Its quotes leave with it, so only the ones the reader was warned about may
   * go: when a conflict brings more, the discard is not offered again without a new warning.
   */
  const discard = (entry: LibraryEntry, cycleId: number, warned: number, done?: EntryAction['done']) => run({
    entry, done, perform: current => entertainmentService.discardCycle(current, cycleId),
    refuse: current => (cycleQuotes(current, cycleId) > warned ? keepsQuotes(current) : null),
  });

  const setStatus = (entry: LibraryEntry, status: ConsumptionStatus, completionType?: 'MAIN' | 'FULL') => run({
    entry, perform: patch(completionType ? { status, completionType } : { status }),
    done: (after, before) => undoToast(`${title(after)}: ${statusLabel(after.status, after.item.type)}`,
      // A finished game goes back with how it was finished, which the API requires.
      () => void run({ entry: latest(after), perform: patch(before.status === 'COMPLETED' && before.cycle?.completionType
        ? { status: before.status, completionType: before.cycle.completionType } : { status: before.status }) })),
  });

  return {
    toggleFavorite: (entry: LibraryEntry) => run({ entry, perform: patch({ favorite: !entry.favorite }) }),
    togglePin: (entry: LibraryEntry) => run({
      entry, pins: true, perform: patch({ pinned: !entry.pinnedAt }),
      done: after => undoToast(after.pinnedAt ? `${title(after)} fixado no topo` : `${title(after)} desafixado`,
        () => void run({ entry: latest(after), pins: true, perform: patch({ pinned: !after.pinnedAt }) })),
    }),
    setStatus,
    rate: (entry: LibraryEntry, rating: number | null) => run({
      entry, perform: current => entertainmentService.rate(current, rating),
      done: (after, before) => undoToast(rating == null ? `Nota de ${title(after)} removida` : `Nota ${rating} salva para ${title(after)}`,
        () => void run({ entry: latest(after), perform: current => entertainmentService.rate(current, before.cycle?.rating ?? null) })),
    }),
    /** Marks one episode (checklist) or several (“até aqui”, a whole season); several offer Desfazer. */
    markEpisodes: (entry: LibraryEntry, episodes: EpisodeRef[]) => run({
      entry, perform: current => entertainmentService.markEpisodes(current.id, episodes),
      done: after => {
        if (episodes.length < 2) return;
        undoToast(`${episodes.length} episódios de ${title(after)} marcados`, () => void run({
          entry: latest(after),
          perform: async current => {
            let last = current;
            for (const e of episodes) last = await entertainmentService.unmarkEpisode(current.id, e.season, e.episode);
            return last;
          },
        }));
      },
    }),
    unmarkEpisode: (entry: LibraryEntry, episode: EpisodeRef) => run({
      entry, perform: current => entertainmentService.unmarkEpisode(current.id, episode.season, episode.episode),
    }),
    /** Dates and edition pages of a cycle, the latest unless another one is given. */
    editCycle: (entry: LibraryEntry, patch: CyclePatch, cycle?: LibraryCycle) => run({
      entry, perform: current => entertainmentService.patchCycle(current, patch,
        cycle && cycle.id !== current.cycle?.id ? cachedCycle(client, userId, current.id, cycle.id) ?? cycle : current.cycle),
    }),
    /** Reassistir, Rejogar or Reler; Desfazer discards the cycle it opened, unless it already holds quotes. */
    startCycle: (entry: LibraryEntry) => run({
      entry, perform: current => entertainmentService.startCycle(current),
      done: after => undoToast(`${after.cycle?.number ?? ''}º ciclo de ${title(after)} iniciado do zero`, () => {
        const opened = after.cycle;
        if (!opened) return;
        const now = latest(after);
        if (cycleQuotes(now, opened.id)) toast.error(`O ${opened.number}º ciclo de ${title(after)} não foi descartado.`, { description: keepsQuotes(now) });
        else void discard(now, opened.id, 0);
      }),
    }),
    /**
     * Discards the cycle opened by Reassistir: the entry goes back to the previous cycle as it was. The cycle is the
     * one shown when asked, so a retry after a conflict never discards another one. Ask first when it has quotes.
     */
    discardCycle: (entry: LibraryEntry, cycle: LibraryCycle) => discard(entry, cycle.id, cycle.quotes, after => toast.success(
      `${cycle.number}º ciclo descartado. ${title(after)} voltou para ${statusLabel(after.status, after.item.type)}`)),
    remove: (entry: LibraryEntry) => run({
      entry, pins: true, removes: true,
      perform: async current => { await entertainmentService.removeEntry(current); return current; },
      done: after => {
        void client.invalidateQueries({ queryKey: libraryKey(userId, 'list') });
        void client.invalidateQueries({ queryKey: libraryKey(userId, 'size') });
        void client.invalidateQueries({ queryKey: libraryKey(userId, 'collections') });
        toast.success(`${title(after)} removido da lista`);
      },
    }),
    markNextEpisode: (entry: LibraryEntry) => {
      if (!entry.nextEpisode) return Promise.resolve<ActionResult>({ ok: true });
      const { season, episode } = entry.nextEpisode;
      return run({
        entry, perform: current => entertainmentService.markEpisode(current.id, season, episode),
        done: after => undoToast(`Episódio ${episode} de ${title(after)} marcado`,
          () => void run({ entry: latest(after), perform: current => entertainmentService.unmarkEpisode(current.id, season, episode) })),
      });
    },
    logSession: (entry: LibraryEntry, body: { minutes: number; platform?: string }, key: string) => run({
      entry, perform: current => entertainmentService.gameSession(current.id, body, key),
      done: () => toast.success(`Sessão de ${formatMinutes(body.minutes)} registrada`),
    }),
    updatePage: (entry: LibraryEntry, page: number, key: string) => run({
      entry, perform: current => entertainmentService.readingSession(current.id, { startPage: current.progress.currentPage ?? 0, endPage: page }, key),
      done: after => toast.success(after.status === 'COMPLETED' ? `${title(after)} concluído` : `Página ${page} de ${title(after)} salva`),
    }),
    markWatched: (entry: LibraryEntry) => run({
      entry, perform: current => entertainmentService.watch(current.id),
      done: after => toast.success(`${title(after)} marcado como assistido`),
    }),
  };
}

/**
 * Saves the notes of the latest cycle outside the quick-action queue, so typing never holds the page's buttons. A
 * failure is shown by the caller; a 409 still puts the current entry in the cache for the next try.
 */
export function useSaveNotes() {
  const client = useQueryClient();
  const { userId } = useAuth();
  return (entry: LibraryEntry, notes: string) => runAction(client, userId, {
    entry: cachedEntry(client, userId, entry.id) ?? entry, quiet: true,
    perform: current => entertainmentService.patchCycle(current, { notes: notes.trim() ? notes : null }),
  });
}

const searchKey = (user: number | null, ...params: unknown[]) => workKey(user, SEARCH, ...params);
const DISCOVER = 'entertainment/discover';
const discoverKey = (user: number | null, ...params: unknown[]) => workKey(user, DISCOVER, ...params);
const sameRef = (a: SearchItem['ref'], b: SearchItem['ref']) => a.provider === b.provider && a.externalId === b.externalId;

/**
 * Buscar: the unified search for a term already debounced and normalized, from 2 characters on. The API caches each
 * source for 1 h, so Tentar de novo only reaches the sources that failed, and reopening Buscar refetches at no cost to
 * the sources: the library state of each result (added, changed or removed on the item page) is always current.
 */
export function useCatalogSearch(term: string, types: readonly MediaType[]) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: searchKey(userId, term, [...types].sort().join(',')),
    enabled: userId !== null && term.length >= SEARCH_MIN_LENGTH,
    queryFn: ({ signal }) => entertainmentService.search(term, types, signal),
    retry: false,
  });
}

/** What each type's source discovers by. It only changes when the API restarts, so it is read once an hour. */
export function useDiscoverSources() {
  const { userId } = useAuth();
  return useQuery({
    queryKey: discoverKey(userId, 'sources'),
    enabled: userId !== null,
    queryFn: ({ signal }) => entertainmentService.discoverSources(signal),
    staleTime: 60 * 60 * 1000,
    retry: false,
  });
}

/**
 * Descobrir, a page of the source at a time; `params` holds only the filters its source takes, and null waits (no
 * subject chosen for books yet). The API caches each page for 1 h, so reopening it refetches at no cost to the source
 * and the library state of each result stays current.
 */
export function useDiscover(params: URLSearchParams | null) {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: discoverKey(userId, 'page', params?.toString()),
    enabled: userId !== null && params !== null,
    initialPageParam: 1,
    queryFn: ({ pageParam, signal }) => entertainmentService.discover(params ?? new URLSearchParams(), pageParam, signal),
    getNextPageParam: (last: DiscoverResult) => (last.hasMore ? last.page + 1 : undefined),
    retry: false,
  });
}

/**
 * Adicionar from a search result: the entry starts as PLANNED and the result shows it at once. When the item is
 * already in the library (another tab, a repeated click), nothing is duplicated and the search is reloaded to show
 * its state. `open` leads to the item page from the confirmation.
 */
export function useAddFromCatalog(open: (path: string) => void) {
  const client = useQueryClient();
  const { userId } = useAuth();
  return async (item: Pick<SearchItem, 'ref' | 'title' | 'type'>, key: string): Promise<ActionResult> => {
    try {
      const entry = await entertainmentService.addFromCatalog(item, key);
      client.setQueriesData<SearchResult>({ queryKey: searchKey(userId) }, data => data && {
        groups: data.groups.map(group => ({
          ...group, items: group.items.map(found => (sameRef(found.ref, item.ref) ? { ...found, entry } : found)),
        })),
      });
      client.setQueriesData<InfiniteData<DiscoverResult>>({ queryKey: discoverKey(userId, 'page') }, data => data && {
        ...data, pages: data.pages.map(page => ({
          ...page, items: page.items.map(found => (sameRef(found.ref, item.ref) ? { ...found, entry } : found)),
        })),
      });
      client.setQueriesData<ReleaseCalendar>({ queryKey: libraryKey(userId, 'releases') }, data => data && {
        ...data, events: data.events.map(event =>
          (event.release.ref && sameRef(event.release.ref, item.ref) ? { ...event, entry } : event)),
      });
      client.setQueriesData<RelatedContent>({ queryKey: libraryKey(userId, 'related') }, data => data && {
        ...data, works: data.works.map(work => (sameRef(work.item.ref, item.ref) ? { ...work, item: { ...work.item, entry } } : work)),
      });
      void client.invalidateQueries({ queryKey: libraryKey(userId) });
      toast.success(`${entry.item.title} adicionado à sua lista`, { action: { label: 'Abrir', onClick: () => open(entryPath(entry)) } });
      return { ok: true };
    } catch (error) {
      if (apiError(error).code === 'ALREADY_IN_LIBRARY') {
        await Promise.all([
          client.invalidateQueries({ queryKey: searchKey(userId) }),
          client.invalidateQueries({ queryKey: discoverKey(userId, 'page') }),
          client.invalidateQueries({ queryKey: libraryKey(userId, 'releases') }),
          client.invalidateQueries({ queryKey: libraryKey(userId, 'related') }),
        ]);
        toast.info(`${item.title} já está na sua lista`);
        return { ok: true };
      }
      toast.error(workError(error));
      return { ok: false, error };
    }
  };
}
