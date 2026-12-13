import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Ellipsis, Trash2 } from 'lucide-react';
import {
  AlertDialog, AlertDialogAction, AlertDialogCancel, AlertDialogContent, AlertDialogDescription, AlertDialogFooter,
  AlertDialogHeader, AlertDialogTitle,
} from '@/components/ui/alert-dialog';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import type { LibraryEntry } from '@/types/entertainment';
import { EntryMarks } from '../EntryMarks';
import { RatingPopover } from '../RatingPopover';

/** The item page's header: Avaliar once a cycle started, Favoritar, Fixar no topo and Mais ações. */
export function ItemHeaderActions({ entry }: { entry: LibraryEntry }) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const navigate = useNavigate();
  const [confirm, setConfirm] = useState(false);

  async function remove() {
    const result = await actions.remove(entry);
    setConfirm(false);
    if (result.ok) void navigate('/entertainment/library');
  }

  return (
    <>
      <RatingPopover entry={entry} variant="button" />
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
    </>
  );
}
