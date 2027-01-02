import { CloudOff } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { dayLabel } from '@/lib/diet';
import type { DietWriter, PendingWrite } from '@/lib/diet-writer';

/** Names everything that was not saved, also of another day, until it is sent again or given up. */
export function PendingNotice({ pending, writer, date, today }: { pending: readonly PendingWrite[]; writer: DietWriter; date: string; today: string }) {
  const stuck = pending.filter(({ state }) => state !== 'waiting');
  if (!stuck.length) return null;
  return (
    <div className="sticky top-2 z-20 flex flex-col gap-2">
      {stuck.map(({ id, write, state, message }) => (
        <div key={id} role="alert" className="flex flex-wrap items-center gap-x-2.5 gap-y-1 rounded-lg border border-now/40 bg-popover px-3.5 py-2 text-xs text-popover-foreground shadow-lg">
          <CloudOff className="size-4 shrink-0 text-now" aria-hidden />
          <span className="min-w-0 flex-1 basis-52">
            <strong className="font-semibold">{write.failure}</strong>{write.date !== date && ` Em ${dayLabel(write.date, today, false)}.`} {message}
          </span>
          <span className="ml-auto flex gap-1">
            <Button type="button" size="sm" variant="ghost" className="max-md:min-h-11" onClick={() => writer.discard(id)} aria-label={`Descartar: ${write.failure}`}>Descartar</Button>
            <Button type="button" size="sm" variant="secondary" className="max-md:min-h-11" onClick={() => writer.retry(id)}>{state === 'conflict' ? 'Fazer mesmo assim' : 'Tentar de novo'}</Button>
          </span>
        </div>
      ))}
    </div>
  );
}
