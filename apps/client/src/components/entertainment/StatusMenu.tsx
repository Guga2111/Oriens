import { useId, useState } from 'react';
import { BookOpen, Check, Timer } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuChipTrigger, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuRadioGroup,
  DropdownMenuRadioItem, DropdownMenuSeparator,
} from '@/components/ui/dropdown-menu';
import { FieldLabel, FieldLegend, FieldSet } from '@/components/ui/field';
import { RadioGroup, RadioGroupItem } from '@/components/ui/radio-group';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { STATUSES, entryStatusLabel, quickActionOf, statusLabel } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { CompletionType, ConsumptionStatus, LibraryEntry } from '@/types/entertainment';
import { PageDialog, SessionDialog } from './EntryDialogs';
import { ConsumptionStatusIcon, EntryStatus } from './EntryStatus';

/**
 * The state as an editable chip that reads as plain text at rest. Its menu starts with the entry's quick action (mark
 * the next episode, log a session, update the page or mark as watched) and then changes the state; a game asks how it
 * was finished.
 */
export function StatusMenu({ entry, chip = false }: {
  entry: LibraryEntry;
  /** On the item page: a bordered chip with only the states, since the page shows the quick action itself. */
  chip?: boolean;
}) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const [dialog, setDialog] = useState<'finish' | 'session' | 'page' | null>(null);
  const kind = chip ? null : quickActionOf(entry);
  const quick = kind && {
    'next-episode': { icon: Check, label: `Marcar ep. ${entry.nextEpisode?.episode}`, act: () => void actions.markNextEpisode(entry) },
    session: { icon: Timer, label: 'Registrar sessão', act: () => setDialog('session') },
    page: { icon: BookOpen, label: 'Atualizar página', act: () => setDialog('page') },
    watched: { icon: Check, label: 'Marcar como assistido', act: () => void actions.markWatched(entry) },
  }[kind];
  const pick = (value: string) => {
    const status = STATUSES.find(item => item === value);
    if (!status || status === entry.status) return;
    if (status === 'COMPLETED' && entry.item.type === 'GAME') setDialog('finish');
    else void actions.setStatus(entry, status);
  };

  return (
    <>
      <DropdownMenu>
        <DropdownMenuChipTrigger quiet={!chip} disabled={busy}
          aria-label={`Estado: ${chip ? statusLabel(entry.status, entry.item.type) : entryStatusLabel(entry)}. Alterar estado`}
          className={cn('relative z-10', chip
            // The chip keeps the prototype's height on phones; its touch area grows past it instead.
            ? 'after:absolute after:-inset-y-2 after:inset-x-0 max-md:min-h-0 [&>span_svg]:size-3'
            : '[&>span_svg]:size-3.5')}>
          {chip
            // The item page tells “Aguardando lançamento” beside the episodes; its chip names the state itself.
            ? <span className="inline-flex min-w-0 items-center gap-1.5 whitespace-nowrap text-xs">
                <ConsumptionStatusIcon status={entry.status} /><span className="min-w-0 truncate">{statusLabel(entry.status, entry.item.type)}</span>
              </span>
            : <EntryStatus entry={entry} className="min-w-0" />}
        </DropdownMenuChipTrigger>
        <DropdownMenuContent align="start">
          {quick && <>
            <DropdownMenuItem className="gap-2" onSelect={quick.act}><quick.icon aria-hidden className="size-4" />{quick.label}</DropdownMenuItem>
            <DropdownMenuSeparator />
          </>}
          <DropdownMenuLabel>Estado</DropdownMenuLabel>
          <DropdownMenuRadioGroup value={entry.status} onValueChange={pick}>
            {STATUSES.map((status: ConsumptionStatus) => (
              <DropdownMenuRadioItem key={status} value={status} className="gap-2">
                <ConsumptionStatusIcon status={status} className="size-4" />
                {statusLabel(status, entry.item.type)}
              </DropdownMenuRadioItem>
            ))}
          </DropdownMenuRadioGroup>
        </DropdownMenuContent>
      </DropdownMenu>
      <GameFinishDialog entry={entry} open={dialog === 'finish'} onOpenChange={open => setDialog(open ? 'finish' : null)}
        onFinish={completion => { setDialog(null); void actions.setStatus(entry, 'COMPLETED', completion); }} />
      {dialog === 'session' && <SessionDialog entry={entry} onClose={() => setDialog(null)} />}
      {dialog === 'page' && <PageDialog entry={entry} onClose={() => setDialog(null)} />}
    </>
  );
}

export function GameFinishDialog({ entry, open, onOpenChange, onFinish }: {
  entry: LibraryEntry; open: boolean; onOpenChange: (open: boolean) => void; onFinish: (completion: CompletionType) => void;
}) {
  const id = useId();
  const [completion, setCompletion] = useState<CompletionType>('MAIN');
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} title={`Concluir ${entry.item.title}`}
      footer={<>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>Cancelar</Button>
        <Button type="submit" form={id}>Concluir</Button>
      </>}>
      <form id={id} noValidate onSubmit={event => { event.preventDefault(); onFinish(completion); }}>
        <FieldSet>
          <FieldLegend variant="label">Como você zerou?</FieldLegend>
          <RadioGroup value={completion} onValueChange={value => setCompletion(value === 'FULL' ? 'FULL' : 'MAIN')} className="gap-3">
            {([['MAIN', 'História principal'], ['FULL', '100%']] as const).map(([value, label]) => (
              <FieldLabel key={value} className="flex items-center gap-2 font-normal">
                <RadioGroupItem value={value} />{label}
              </FieldLabel>
            ))}
          </RadioGroup>
        </FieldSet>
      </form>
    </ResponsiveDialog>
  );
}
