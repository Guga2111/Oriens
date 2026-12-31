import type { ReactNode } from 'react';
import { Check } from 'lucide-react';
import { RingArc } from '@/components/health/RingArc';
import { SurfaceButton } from '@/components/health/SurfaceButton';
import { GOAL_COLORS, type WeekProps } from '@/components/health/week';
import { dayGoals, dayOfMonth, describeDay, didTrain, weekday, type GoalProgress } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { WaterAmount } from '@/hooks/useHealth';
import type { NextWorkout } from '@/types/health';

const TILE = 'flex min-h-[3.25rem] items-center gap-2 rounded-lg bg-muted/40 px-2 py-2';

function GoalTile({ goal, label = goal.label, value = goal.value }: { goal: GoalProgress; label?: ReactNode; value?: string }) {
  return (
    <>
      <svg viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="14" fill="none" strokeWidth={3.5} strokeOpacity={0.18} className={GOAL_COLORS[goal.key].stroke} />
        <RingArc center={18} radius={14} width={3.5} percent={goal.percent ?? 0} className={GOAL_COLORS[goal.key].stroke} />
      </svg>
      <span className="min-w-0">
        <span className="block text-2xs text-muted-foreground">{label}</span>
        <span className="block text-xs font-semibold leading-tight tabular-nums">{value}</span>
        {goal.percent !== null && <span className="sr-only">{goal.percent}% da meta</span>}
      </span>
    </>
  );
}

/** The tile has no room for the name of the workout. */
const workoutValue = ({ percent, value }: GoalProgress) => (percent === null ? value : percent === 100 ? 'Feito' : `${percent}%`);

/** The top of the Resumo on a phone: the three goals of the day and the 7 days in one line. The water tile adds 250 ml today. */
export function PulseStrip({ days, today, selected, onSelect, next, water }: WeekProps & {
  today: string; next: NextWorkout | null; water: WaterAmount;
}) {
  const day = days.find(({ date }) => date === selected) ?? days[days.length - 1];
  const isToday = day.date === today;
  const [workout, protein, drunk] = dayGoals(day, isToday, next);
  return (
    <section aria-label="Metas do dia e da semana" className="flex flex-col gap-3">
      <div className="grid grid-cols-3 gap-2">
        <div className={TILE}><GoalTile goal={workout} value={workoutValue(workout)} /></div>
        <div className={TILE}><GoalTile goal={protein} value={protein.percent === null ? protein.value : `${protein.percent}%`} /></div>
        {isToday ? (
          <SurfaceButton disabled={water.pending} onClick={event => water.add(event.timeStamp)} className={cn(TILE, 'hover:bg-accent/60 [&_svg]:size-9')}>
            <GoalTile goal={drunk} label={<>Água <span aria-hidden>+</span></>} />
            <span className="sr-only">. Adicionar {water.amountMl} ml</span>
          </SurfaceButton>
        ) : <div className={TILE}><GoalTile goal={drunk} /></div>}
      </div>
      <div className="grid grid-cols-7 gap-1" role="group" aria-label="Últimos 7 dias">
        {days.map(item => {
          const chosen = item.date === day.date;
          const trained = didTrain(item);
          return (
            <SurfaceButton
              key={item.date}
              aria-pressed={chosen}
              onClick={() => onSelect(item.date)}
              className={cn('flex min-h-11 flex-col items-center gap-1 rounded-lg py-1.5 [&_svg]:size-3', chosen ? 'bg-muted' : 'text-muted-foreground')}
            >
              <span aria-hidden className={cn('text-2xs', chosen && 'font-semibold')}>{weekday(item.date)}</span>
              <span aria-hidden className={cn(
                'flex size-5 items-center justify-center rounded-full text-2xs tabular-nums',
                trained ? 'bg-primary text-primary-foreground' : chosen ? 'border border-primary/50 bg-card font-semibold' : 'bg-muted',
              )}>
                {trained ? <Check /> : dayOfMonth(item.date)}
              </span>
              <span className="sr-only">{describeDay(item)}</span>
            </SurfaceButton>
          );
        })}
      </div>
    </section>
  );
}
