import { useState } from 'react';
import { ptBR } from 'date-fns/locale';
import { format } from 'date-fns';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Calendar } from '@/components/ui/calendar';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { parseLocalDate } from '@/lib/date';
import { FIRST_DAY, dayLabel, lastDay, shiftDay } from '@/lib/diet';

const STEP = 'relative size-6 rounded-md after:absolute after:-inset-y-2.5 max-md:min-h-0 max-md:min-w-0 max-md:w-9';

/** The day on screen: one back, one ahead, or any other in the calendar. */
export function DayStepper({ date, today, compact, onDate }: { date: string; today: string; compact: boolean; onDate: (date: string) => void }) {
  const [open, setOpen] = useState(false);
  const last = lastDay(today);
  const selected = parseLocalDate(date)!;
  return (
    <div role="group" aria-label="Dia" className="inline-flex h-7 items-center rounded-lg bg-muted p-0.5">
      <Button type="button" size="icon" variant="ghost" aria-label="Dia anterior" disabled={date <= FIRST_DAY} onClick={() => onDate(shiftDay(date, -1))} className={`${STEP} after:-left-2.5 after:right-0`}><ChevronLeft aria-hidden /></Button>
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>
          <Button type="button" variant="ghost" size="sm" className="relative h-6 px-1.5 font-normal after:absolute after:-inset-y-2.5 after:inset-x-0 max-md:min-h-0"><span className="sr-only">Escolher o dia: </span>{dayLabel(date, today, compact)}</Button>
        </PopoverTrigger>
        <PopoverContent align="end" className="w-auto p-0">
          <Calendar mode="single" locale={ptBR} selected={selected} defaultMonth={selected} disabled={{ before: parseLocalDate(FIRST_DAY)!, after: parseLocalDate(last)! }} initialFocus
            onSelect={day => { if (day) onDate(format(day, 'yyyy-MM-dd')); setOpen(false); }} />
          {date !== today && <div className="border-t border-border p-2"><Button type="button" variant="ghost" size="sm" className="w-full max-md:min-h-11" onClick={() => { onDate(today); setOpen(false); }}>Ir para hoje</Button></div>}
        </PopoverContent>
      </Popover>
      <Button type="button" size="icon" variant="ghost" aria-label="Próximo dia" disabled={date >= last} onClick={() => onDate(shiftDay(date, 1))} className={`${STEP} after:-right-2.5 after:left-0`}><ChevronRight aria-hidden /></Button>
    </div>
  );
}
