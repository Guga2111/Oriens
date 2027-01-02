import { useState } from 'react';
import { Check } from 'lucide-react';
import { RingArc } from '@/components/health/RingArc';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { Badge } from '@/components/ui/badge';
import { GOAL_COLORS, type WeekProps } from '@/components/health/week';
import { NO_RECORD, dayAndMonth, dayGoals, describeDay, didTrain, formatInt, longDay, weekday, type GoalKey, type GoalProgress } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { NextWorkout, PulseDay } from '@/types/health';

const RADIUS: Record<GoalKey, number> = { workout: 58, protein: 44, water: 30 };

function Rings({ goals, score, hot, onHot, label }: {
  goals: GoalProgress[]; score: number | null; hot?: GoalKey; onHot: (key: GoalKey) => void; label: string;
}) {
  const focused = goals.find(goal => goal.key === hot);
  const percent = focused ? focused.percent : score;
  return (
    <div className="relative mx-auto flex size-[152px] items-center justify-center">
      <svg viewBox="0 0 152 152" className="size-full -rotate-90" role="img" aria-label={label}>
        {goals.map(goal => (
          <g key={goal.key} onPointerEnter={() => onHot(goal.key)} className={cn(hot && hot !== goal.key && 'opacity-20')}>
            <circle cx="76" cy="76" r={RADIUS[goal.key]} fill="none" strokeWidth={10} strokeOpacity={0.16} className={GOAL_COLORS[goal.key].stroke} />
            <RingArc center={76} radius={RADIUS[goal.key]} width={10} percent={goal.percent ?? 0} className={GOAL_COLORS[goal.key].stroke} />
          </g>
        ))}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
        <span className="text-lg font-semibold leading-none tabular-nums">{percent === null ? '—' : `${percent}%`}</span>
        <span className="mt-1 text-2xs font-medium text-muted-foreground">{focused ? focused.label : 'metas'}</span>
      </div>
    </div>
  );
}

function GoalList({ goals, hot, onHot }: { goals: GoalProgress[]; hot?: GoalKey; onHot: (key?: GoalKey) => void }) {
  return (
    <div className="flex flex-col gap-1">
      {goals.map(goal => (
        <SurfaceButton
          key={goal.key}
          aria-pressed={hot === goal.key}
          onPointerEnter={() => onHot(goal.key)}
          onFocus={() => onHot(goal.key)}
          onBlur={() => onHot(undefined)}
          onClick={() => onHot(goal.key)}
          className={cn('flex items-center gap-2.5 rounded-lg px-2.5 py-2', hot === goal.key && 'bg-muted')}
        >
          <span aria-hidden className={cn('size-2 shrink-0 rounded-full', GOAL_COLORS[goal.key].dot)} />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium">{goal.label}</span>
            <span className="block truncate text-2xs text-muted-foreground">{goal.detail}</span>
          </span>
          <strong className="max-w-[50%] truncate text-xs font-semibold tabular-nums">{goal.value}</strong>
          <span className="sr-only">{goal.percent === null ? '' : `, ${goal.percent}%`}</span>
        </SurfaceButton>
      ))}
    </div>
  );
}

function WeekBars({ days, selected, onSelect }: WeekProps) {
  return (
    <>
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Últimos 7 dias">
        {days.map(day => {
          const chosen = day.date === selected;
          const score = day.progress.scorePercent;
          return (
            <SurfaceButton
              key={day.date}
              aria-pressed={chosen}
              onClick={() => onSelect(day.date)}
              className={cn('flex flex-col items-center gap-1.5 rounded-lg px-1 py-2 [&_svg]:size-3', chosen ? 'bg-muted' : 'hover:bg-accent/50')}
            >
              <span aria-hidden className="flex h-12 w-3 items-end overflow-hidden rounded-sm bg-foreground/10">
                <span className="t-meter w-full rounded-sm bg-foreground/60" style={{ height: `${score ?? 0}%` }} />
              </span>
              <span aria-hidden className={cn('text-2xs', chosen ? 'font-semibold text-foreground' : 'text-muted-foreground')}>{weekday(day.date)}</span>
              <span aria-hidden className="flex size-3 items-center justify-center text-primary">
                {didTrain(day) && <Check className="stroke-[3]" />}
              </span>
              <span className="sr-only">{describeDay(day)}</span>
            </SurfaceButton>
          );
        })}
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5"><span aria-hidden className="h-3 w-1.5 rounded-sm bg-foreground/60" />Parte das metas cumprida</span>
        <span className="inline-flex items-center gap-1.5"><Check aria-hidden className="size-3 stroke-[3] text-primary" />Treinou</span>
      </p>
    </>
  );
}

/** The goals of the chosen day in three rings and, below, the 7 days to compare and to change the day. */
export function DayGoals({ days, today, selected, onSelect, next }: WeekProps & { today: string; next: NextWorkout | null }) {
  const [hot, setHot] = useState<GoalKey | undefined>();
  const day: PulseDay = days.find(({ date }) => date === selected) ?? days[days.length - 1];
  const isToday = day.date === today;
  const kcal = day.intake.nutrition?.kcal ?? null;
  const over = kcal !== null && day.goal ? Math.round(kcal - day.goal.kcal) : 0;
  return (
    <div className="flex flex-col gap-4" onPointerLeave={() => setHot(undefined)}>
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[152px_minmax(0,1fr)]">
        <Rings goals={dayGoals(day, isToday, next)} score={day.progress.scorePercent} hot={hot} onHot={setHot} label={`Metas de ${longDay(day.date)}`} />
        <GoalList goals={dayGoals(day, isToday, next)} hot={hot} onHot={setHot} />
      </div>
      <div className="flex flex-col gap-2">
        <div className="flex min-h-5 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span role="status">
            {isToday ? 'Hoje' : weekday(day.date)}, {dayAndMonth(day.date)}
            {!isToday && <> · <strong className="font-semibold tabular-nums text-foreground">{kcal === null ? `${NO_RECORD.toLowerCase()} de comida` : `${formatInt(kcal)} kcal`}</strong></>}
          </span>
          {!isToday && over > 0 && <Badge variant="warning" className="h-5 px-1.5 text-2xs">+{formatInt(over)} kcal</Badge>}
        </div>
        <WeekBars days={days} selected={day.date} onSelect={onSelect} />
      </div>
    </div>
  );
}
