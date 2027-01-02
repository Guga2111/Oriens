import { useEffect, useRef } from 'react';
import { Burst } from '@/components/health/live/Burst';
import { Button } from '@/components/ui/button';
import { LineShadowText } from '@/components/ui/line-shadow-text';
import { NumberTicker } from '@/components/ui/number-ticker';
import { SuccessCheck } from '@/components/ui/success-check';
import { useLatest } from '@/hooks/useLatest';
import { formatInt } from '@/lib/health';
import { after } from '@/lib/motion';
import type { WorkoutTotals } from '@/types/health';

const VISIBLE_MS = 3600;
const RING_START = 150;
const RING_MS = 900;
/** The check comes in when the last segment lights up. */
const CLOSE_AT = RING_START + RING_MS;
const RADIUS = 84;
const AROUND = 2 * Math.PI * RADIUS;

/** Each set of the workout is a segment: the ones done light up in order and the ring ends in the check. */
function SetRing({ done, total }: { done: number; total: number }) {
  const step = AROUND / total;
  const dash = step - Math.min(6, step * 0.3);
  return (
    <svg viewBox="0 0 192 192" className="absolute inset-0 size-full -rotate-90" aria-hidden>
      {Array.from({ length: total }, (_, index) => {
        const segment = { cx: 96, cy: 96, r: RADIUS, fill: 'none', strokeWidth: 10, strokeDasharray: `${dash} ${AROUND - dash}`, strokeDashoffset: -index * step };
        return (
          <g key={index}>
            <circle {...segment} className="stroke-muted" />
            {index < done && <circle {...segment} className="t-segment stroke-primary" style={after(RING_START + (index / done) * RING_MS)} />}
          </g>
        );
      })}
    </svg>
  );
}

/** Opens the result of a workout that has just ended. Leaves by itself, or by a touch, Enter or Esc. */
export function FinishCelebration({ name, totals, onDone }: { name: string; totals: WorkoutTotals; onDone: () => void }) {
  const button = useRef<HTMLButtonElement>(null);
  const onDoneRef = useLatest(onDone);
  useEffect(() => {
    button.current?.focus({ preventScroll: true });
    const timer = window.setTimeout(() => onDoneRef.current(), VISIBLE_MS);
    const press = (event: KeyboardEvent) => { if (event.key === 'Escape') onDoneRef.current(); };
    window.addEventListener('keydown', press);
    return () => { window.clearTimeout(timer); window.removeEventListener('keydown', press); };
  }, [onDoneRef]);
  return (
    <main onClick={onDone} className="flex h-dvh flex-col items-center justify-center overflow-hidden bg-card px-6 text-center text-card-foreground">
      <div className="t-close-ring relative flex size-48 items-center justify-center" style={after(CLOSE_AT)}>
        <Burst delay={CLOSE_AT} />
        <SetRing done={totals.doneSets} total={totals.totalSets} />
        <span className="t-pop relative flex size-24 items-center justify-center rounded-full bg-primary text-primary-foreground" style={after(CLOSE_AT - 50)}>
          <SuccessCheck className="size-12" />
        </span>
      </div>
      <div className="t-rise mt-8" role="status" style={after(CLOSE_AT + 100)}>
        <h1 className="text-4xl font-bold tracking-tight">Treino <LineShadowText>concluído</LineShadowText></h1>
        <p className="mt-2 break-words text-sm text-muted-foreground">{name}</p>
      </div>
      <p className="t-rise mt-6 text-5xl font-semibold leading-none tabular-nums tracking-tight" style={after(CLOSE_AT + 200)}>
        <NumberTicker value={totals.volumeKg} format={formatInt} delay={CLOSE_AT + 200} />
        <span className="ml-1.5 text-xl font-medium tracking-normal text-muted-foreground">kg</span>
      </p>
      <p className="t-rise mt-3 text-sm tabular-nums text-muted-foreground" style={after(CLOSE_AT + 350)}>{totals.doneSets} de {totals.totalSets} séries</p>
      <div className="t-rise mt-8" style={after(CLOSE_AT + 500)}>
        <Button ref={button} type="button" variant="secondary" className="h-11 px-6">Ver resultado</Button>
      </div>
    </main>
  );
}
