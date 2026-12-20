import { useState } from 'react';
import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { RotateCcw, Undo2 } from 'lucide-react';
import { useLibraryActions } from '@/hooks/useEntertainment';
import { useProductToday } from '@/hooks/useProductToday';
import { statusLabel } from '@/lib/entertainment';
import { canDiscardCycle, canStartCycle, cycleDuration, numericDate, rewatchVerb } from '@/lib/entertainment-item';
import { productDate } from '@/lib/product-time';
import type { ConsumptionRecord, LibraryCycle, LibraryEntry } from '@/types/entertainment';
import { ConsumptionStatusIcon } from '../EntryStatus';
import { useCycleDiscard } from './useCycleDiscard';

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

/** Ciclos de consumo: every cycle side by side, the new-cycle action and the notes kept by the earlier cycles. */
export function CycleSection({ entry, cycles, records }: { entry: LibraryEntry; cycles: LibraryCycle[]; records: ConsumptionRecord[] }) {
  const actions = useLibraryActions();
  const discard = useCycleDiscard(entry, records);
  const busy = discard.busy;
  const current = entry.cycle;
  if (!current) return <p className="text-sm text-muted-foreground">O primeiro ciclo começa no primeiro registro de progresso.</p>;
  const type = entry.item.type;
  // The detail lists every cycle; the entry in the cache is fresher right after a write.
  const rows = cycles.length ? cycles.map(cycle => (cycle.id === current.id ? current : cycle)) : [current];
  const count = rows.length;
  const earlierNotes = rows.filter(cycle => cycle.id !== current.id && cycle.notes);

  let act = null;
  if (canStartCycle(entry)) act = (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={() => void actions.startCycle(entry)}>
        <RotateCcw aria-hidden />{rewatchVerb(type)}
      </Button>
      <span className="flex-[1_1_14rem] text-xs text-muted-foreground">
        Abre o {current.number + 1}º ciclo do zero. O {current.number}º fica guardado com datas e nota.
      </span>
    </div>
  );
  else if (canDiscardCycle(entry)) act = (
    <div className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1.5">
      <Button type="button" variant="outline" size="sm" disabled={busy} onClick={discard.request}>
        <Undo2 aria-hidden />Descartar {current.number}º ciclo
      </Button>
      <span className="flex-[1_1_14rem] text-xs text-muted-foreground">
        Volta ao {current.number - 1}º ciclo como estava{discard.progress ? `. O progresso deste ciclo (${discard.progress}) é apagado` : ''}.
      </span>
    </div>
  );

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
              <TableHead scope="col">Duração</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {rows.map(cycle => {
              const ended = cycle.status === 'COMPLETED' || cycle.status === 'DROPPED';
              const state = statusLabel(cycle.status, type);
              const which = count > 1 ? `${cycle.number}º ciclo, ` : '';
              return (
                <TableRow key={cycle.id} className="hover:bg-transparent">
                  <TableCell className="tabular-nums">
                    {cycle.number}º{cycle.id === current.id && count > 1 && <span className="sr-only">, atual</span>}
                  </TableCell>
                  <TableCell>
                    <span className="inline-flex items-center gap-1.5 whitespace-nowrap text-xs">
                      <ConsumptionStatusIcon status={cycle.status} />
                      {cycle.completionType ? `${state}, ${COMPLETION[cycle.completionType]}` : state}
                    </span>
                  </TableCell>
                  <TableCell>
                    {cycle.startedOn
                      ? <DateCell label={`${which}Início`} value={cycle.startedOn} disabled={busy}
                          onPick={day => void actions.editCycle(entry, { startedOn: day }, cycle)} />
                      : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell>
                    {ended && cycle.finishedOn
                      ? <DateCell label={`${which}Conclusão`} value={cycle.finishedOn} disabled={busy}
                          onPick={day => void actions.editCycle(entry, { finishedOn: day }, cycle)} />
                      : <span className="text-muted-foreground">—</span>}
                  </TableCell>
                  <TableCell className="tabular-nums">{cycle.rating ?? '—'}</TableCell>
                  <TableCell className="tabular-nums text-muted-foreground">{cycleDuration(cycle, type)}</TableCell>
                </TableRow>
              );
            })}
          </TableBody>
        </Table>
      </div>
      <p className="mt-2 text-xs text-muted-foreground">
        Cada ciclo guarda a própria nota. O item mostra a última nota que você deu. Clique numa data para corrigi-la.
      </p>
      {act}
      {earlierNotes.length > 0 && (
        <div className="mt-4">
          <h3 className="mb-2 text-sm font-medium">Anotações dos ciclos anteriores</h3>
          <ul className="flex flex-col gap-2">
            {earlierNotes.map(cycle => (
              <li key={cycle.id} className="rounded-lg border bg-card p-3">
                <p className="text-xs text-muted-foreground">{cycle.number}º ciclo</p>
                <p className="mt-1 whitespace-pre-line text-sm [overflow-wrap:anywhere]">{cycle.notes}</p>
              </li>
            ))}
          </ul>
        </div>
      )}
      {discard.dialog}
    </>
  );
}
