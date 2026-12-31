import { useState, type ReactNode } from 'react';
import { BodyMap } from '@/components/health/body/BodyMap';
import { DayGoals } from '@/components/health/DayGoals';
import { IntakeCard } from '@/components/health/IntakeCard';
import { PulseStrip } from '@/components/health/PulseStrip';
import { TodayWorkoutCard } from '@/components/health/TodayWorkoutCard';
import { WaterCard, WaterErrors } from '@/components/health/WaterCard';
import { WeighDialog } from '@/components/health/weigh/WeighDialog';
import { WeightTrendCard } from '@/components/health/WeightTrendCard';
import { CardResize } from '@/components/ui/card-resize';
import { Skeleton } from '@/components/ui/skeleton';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useAddWater } from '@/hooks/useHealth';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { NO_RECORD, formatChange, formatInt, formatTrend, missingNote } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { HealthSummary, IntakeAverage, PhysicalProfile, WeeklyPace } from '@/types/health';

const DIVIDED = 'border-t border-border pt-6';

function Average({ label, value }: { label: string; value: string | null }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums">{value ?? NO_RECORD}</dd>
    </div>
  );
}

/** The average of the days before today that have food recorded. */
function Averages({ average, pace }: { average: IntakeAverage; pace?: WeeklyPace }) {
  const { nutrition, loggedDays, days } = average;
  const partial = missingNote(average.missing);
  return (
    <div className="flex flex-col gap-2 text-xs">
      <dl className={cn('grid divide-x divide-border', pace ? 'grid-cols-3' : 'grid-cols-2')}>
        {pace && <Average label="Peso por semana" value={pace.changeKg === null ? 'Faltam pesagens' : `${formatChange(pace.changeKg)} kg`} />}
        <Average label="Média diária" value={nutrition && `${formatInt(nutrition.kcal)} kcal`} />
        <Average label="Proteína/dia" value={nutrition?.proteinG == null ? null : `${formatInt(nutrition.proteinG)} g`} />
      </dl>
      <p className="text-muted-foreground">
        {loggedDays} de {days} dias com comida registrada, sem contar hoje.{partial && ` ${partial}`}
      </p>
    </div>
  );
}

function Section({ title, extra, className, children }: { title: string; extra?: string; className?: string; children: ReactNode }) {
  return (
    <section aria-label={title} className={cn('flex min-w-0 flex-col gap-4', className)}>
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold">{title}</h2>
        {extra && <span className="text-xs text-muted-foreground">{extra}</span>}
      </div>
      {children}
    </section>
  );
}

/** Everything on the Resumo comes from the one summary: today first, then the 7 days and the body. */
export function HealthSummaryBody({ summary, profile }: { summary: HealthSummary; profile: PhysicalProfile | null }) {
  const isMobile = useMediaQuery('(max-width: 1099px)');
  const { date, days, nextWorkout, recovery, latestWeight } = summary;
  const today = days[days.length - 1];
  const [picked, setPicked] = useState<string | null>(null);
  const [weighing, setWeighing] = useState(false);
  const small = useAddWater(250, date);
  const large = useAddWater(500, date);
  const amounts = [small, large];

  const week = { days, today: date, selected: picked ?? date, onSelect: setPicked, next: nextWorkout };
  const workout = <TodayWorkoutCard summary={summary} />;
  const weight = <WeightTrendCard summary={summary} profile={profile} onWeigh={() => setWeighing(true)} />;
  const intake = <IntakeCard intake={today.intake} goal={today.goal} />;
  const water = <WaterCard day={today} amounts={amounts} />;
  const body = <BodyMap recovery={recovery} />;
  const ready = recovery.muscles.filter(muscle => muscle.band === 'READY').length;
  const kcal = today.intake.nutrition?.kcal;

  return (
    <>
      {isMobile ? (
        <div className="flex flex-col gap-6">
          <div data-tour="health-summary" className="flex flex-col gap-3">
            <PulseStrip {...week} water={small} />
            <WaterErrors amounts={amounts} />
          </div>
          <Section title="Médias dos últimos 7 dias"><Averages average={summary.average} pace={summary.weeklyPace} /></Section>
          {workout}
          <Tabs defaultValue="intake" className="flex flex-col gap-4">
            <TabsList aria-label="Detalhes do resumo" indicatorClassName="bg-card" className="grid h-auto grid-cols-3 gap-1 max-md:h-auto">
              {[
                { id: 'intake', label: 'Ingestão', value: kcal === undefined ? NO_RECORD : `${formatInt(kcal)} kcal` },
                { id: 'body', label: 'Fadiga', value: `${ready}/${recovery.muscles.length} prontos` },
                { id: 'weight', label: 'Peso', value: latestWeight ? `${formatTrend(latestWeight.trendKg)} kg` : NO_RECORD },
              ].map(tab => (
                <TabsTrigger key={tab.id} value={tab.id} className="min-w-0 flex-col items-start px-2.5 py-2 text-left max-md:h-auto max-md:py-2">
                  <span className="text-2xs font-medium">{tab.label}</span>
                  <span className="mt-0.5 max-w-full truncate text-xs font-semibold tabular-nums text-foreground">{tab.value}</span>
                </TabsTrigger>
              ))}
            </TabsList>
            <CardResize>
              <TabsContent value="intake" className="mt-0 flex flex-col gap-6">{intake}{water}</TabsContent>
              <TabsContent value="body" className="mt-0"><Section title="Fadiga muscular" extra="Toque em um músculo">{body}</Section></TabsContent>
              <TabsContent value="weight" className="mt-0">{weight}</TabsContent>
            </CardResize>
          </Tabs>
        </div>
      ) : (
        <div className="grid grid-cols-[minmax(0,1.22fr)_minmax(0,0.98fr)] gap-8">
          <div className="flex min-w-0 flex-col gap-6">
            <section data-tour="health-summary" aria-label="Treino de hoje">{workout}</section>
            <section aria-label="Peso" className={DIVIDED}>{weight}</section>
            <section aria-label="Ingestão de hoje" className={cn(DIVIDED, 'flex flex-col gap-6')}>
              {intake}
              {water}
              <WaterErrors amounts={amounts} />
            </section>
            <Section title="Metas e médias dos últimos 7 dias" className={DIVIDED}>
              <Averages average={summary.average} />
              <DayGoals {...week} />
            </Section>
          </div>
          <Section title="Fadiga muscular" extra="Clique em um músculo" className="border-l border-border pl-8">{body}</Section>
        </div>
      )}
      <WeighDialog open={weighing} onOpenChange={setWeighing} summary={summary} />
    </>
  );
}

export function HealthSummarySkeleton() {
  return (
    <>
      <span role="status" className="sr-only">Carregando o resumo…</span>
      <div aria-hidden className="grid gap-8 desktop:grid-cols-[minmax(0,1.22fr)_minmax(0,0.98fr)]">
        <div className="flex flex-col gap-6">
          <Skeleton className="h-12" /><Skeleton className="h-64" /><Skeleton className="h-52 rounded-2xl" />
        </div>
        <Skeleton className="h-96" />
      </div>
    </>
  );
}
