import type { ReactNode } from 'react';
import { Link } from 'react-router';
import { Droplet } from 'lucide-react';
import { RingArc } from '@/components/health/RingArc';
import { Button } from '@/components/ui/button';
import { NumberTicker } from '@/components/ui/number-ticker';
import { Progress } from '@/components/ui/progress';
import { MACROS } from '@/lib/diet';
import { HEALTH_TABS, NO_RECORD, formatInt, formatLiters, missingNote } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { DietDay } from '@/types/health';

const GLASS_ML = 250;
const MAX_GLASSES = 24;
const WATER_ML = [250, 500];
const signed = (value: number) => `${value > 0 ? '+' : ''}${formatInt(Math.abs(value))}`;
const amount = (value: number | null | undefined) => (value == null ? '—' : formatInt(value));

/** What is left for the goal. Going over it is a number in amber, never an error. */
function Headline({ intake, goal }: Pick<DietDay, 'intake' | 'goal'>) {
  const eaten = intake.nutrition;
  const delta = eaten && goal ? Math.round(eaten.kcal) - goal.kcal : null;
  const over = delta !== null && delta > 0;
  return (
    <div>
      <p className="text-4xl font-semibold leading-none tracking-tight tabular-nums desktop:text-5xl">
        {!eaten ? <span className="text-2xl">{NO_RECORD}</span> : delta === null ? <NumberTicker value={eaten.kcal} /> : <NumberTicker value={delta} from={-goal!.kcal} format={signed} />}
        {eaten && (
          <span className={cn('ml-1.5 text-sm font-medium tracking-normal', over ? 'text-now' : 'text-muted-foreground')}>
            {delta === null ? 'kcal' : over ? 'kcal acima' : 'kcal restam'}
          </span>
        )}
      </p>
      {goal ? (
        <>
          <p className="mt-2 text-xs tabular-nums text-muted-foreground">
            {eaten ? `${formatInt(eaten.kcal)} de ` : 'Meta de '}{formatInt(goal.kcal)} kcal · Fibras {amount(eaten?.fiberG)}/{formatInt(goal.fiberG)} g
          </p>
          <Progress value={Math.min(100, ((eaten?.kcal ?? 0) / goal.kcal) * 100)} aria-label="Calorias do dia"
            aria-valuetext={eaten ? `${formatInt(eaten.kcal)} de ${formatInt(goal.kcal)} kcal` : NO_RECORD} className={cn('mt-3 h-1.5', over && '[&>div]:bg-now')} />
        </>
      ) : (
        <p className="mt-2 text-xs text-muted-foreground">
          Sem metas para comparar. <Link to={HEALTH_TABS.summary!} className="underline underline-offset-2 hover:text-foreground">Defina as suas no Resumo</Link>
        </p>
      )}
    </div>
  );
}

function MacroRing({ macro, intake, goal }: { macro: (typeof MACROS)[number] } & Pick<DietDay, 'intake' | 'goal'>) {
  const value = intake.nutrition?.[macro.key] ?? null;
  const target = goal?.[macro.key];
  const left = value === null || target === undefined ? null : Math.round(target) - Math.round(value);
  const over = left !== null && left < 0;
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className="relative size-20 desktop:size-[88px]">
        <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden>
          <circle cx="40" cy="40" r="35" fill="none" strokeWidth="6" className="stroke-muted" />
          {/* More protein than the goal is not something to notice. */}
          <RingArc center={40} radius={35} width={6} percent={value !== null && target ? (value / target) * 100 : 0} className={over && macro.key !== 'proteinG' ? 'stroke-now' : macro.stroke} />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-semibold leading-none tabular-nums">
            {value === null ? <><span aria-hidden>—</span><span className="sr-only">{NO_RECORD}</span></>
              : <>{left === null ? formatInt(value) : `${over ? '+' : ''}${formatInt(Math.abs(left))}`}<span className="text-xs font-medium text-muted-foreground">g</span></>}
          </span>
          {left !== null && <span className="mt-1 text-2xs leading-none text-muted-foreground">{over ? 'acima' : 'faltam'}</span>}
        </div>
      </div>
      <div>
        <div className="text-xs font-medium">{macro.label}</div>
        {target !== undefined && <div className="text-2xs tabular-nums text-muted-foreground">{amount(value)} de {formatInt(target)} g</div>}
      </div>
    </div>
  );
}

function Water({ water, goal, onAdd }: { water: DietDay['water']; goal?: number; onAdd: ((amountMl: number, at: number) => void) | null }) {
  const total = water.totalMl ?? 0;
  const glasses = goal ? Math.min(MAX_GLASSES, Math.ceil(goal / GLASS_ML)) : 0;
  return (
    <div className="flex items-center gap-3 desktop:w-full desktop:max-w-md">
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <div className="flex flex-wrap items-baseline justify-between gap-x-2 text-xs text-muted-foreground">
          <h2 className="inline-flex items-center gap-1"><Droplet className="size-3 self-center text-chart-4" aria-hidden />Água</h2>
          <span role="status" className="tabular-nums"><strong className="font-semibold text-foreground">{water.totalMl === null ? NO_RECORD : formatLiters(total)}</strong>{goal && ` / ${formatLiters(goal)}`}</span>
        </div>
        {glasses > 0 && (
          <div className="flex gap-1" aria-hidden>
            {Array.from({ length: glasses }, (_, index) => <span key={index} className={cn('h-3 flex-1 rounded-sm transition-colors motion-reduce:transition-none', total >= ((index + 1) * goal!) / glasses ? 'bg-chart-4' : 'bg-muted')} />)}
          </div>
        )}
      </div>
      {onAdd && (
        <div className="flex shrink-0 gap-1.5">
          {WATER_ML.map(ml => <Button key={ml} type="button" size="sm" variant="secondary" aria-label={`Adicionar ${ml} ml de água`} onClick={event => onAdd(ml, event.timeStamp)} className="px-3 tabular-nums max-md:min-h-11">+{ml} ml</Button>)}
        </div>
      )}
    </div>
  );
}

/** The top of the Dieta: how much is left of each goal, the water in glasses and the shortcuts. */
export function DaySummary({ day, onWater, actions }: { day: DietDay; onWater: ((amountMl: number, at: number) => void) | null; actions: ReactNode }) {
  const partial = missingNote(day.intake.missing);
  return (
    <section data-tour="health-diet" aria-label="Resumo nutricional do dia" className="flex flex-col gap-4 desktop:rounded-lg desktop:border desktop:border-border desktop:bg-card desktop:p-5">
      <div className="flex flex-col gap-5 desktop:flex-row desktop:items-center desktop:justify-between desktop:gap-10">
        <div className="desktop:w-72"><Headline intake={day.intake} goal={day.goal} /></div>
        <div className="grid grid-cols-3 gap-2 desktop:gap-8">{MACROS.map(macro => <MacroRing key={macro.key} macro={macro} intake={day.intake} goal={day.goal} />)}</div>
      </div>
      {partial && <p className="text-xs text-muted-foreground">{partial}</p>}
      <div className="flex flex-col justify-between gap-4 desktop:flex-row desktop:items-center desktop:gap-6 desktop:border-t desktop:border-border/70 desktop:pt-4">
        <Water water={day.water} goal={day.goal?.waterMl} onAdd={onWater} />
        {actions}
      </div>
    </section>
  );
}
