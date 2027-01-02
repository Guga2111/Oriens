import { useEffect, useState } from 'react';
import { Timer } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLatest } from '@/hooks/useLatest';
import { useNow } from '@/hooks/useNow';
import type { LiveSession, Rest } from '@/lib/live-session';
import { clock } from '@/lib/workout';

const STEP_MS = 15_000;

/** The rest between sets, within reach of the thumb. It is counted by the instant it ends. */
export function RestTimer({ rest, live }: { rest: Rest | null; live: LiveSession }) {
  const now = useNow(rest !== null);
  // A rest that has just started is newer than the last tick.
  const left = rest ? Math.min(rest.totalMs, rest.endsAt - now) : 0;
  const over = rest !== null && left <= 0;
  const [finished, setFinished] = useState(false);
  // Without a rest it keeps what the last one left, as its end is still to be read out.
  if (rest && finished !== over) setFinished(over);
  const liveRef = useLatest(live);
  useEffect(() => { if (over) liveRef.current.skipRest(); }, [over, liveRef]);
  const actions = [
    { label: '−15 s', name: '−15 s no descanso', run: () => live.adjustRest(-STEP_MS) },
    { label: '+15 s', name: '+15 s no descanso', run: () => live.adjustRest(STEP_MS) },
    { label: 'Pular', name: 'Pular descanso', run: live.skipRest },
  ];
  return (
    <>
      <span role="status" className="sr-only">{finished ? 'Descanso terminado' : ''}</span>
      {rest && !over && (
        <div role="timer" aria-label="Descanso entre séries"
          className="pointer-events-auto relative flex w-full items-center gap-2 overflow-hidden rounded-lg border border-border bg-popover px-3.5 py-2.5 text-popover-foreground shadow-lg">
          <div aria-hidden className="absolute inset-x-0 top-0 h-0.5 bg-muted">
            <div className="h-full bg-primary transition-[width] duration-300" style={{ width: `${(left / rest.totalMs) * 100}%` }} />
          </div>
          <Timer className="size-4 shrink-0 text-primary" aria-hidden />
          <span className="min-w-14 text-lg font-semibold tabular-nums">{clock(Math.ceil(left / 1000))}</span>
          <span className="text-xs text-muted-foreground max-md:sr-only">Descanso</span>
          <div className="ml-auto flex items-center gap-1.5">
            {actions.map(({ label, name, run }) => (
              <Button key={label} type="button" variant="secondary" size="sm" className="h-11 px-3" aria-label={name} onClick={run}>{label}</Button>
            ))}
          </div>
        </div>
      )}
    </>
  );
}
