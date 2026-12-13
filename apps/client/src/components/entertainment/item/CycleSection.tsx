import { useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import { statusLabel } from '@/lib/entertainment';
import { numericDate } from '@/lib/entertainment-item';
import { productDate } from '@/lib/product-time';
import type { LibraryEntry } from '@/types/entertainment';
import { ConsumptionStatusIcon } from '../EntryStatus';

const COMPLETION = { MAIN: 'história principal', FULL: '100%' } as const;

/** A cycle date that opens a calendar to correct it; future days are out, as the API refuses them. */
function DateCell({ label, value, onPick, disabled }: { label: string; value: string; onPick: (day: string) => void; disabled: boolean }) {
  const [open, setOpen] = useState(false);
  const today = useProductToday();
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={disabled} aria-label={`${label}: ${numericDate(value)}. Alterar data`}
          className="-ml-2 border-transparent bg-transparent px-2 font-normal tabular-nums text-muted-foreground hover:border-input hover:bg-background data-[state=open]:border-input data-[state=open]:bg-background">
          {numericDate(value)}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-auto p-0" aria-label={label}>
        <Calendar mode="single" locale={ptBR} selected={productDate(value)} defaultMonth={productDate(value)}
          disabled={{ after: productDate(today) }}
          onSelect={day => { if (!day) return; setOpen(false); onPick(format(day, 'yyyy-MM-dd')); }} />
      </PopoverContent>
    </Popover>
  );
}

/** Ciclos de consumo: in the MVP the one cycle, with its state, editable start and finish dates, and rating. */
export function CycleSection({ entry }: { entry: LibraryEntry }) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const cycle = entry.cycle;
  if (!cycle) return <p className="text-sm text-muted-foreground">O primeiro ciclo começa no primeiro registro de progresso.</p>;
  const ended = cycle.status === 'COMPLETED' || cycle.status === 'DROPPED';
  const state = statusLabel(cycle.status, entry.item.type);
  return (
    <>
      <div className="rounded-lg border bg-card">
        <Table aria-label="Ciclos de consumo"
          className="table-fixed [&_td:not(:last-child)]:border-r [&_td]:px-3 [&_td]:py-1 [&_th:not(:last-child)]:border-r [&_th]:h-11 [&_th]:whitespace-nowrap [&_th]:px-3 [&_th]:text-xs [&_tbody_tr]:h-11 [&_thead]:bg-muted/50">
          <TableHeader>
            <TableRow>
              <TableHead scope="col">Ciclo</TableHead>
              <TableHead scope="col">Estado</TableHead>
              <TableHead scope="col">Início</TableHead>
              <TableHead scope="col">Conclusão</TableHead>
              <TableHead scope="col">Nota</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            <TableRow className="hover:bg-transparent">
              <TableCell className="tabular-nums">{cycle.number}º</TableCell>
              <TableCell>
                <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
                  <ConsumptionStatusIcon status={cycle.status} />
                  {cycle.completionType ? `${state}, ${COMPLETION[cycle.completionType]}` : state}
                </span>
              </TableCell>
              <TableCell>
                {cycle.startedOn
                  ? <DateCell label="Início" value={cycle.startedOn} disabled={busy} onPick={day => void actions.editCycle(entry, { startedOn: day })} />
                  : <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell>
                {ended && cycle.finishedOn
                  ? <DateCell label="Conclusão" value={cycle.finishedOn} disabled={busy} onPick={day => void actions.editCycle(entry, { finishedOn: day })} />
                  : <span className="text-muted-foreground">—</span>}
              </TableCell>
              <TableCell className="tabular-nums">{cycle.rating ?? '—'}</TableCell>
            </TableRow>
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">Cada ciclo guarda a própria nota. Clique numa data para corrigi-la.</p>
    </>
  );
}
