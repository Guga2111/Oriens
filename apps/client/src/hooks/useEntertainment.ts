import { useInfiniteQuery, useMutation, useMutationState, useQuery, useQueryClient, type InfiniteData, type QueryClient } from '@tanstack/react-query';
import { toast, undoToast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { workKey } from '@/hooks/useWork';
import { formatMinutes, libraryApiParams, statusLabel, type LibraryState } from '@/lib/entertainment';
import { isWorkVersionConflict, workError } from '@/lib/work-form';
import { entertainmentService, type EntryPatch } from '@/services/entertainmentService';
import type { ConsumptionStatus, LibraryEntry, LibraryPage } from '@/types/entertainment';

const LIBRARY = 'entertainment/library';
const PAGE_SIZE = 60;
const PINNED_MAX = 20;

const libraryKey = (user: number | null, ...params: unknown[]) => workKey(user, LIBRARY, ...params);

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

type Pages = InfiniteData<LibraryPage, number>;

/** Puts the entry returned by a write in every loaded list, in place: the list is not fetched again. */
function replaceEntry(client: QueryClient, user: number | null, entry: LibraryEntry) {
  client.setQueriesData<Pages>({ queryKey: libraryKey(user, 'list') }, data => data && {
    ...data,
    pages: data.pages.map(page => ({ ...page, content: page.content.map(item => (item.id === entry.id ? entry : item)) })),
  });
}

/** The entry as the cache knows it now, so an undo sends the current versions. */
function cachedEntry(client: QueryClient, user: number | null, id: number) {
  for (const [, data] of client.getQueriesData<Pages>({ queryKey: libraryKey(user, 'list') })) {
    const found = data?.pages.flatMap(page => page.content).find(item => item.id === id);
    if (found) return found;
  }
  return null;
}

type EntryAction = {
  entry: LibraryEntry;
  perform: (entry: LibraryEntry) => Promise<LibraryEntry>;
  done?: (after: LibraryEntry, before: LibraryEntry) => void;
  /** The sidebar lists pinned entries, so a pin change refreshes it. */
  pins?: boolean;
};

const ACTION_KEY = ['entertainment', 'entry-action'] as const;

export type ActionResult = { ok: boolean; error?: unknown };

async function runAction(client: QueryClient, user: number | null, action: EntryAction): Promise<ActionResult> {
  try {
    const after = await action.perform(action.entry);
    replaceEntry(client, user, after);
    if (action.pins) void client.invalidateQueries({ queryKey: libraryKey(user, 'pinned') });
    action.done?.(after, action.entry);
    return { ok: true };
  } catch (error) {
    if (!isWorkVersionConflict(error)) {
      toast.error(workError(error));
      return { ok: false, error };
    }
    // Show what changed elsewhere right away; the retry applies the same change over the current version.
    const current = await entertainmentService.entry(action.entry.id).then(detail => detail.entry, () => null);
    if (current) replaceEntry(client, user, current);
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
