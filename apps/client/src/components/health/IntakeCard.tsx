import { useState } from 'react';
import { Link } from 'react-router';
import { ArrowRight } from 'lucide-react';
import { RingArc } from '@/components/health/RingArc';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Button } from '@/components/ui/button';
import { NumberTicker } from '@/components/ui/number-ticker';
import { HEALTH_TABS, NO_RECORD, formatInt, missingNote } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { DailyGoal, Intake } from '@/types/health';

const DOT_COLUMNS = 6;
const DOTS = DOT_COLUMNS * DOT_COLUMNS;
const MACROS = [
  { key: 'proteinG', label: 'Proteína', short: 'Proteína', dot: 'bg-chart-3' },
  { key: 'carbsG', label: 'Carboidrato', short: 'Carbo', dot: 'bg-chart-4' },
  { key: 'fatG', label: 'Gordura', short: 'Gordura', dot: 'bg-chart-5' },
] as const;
type Macro = typeof MACROS[number];

const percentOf = (value: number | null, goal: number | undefined) => value === null || !goal ? null : Math.round((value / goal) * 100);

/** A 6×6 grid that fills from the bottom up. */
function DotMatrix({ percent, className }: { percent: number; className: string }) {
  const lit = Math.round((Math.min(100, percent) / 100) * DOTS);
  return (
    <span aria-hidden className="grid w-full max-w-[68px] grid-cols-6 gap-[3px]">
      {Array.from({ length: DOTS }, (_, index) => {
        const row = DOT_COLUMNS - 1 - Math.floor(index / DOT_COLUMNS);
        const order = row * DOT_COLUMNS + (index % DOT_COLUMNS);
        return <span key={index} className={cn('aspect-square w-full rounded-full', order < lit ? className : 'bg-foreground/10')} />;
      })}
    </span>
  );
}

function CaloriesDisc({ kcal, goal }: { kcal: number | null; goal?: number }) {
  const percent = percentOf(kcal, goal);
  const label = kcal === null
    ? 'Nenhuma caloria registrada hoje'
    : `${formatInt(kcal)}${goal ? ` de ${formatInt(goal)}` : ''} kcal consumidas hoje${percent === null ? '' : ` (${percent}%)`}`;
  return (
    <div role="img" aria-label={label} className="relative size-[88px] shrink-0 md:size-[108px]">
      <svg viewBox="0 0 108 108" className="size-full -rotate-90" aria-hidden>
        <circle cx="54" cy="54" r="49" strokeWidth="10" className="fill-card/80 stroke-foreground/10" />
        <RingArc center={54} radius={49} width={10} percent={percent ?? 0} className={percent !== null && percent > 100 ? 'stroke-now' : 'stroke-primary'} />
      </svg>
      <div aria-hidden className="absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-base font-bold leading-none tracking-tight tabular-nums md:text-lg">
          {kcal === null ? '—' : <NumberTicker value={kcal} />}
        </span>
        <span className="mt-1 text-2xs font-medium leading-none tabular-nums text-muted-foreground">
          {goal ? `de ${formatInt(goal)}` : 'kcal'}
        </span>
      </div>
    </div>
  );
}

function Reading({ macro, intake, goal }: { macro?: Macro; intake: Intake; goal: DailyGoal | null }) {
  const { nutrition } = intake;
  if (macro) {
    const value = nutrition?.[macro.key] ?? null;
    const percent = percentOf(value, goal?.[macro.key]);
    return (
      <>
        <strong className="font-semibold text-foreground">{macro.label}</strong>:{' '}
        {value === null ? NO_RECORD.toLowerCase() : `${formatInt(value)}${goal ? ` de ${goal[macro.key]}` : ''} g`}
        {percent !== null && ` · ${percent}%`}
      </>
    );
  }
  if (!nutrition) return <>Nenhum alimento registrado hoje.</>;
  if (!goal) return <>Sem meta de calorias para comparar.</>;
  const left = Math.round(goal.kcal - nutrition.kcal);
  return (
    <>
      <strong className="font-semibold text-foreground">{formatInt(Math.abs(left))} kcal</strong>{' '}
      {left < 0 ? 'acima da meta' : 'restam hoje'}
    </>
  );
}

/** The food of today: calories in the disc and one matrix of dots for each macro. Going over the goal is not an error. */
export function IntakeCard({ intake, goal }: { intake: Intake; goal: DailyGoal | null }) {
  const [active, setActive] = useState<Macro | undefined>();
  const partial = missingNote(intake.missing);
  return (
    <div onPointerLeave={() => setActive(undefined)} className="flex flex-col gap-4 rounded-2xl border border-border/75 bg-muted/35 p-4 md:p-5">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-sm font-semibold tracking-tight">Alimentos de hoje</h2>
        {HEALTH_TABS.diet && (
          <Button asChild variant="ghost" size="icon" className="relative size-7 max-md:min-h-0 max-md:min-w-0 after:absolute after:-inset-2">
            <Link to={HEALTH_TABS.diet} aria-label="Abrir diário alimentar"><ArrowRight aria-hidden /></Link>
          </Button>
        )}
      </div>
      <div className="flex items-center gap-3 md:gap-6">
        <CaloriesDisc kcal={intake.nutrition?.kcal ?? null} goal={goal?.kcal} />
        <div className="grid min-w-0 flex-1 grid-cols-3 gap-2 md:gap-4">
          {MACROS.map(macro => {
            const value = intake.nutrition?.[macro.key] ?? null;
            const percent = percentOf(value, goal?.[macro.key]);
            return (
              <SurfaceButton
                key={macro.key}
                aria-pressed={active === macro}
                onPointerEnter={() => setActive(macro)}
                onFocus={() => setActive(macro)}
                onBlur={() => setActive(undefined)}
                onClick={() => setActive(macro)}
                className={cn('flex min-w-0 flex-col items-start gap-2 rounded-lg p-0.5', active && active !== macro && 'opacity-40')}
              >
                <span className="block min-w-0 max-w-full leading-tight">
                  <span className="flex items-center gap-1 text-2xs text-muted-foreground">
                    <span aria-hidden className={cn('size-1.5 shrink-0 rounded-full', macro.dot)} />
                    <span className="truncate md:hidden">{macro.short}</span>
                    <span className="truncate max-md:hidden">{macro.label}</span>
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold tabular-nums">
                    {value === null ? <><span aria-hidden>—</span><span className="sr-only">{NO_RECORD}</span></> : `${formatInt(value)} g`}
                  </span>
                  {percent !== null && <span className="sr-only">de {goal![macro.key]} g, {percent}%</span>}
                </span>
                <DotMatrix percent={percent ?? 0} className={macro.dot} />
              </SurfaceButton>
            );
          })}
        </div>
      </div>
      <div className="border-t border-border/55 pt-3 text-xs tabular-nums text-muted-foreground">
        <p role="status"><Reading macro={active} intake={intake} goal={goal} /></p>
        {partial && <p className="mt-1">{partial}</p>}
      </div>
    </div>
  );
}
