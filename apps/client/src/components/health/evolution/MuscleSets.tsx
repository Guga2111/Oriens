import type { CSSProperties } from 'react';
import { EmptyResult } from '@/components/health/EmptyResult';
import { HelpTip } from '@/components/health/HelpTip';
import { trainingWeeks } from '@/lib/evolution';
import { MUSCLES, dayAndMonth, formatKg } from '@/lib/health';
import { formatWeight, plural } from '@/lib/workout';
import type { HealthEvolution } from '@/types/health';
import { CARD } from '@/components/health/evolution/card';

/** The effective sets of each muscle, as the API counts them: direct ones, and half for each one in which it helped. */
export function MuscleSets({ muscles, sessions, endDate }: Pick<HealthEvolution, 'muscles' | 'sessions' | 'endDate'>) {
  const trained = muscles.filter(({ equivalentSets }) => equivalentSets > 0).sort((a, b) => b.equivalentSets - a.equivalentSets);
  const resting = muscles.filter(({ equivalentSets }) => equivalentSets === 0).map(({ muscle }) => MUSCLES[muscle]);
  const span = trainingWeeks(sessions, endDate);
  const most = trained[0]?.equivalentSets ?? 0;
  return (
    <section aria-label="Séries por músculo" className={CARD}>
      <div className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1">
        <div className="flex items-center gap-0.5">
          <h2 className="text-sm font-semibold text-foreground">Séries por músculo</h2>
          <HelpTip term="séries por músculo">Séries diretas são as de trabalho em que o músculo é o principal do exercício. O total soma meia série para cada uma em que ele só ajudou. Aquecimento não conta.</HelpTip>
        </div>
        {span && trained.length > 0 && (
          <div className="flex items-center gap-3 text-2xs text-muted-foreground" aria-hidden>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-chart-3" />Diretas</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-2 w-3 rounded-sm bg-chart-3/40" />Ajudando</span>
          </div>
        )}
      </div>
      {!span || !trained.length ? <EmptyResult title="Nenhuma série efetiva neste período" description="As séries dos treinos concluídos entram aqui, por músculo." /> : (
        <>
          <ul className="grid gap-x-8 gap-y-2.5 desktop:grid-flow-col desktop:grid-cols-2 desktop:grid-rows-[repeat(var(--rows),auto)]" style={{ '--rows': Math.ceil(trained.length / 2) } as CSSProperties}>
            {trained.map(({ muscle, primarySets, equivalentSets }) => (
              <li key={muscle} className="grid grid-cols-[6rem_minmax(0,1fr)_auto] items-center gap-3 text-xs tabular-nums">
                <span className="truncate font-medium text-foreground">{MUSCLES[muscle]}</span>
                <span className="flex h-2.5 overflow-hidden rounded-sm bg-muted" aria-hidden>
                  <span className="h-full bg-chart-3" style={{ width: `${(primarySets / most) * 100}%` }} />
                  <span className="h-full bg-chart-3/40" style={{ width: `${((equivalentSets - primarySets) / most) * 100}%` }} />
                </span>
                <span className="w-28 text-right text-muted-foreground"><strong className="font-semibold text-foreground">{formatWeight(equivalentSets)}</strong><span className="sr-only"> séries</span> · {plural(primarySets, 'direta', 'diretas')}<span className="block text-2xs">{formatKg(equivalentSets / span.weeks)} por semana</span></span>
              </li>
            ))}
          </ul>
          <p className="text-xs text-muted-foreground">Média por semana desde {dayAndMonth(span.since)}.{resting.length > 0 && ` Sem séries: ${resting.join(', ')}.`}</p>
        </>
      )}
    </section>
  );
}
