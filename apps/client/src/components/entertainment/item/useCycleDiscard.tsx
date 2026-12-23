import { useState } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { cycleProgress, cycleQuotes, discardLoss } from '@/lib/entertainment-item';
import type { ConsumptionRecord, LibraryEntry } from '@/types/entertainment';

/**
 * Discarding the cycle opened by Reassistir: direct while it is still empty, and confirmed once it has progress or
 * quotes, which the API erases with it. `loss` says what would go and `dialog` must be rendered wherever `request` is
 * offered.
 */
export function useCycleDiscard(entry: LibraryEntry, records: ConsumptionRecord[]) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const [confirm, setConfirm] = useState(false);
  const { cycle } = entry;
  const progress = cycleProgress(entry, records);
  const loss = discardLoss(progress, cycleQuotes(entry), 'present');
  const number = cycle?.number ?? 0;

  const discard = async () => {
    if (cycle) await actions.discardCycle(entry, cycle);
    setConfirm(false);
  };
  const request = () => {
    if (loss) setConfirm(true);
    else void discard();
  };
  const dialog = (
    <AlertDialog open={confirm} onOpenChange={setConfirm}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Descartar o {number}º ciclo?</AlertDialogTitle>
          <AlertDialogDescription>
            {discardLoss(progress, cycleQuotes(entry), 'future')} e {entry.item.title} volta ao {number - 1}º ciclo como estava.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={event => { event.preventDefault(); void discard(); }}>
            Descartar ciclo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { request, dialog, busy, progress, loss, number };
}
