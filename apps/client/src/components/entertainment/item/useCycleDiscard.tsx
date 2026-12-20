import { useState } from 'react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { cycleProgress } from '@/lib/entertainment-item';
import type { ConsumptionRecord, LibraryEntry } from '@/types/entertainment';

/**
 * Discarding the cycle opened by Reassistir: direct while it is still empty, and confirmed once it has progress,
 * which the API erases with it. `dialog` must be rendered wherever `request` is offered.
 */
export function useCycleDiscard(entry: LibraryEntry, records: ConsumptionRecord[]) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const [confirm, setConfirm] = useState(false);
  const progress = cycleProgress(entry, records);
  const number = entry.cycle?.number ?? 0;

  const request = () => {
    if (progress) setConfirm(true);
    else void actions.discardCycle(entry);
  };
  const dialog = (
    <AlertDialog open={confirm} onOpenChange={setConfirm}>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Descartar o {number}º ciclo?</AlertDialogTitle>
          <AlertDialogDescription>
            O progresso deste ciclo ({progress}) será apagado e {entry.item.title} volta ao {number - 1}º ciclo como estava.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancelar</AlertDialogCancel>
          <AlertDialogAction disabled={busy} className="bg-destructive text-destructive-foreground hover:bg-destructive/90"
            onClick={event => {
              event.preventDefault();
              void actions.discardCycle(entry).then(() => setConfirm(false));
            }}>
            Descartar ciclo
          </AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
  return { request, dialog, busy, progress, number };
}
