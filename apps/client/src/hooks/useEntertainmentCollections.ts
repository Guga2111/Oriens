import { useQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { isNotFound, libraryKey, type ActionResult } from '@/hooks/useEntertainment';
import { isWorkVersionConflict, workError } from '@/lib/work-form';
import { entertainmentService } from '@/services/entertainmentService';
import type { MediaCollection, MediaCollectionDetail, MediaCollectionInput } from '@/types/entertainment';

/** The API caps a page at 100: the account's collections fit in one, for the grid, the menus and the filters. */
const COLLECTIONS_MAX = 100;

const collectionsKey = (user: number | null, ...params: unknown[]) => libraryKey(user, 'collections', ...params);

/** Coleções, oldest first. */
export function useCollections(enabled = true) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: collectionsKey(userId, 'all'),
    enabled: enabled && userId !== null,
    queryFn: ({ signal }) => entertainmentService.collections(0, COLLECTIONS_MAX, signal),
    select: page => page.content,
    // The screens show the failure with Tentar de novo at once, like Minha lista.
    retry: false,
  });
}

/** One collection with its entries in the manual order. */
export function useCollection(id: number) {
  const { userId } = useAuth();
  return useQuery({
    queryKey: collectionsKey(userId, 'detail', id),
    enabled: userId !== null && Number.isSafeInteger(id) && id > 0,
    queryFn: ({ signal }) => entertainmentService.collection(id, signal),
    retry: (count, error) => !isNotFound(error) && count < 2,
  });
}

/**
 * Writes on collections. Each one refreshes the collections and whatever reads them (Minha lista and the draw filtered
 * by a collection). A new order shows at once and goes back if the API refuses it; a 409 reloads the collection.
 */
export function useCollectionActions() {
  const client = useQueryClient();
  const { userId } = useAuth();
  const refresh = () => Promise.all([
    client.invalidateQueries({ queryKey: collectionsKey(userId) }),
    client.invalidateQueries({ queryKey: libraryKey(userId, 'list') }),
    client.invalidateQueries({ queryKey: libraryKey(userId, 'pick') }),
  ]);
  const run = async <T,>(perform: () => Promise<T>, success?: (result: T) => string): Promise<ActionResult & { result?: T }> => {
    try {
      const result = await perform();
      await refresh();
      if (success) toast.success(success(result));
      return { ok: true, result };
    } catch (error) {
      if (isWorkVersionConflict(error) || isNotFound(error)) {
        void refresh();
        toast.error('Esta coleção mudou em outra sessão.', { description: 'A tela mostra a versão atual. Tente de novo.' });
      } else toast.error(workError(error));
      return { ok: false, error };
    }
  };

  return {
    /** Creation failures are shown by the dialog, which keeps the key for a retry. */
    create: async (input: MediaCollectionInput, key: string): Promise<ActionResult & { result?: MediaCollection }> => {
      try {
        const created = await entertainmentService.createCollection(input, key);
        await refresh();
        toast.success(`Coleção ${created.name} criada`);
        return { ok: true, result: created };
      } catch (error) {
        return { ok: false, error };
      }
    },
    edit: (collection: MediaCollection, input: MediaCollectionInput) =>
      run(() => entertainmentService.editCollection(collection, input), () => 'Coleção atualizada'),
    remove: (collection: MediaCollection) =>
      run(() => entertainmentService.removeCollection(collection), () => `Coleção ${collection.name} excluída`),
    add: (collection: Pick<MediaCollection, 'id' | 'name'>, entryId: number) =>
      run(() => entertainmentService.addToCollection(collection.id, entryId), () => `Adicionado à coleção ${collection.name}`),
    removeItem: (collection: MediaCollection, entryId: number, title: string) =>
      run(() => entertainmentService.removeFromCollection(collection.id, entryId), () => `${title} saiu da coleção`),
    /** The new order shows at once; a refusal puts the previous one back. */
    reorder: async (detail: MediaCollectionDetail, entryIds: number[]): Promise<ActionResult> => {
      const key = collectionsKey(userId, 'detail', detail.collection.id);
      const byId = new Map(detail.items.map(entry => [entry.id, entry]));
      const items = entryIds.flatMap(id => byId.get(id) ?? []);
      client.setQueryData<MediaCollectionDetail>(key, { ...detail, items });
      // The answer carries the next version, so a following move never sends a stale one.
      const outcome = await run(async () => {
        const next = await entertainmentService.reorderCollection(detail.collection, entryIds);
        client.setQueryData<MediaCollectionDetail>(key, next);
        return next;
      });
      if (!outcome.ok && !isWorkVersionConflict(outcome.error)) {
        // Back to the order that was shown, then to the server's: an entry removed from the list in another tab leaves
        // the version as it was, so the stale order comes back as 400, not 409.
        client.setQueryData<MediaCollectionDetail>(key, detail);
        void refresh();
      }
      return outcome;
    },
  };
}
