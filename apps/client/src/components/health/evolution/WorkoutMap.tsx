import { useMemo, useState, type CSSProperties } from 'react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EmptyResult } from '@/components/health/EmptyResult';
import { CARD } from '@/components/health/evolution/card';
import { DayGrid } from '@/components/statistics/DayGrid';
import { Skeleton } from '@/components/ui/skeleton';
import { useWorkoutMap } from '@/hooks/useEvolution';
import { MAP_WEEKS, dayIn, describeMapDay, formatLoad, mapRange, trainingWeeks } from '@/lib/evolution';
import { dayAndMonth, formatKg, longDay } from '@/lib/health';
import { plural } from '@/lib/workout';
import { cn } from '@/lib/utils';

/** From a tablet on, the 52 columns fill the card; the phone keeps cells that a finger can touch and scrolls. */
const FITTED = { '--activity-cell': `max(14px, calc((100cqw - 28px - ${MAP_WEEKS + 1} * 3px) / ${MAP_WEEKS}))` } as CSSProperties;
const QUARTERS = ['até 25%', 'até 50%', 'até 75%', 'até 100%'];

/** The days with a workout in the last 52 weeks, whatever the period of the screen. */
export function WorkoutMap({ today, isMobile }: { today: string; isMobile: boolean }) {
  const map = useWorkoutMap(today);
  const period = useMemo(() => mapRange(today), [today]);
  const [focused, setFocused] = useState(today);
  const [shown, setShown] = useState<string | null>(null);
  const days = map.data?.days;
  const span = map.data && trainingWeeks(map.data.sessions, today);

  return (
    <section aria-label={`Consistência de treinos (${MAP_WEEKS} semanas)`} className={CARD}>
      <div>
        <h2 className="text-sm font-semibold text-foreground">Consistência de treinos ({MAP_WEEKS} semanas)</h2>
        {days && span && (
          <p className="mt-0.5 min-h-4 text-xs tabular-nums text-muted-foreground">
            {shown ? <><strong className="text-foreground">{dayIn(shown, today)}</strong> · {describeMapDay(days.get(shown))}</>
              : <><strong className="text-foreground">{plural(map.data!.sessions.length, 'treino', 'treinos')}</strong> · média de <strong className="text-foreground">{formatKg(map.data!.sessions.length / span.weeks)} por semana</strong> desde {dayAndMonth(span.since)}</>}
          </p>
        )}
      </div>
      {map.isPending && <><Skeleton className="h-36 w-full" aria-hidden /><span role="status" className="sr-only">Carregando o mapa de treinos…</span></>}
      {map.isError && <WorkFeedback error message={map.data ? 'Não foi possível atualizar o mapa de treinos.' : 'Não foi possível carregar o mapa de treinos.'} retry={() => void map.refetch()} retryLabel="Tentar de novo" />}
      {days && !span && <EmptyResult title={`Nenhum treino nas últimas ${MAP_WEEKS} semanas`} description="Cada treino concluído pinta o dia dele aqui." />}
      {days && span && (
        <>
          <div className="[container-type:inline-size]" onPointerLeave={event => { if (event.pointerType === 'mouse') setShown(null); }}>
            <div style={isMobile ? undefined : FITTED} className={cn(!isMobile && '[&_.activity-scroll]:[--activity-cell:inherit]')}>
              <DayGrid period={period} today={today} label="Dias com treino. Use as setas para percorrer." focused={focused} selected={shown}
                describe={date => `${longDay(date)} de ${date.slice(0, 4)}: ${describeMapDay(days.get(date))}`}
                toneOf={date => `activity-level-${days.get(date)?.level ?? 0}`}
                onFocusDay={date => { setFocused(date); setShown(date); }} onPointDay={setShown} onSelect={setShown} />
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-2xs text-muted-foreground">
            <span className="flex items-center gap-1"><span className="activity-swatch activity-level-0" aria-hidden />Sem treino</span>
            {map.data!.greatestKg === 0 ? <span className="flex items-center gap-1"><span className="activity-swatch activity-level-1" aria-hidden />Treino sem carga</span> : <>
              {QUARTERS.map((quarter, index) => <span key={quarter} className="flex items-center gap-1"><span className={cn('activity-swatch', `activity-level-${index + 1}`)} aria-hidden />{quarter}</span>)}
              <span>do dia de maior volume, {formatLoad(map.data!.greatestKg)}. Treino sem carga fica no primeiro tom.</span>
            </>}
          </div>
        </>
      )}
    </section>
  );
}
