import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Ellipsis, Layers2, RotateCcw, Trash2, Undo2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLibraryActions } from '@/hooks/useEntertainment';
import { canDiscardCycle, canStartCycle, rewatchVerb } from '@/lib/entertainment-item';
import type { ConsumptionRecord, LibraryCycle, LibraryEntry } from '@/types/entertainment';
import { AddToCollectionDialog } from '../collections/CollectionDialogs';
import { EntryMarks } from '../EntryMarks';
import { RatingPopover } from '../RatingPopover';
import { useCycleDiscard } from './useCycleDiscard';

/**
 * The item page's header: Avaliar once a cycle started, Favoritar, Fixar no topo and Mais ações, which adds the entry
 * to a collection and also opens a new cycle (Reassistir, Rejogar, Reler) or discards the one just opened.
 */
export function ItemHeaderActions({ entry, cycles, records }: { entry: LibraryEntry; cycles: LibraryCycle[]; records: ConsumptionRecord[] }) {
  const actions = useLibraryActions();
  const discard = useCycleDiscard(entry, records);
  const busy = discard.busy;
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);
  const [adding, setAdding] = useState(false);

  async function remove() {
    const result = await actions.remove(entry);
    setConfirm(false);
    if (result.ok) void navigate('/entertainment/library');
  }

  return (
    <>
      <RatingPopover entry={entry} cycles={cycles} variant="button" />
      <EntryMarks entry={entry} />
      <DropdownMenu>
        <Tooltip>
          <TooltipTrigger asChild>
            <DropdownMenuTrigger asChild>
              <Button type="button" variant="ghost" size="icon" className="size-7" aria-label="Mais ações"><Ellipsis aria-hidden /></Button>
            </DropdownMenuTrigger>
          </TooltipTrigger>
          <TooltipContent>Mais ações</TooltipContent>
        </Tooltip>
        <DropdownMenuContent align="end">
          <DropdownMenuItem className="gap-2" onSelect={() => setAdding(true)}>
            <Layers2 aria-hidden className="size-4" />Adicionar à coleção
          </DropdownMenuItem>
          {canStartCycle(entry) && (
            <DropdownMenuItem className="gap-2" disabled={busy} onSelect={() => void actions.startCycle(entry)}>
              <RotateCcw aria-hidden className="size-4" />{rewatchVerb(entry.item.type)}
            </DropdownMenuItem>
          )}
          {canDiscardCycle(entry) && (
            <DropdownMenuItem className="gap-2" disabled={busy} onSelect={discard.request}>
              <Undo2 aria-hidden className="size-4" />Descartar {discard.number}º ciclo
            </DropdownMenuItem>
          )}
          <DropdownMenuSeparator />
          <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onSelect={() => setConfirm(true)}>
            <Trash2 aria-hidden className="size-4" />Remover da lista
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>
      <AlertDialog open={confirm} onOpenChange={setConfirm}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Remover {entry.item.title} da lista?</AlertDialogTitle>
            <AlertDialogDescription>Os ciclos, registros e anotações deste item serão apagados.</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancelar</AlertDialogCancel>
            <AlertDialogAction disabled={busy} onClick={event => { event.preventDefault(); void remove(); }}
              className="bg-destructive text-destructive-foreground hover:bg-destructive/90">Remover</AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
      {discard.dialog}
      {adding && <AddToCollectionDialog entry={entry} onClose={() => setAdding(false)} />}
    </>
  );
}
