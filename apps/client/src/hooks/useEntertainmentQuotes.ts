import { useInfiniteQuery, useQueryClient } from '@tanstack/react-query';
import { toast } from '@/components/ui/sonner';
import { useAuth } from '@/context/AuthContext';
import { entryKey, libraryKey, type ActionResult } from '@/hooks/useEntertainment';
import { entertainmentService } from '@/services/entertainmentService';
import type { BookQuote, BookQuoteInput } from '@/types/entertainment';

const PAGE_SIZE = 20;

/** The quotes of every cycle of a book. The key sits under the item page's, so whatever refreshes the item refreshes them. */
export function useBookQuotes(entryId: number) {
  const { userId } = useAuth();
  return useInfiniteQuery({
    queryKey: [...entryKey(userId, entryId), 'quotes'],
    enabled: userId !== null,
    initialPageParam: 0,
    queryFn: ({ pageParam, signal }) => entertainmentService.quotes(entryId, pageParam, PAGE_SIZE, signal),
    getNextPageParam: last => (last.last ? undefined : last.number + 1),
    retry: false,
  });
}

/**
 * Writes on a book's quotes; the dialogs show the failures and keep the draft. A new quote moves the entry's version
 * and the count a discard warns about, so each write ends with the item page fresh and every list due for a reload.
 */
export function useBookQuoteActions(entryId: number) {
  const client = useQueryClient();
  const { userId } = useAuth();
  const run = async (perform: () => Promise<unknown>, success: string): Promise<ActionResult> => {
    const refresh = () => client.invalidateQueries({ queryKey: libraryKey(userId) });
    try {
      await perform();
      await refresh();
      toast.success(success);
      return { ok: true };
    } catch (error) {
      await refresh();
      return { ok: false, error };
    }
  };
  return {
    create: (cycleId: number, input: BookQuoteInput, key: string) =>
      run(() => entertainmentService.createQuote(entryId, cycleId, input, key), 'Citação salva'),
    edit: (quote: BookQuote, input: BookQuoteInput) =>
      run(() => entertainmentService.editQuote(entryId, quote, input), 'Citação atualizada'),
    remove: (quote: BookQuote) => run(() => entertainmentService.removeQuote(entryId, quote), 'Citação excluída'),
  };
}
