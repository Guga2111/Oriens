import { useState, type ReactNode } from 'react';
import { useSearchParams } from 'react-router';
import { RefreshCw, Scale, TriangleAlert } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EvolutionChart } from '@/components/health/evolution/EvolutionChart';
import { EvolutionNumbers } from '@/components/health/evolution/EvolutionNumbers';
import { LoadCard } from '@/components/health/evolution/LoadCard';
import { MuscleSets } from '@/components/health/evolution/MuscleSets';
import { PeriodStory } from '@/components/health/evolution/PeriodStory';
import { StrengthCard } from '@/components/health/evolution/StrengthCard';
import { WeightHistory } from '@/components/health/evolution/WeightHistory';
import { WorkoutMap } from '@/components/health/evolution/WorkoutMap';
import { HealthOnboarding } from '@/components/health/onboarding/HealthOnboarding';
import { WeighDialog } from '@/components/health/weigh/WeighDialog';
import { Button } from '@/components/ui/button';
import { CardResize } from '@/components/ui/card-resize';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { useApiToday } from '@/hooks/useDiet';
import { useEvolution } from '@/hooks/useEvolution';
import { useHealthProfile } from '@/hooks/useHealth';
import { useLastKnown } from '@/hooks/useLastKnown';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { DEFAULT_PERIOD, EVOLUTION_PERIODS, progressEntries, readPeriod, type EvolutionPeriod } from '@/lib/evolution';
import { cn } from '@/lib/utils';
import type { HealthEvolution, HealthProfile } from '@/types/health';

const COMPACT = 'relative size-7 px-0 after:absolute after:-inset-2.5 max-md:min-h-0 max-md:min-w-0';
const PERIOD_OPTIONS = EVOLUTION_PERIODS.map(value => ({ value, label: value }));
const TABS = [{ value: 'strength', label: 'Força' }, { value: 'load', label: 'Carga' }, { value: 'rhythm', label: 'Ritmo' }, { value: 'weights', label: 'Pesagens' }] as const;

function LoadFailure({ onRetry }: { onRetry: () => void }) {
  return (
    <Empty role="alert" className="flex-none border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar a evolução</EmptyTitle>
        <EmptyDescription>Seus registros estão salvos. Confira a conexão e tente de novo.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={onRetry}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
}
const Blocks = ({ heights }: { heights: string[] }) => <>{heights.map((height, index) => <Skeleton key={index} aria-hidden className={cn('w-full rounded-lg', height)} />)}</>;
const Loading = () => <><span role="status" className="sr-only">Carregando a evolução…</span><Blocks heights={['h-44 desktop:h-24', 'h-24', 'h-[32rem]']} /></>;

function Evolution({ period, today, profile, isMobile }: { period: EvolutionPeriod; today: string; profile: HealthProfile; isMobile: boolean }) {
  const evolution = useEvolution(period, today);
  const [weighing, setWeighing] = useState(false);
  const [goalsOpen, setGoalsOpen] = useState(false);
  const { data } = evolution;
  // When the day turns, the period is another one and has no data yet: an open dialog keeps the weight it began with.
  const weight = useLastKnown(data?.weight);
  const latest = weight?.latest ?? null;
  const openGoals = () => setGoalsOpen(true);
  const reload = () => void evolution.refetch();

  /** What comes from the evolution waits for it. The failure is above all of it, and only an open tab has to say why it is empty. */
  const fromEvolution = (height: string, render: (loaded: HealthEvolution) => ReactNode) => {
    if (data) return render(data);
    if (!evolution.isError) return <Blocks heights={[height]} />;
    return isMobile && <p className="text-sm text-muted-foreground">Sem dados do período. Tente de novo no alto da tela.</p>;
  };
  const entries = data ? progressEntries(data) : [];
  const strength = fromEvolution('h-[28rem]', ({ endDate }) => <StrengthCard entries={entries} endDate={endDate} />);
  const load = fromEvolution('h-[28rem]', ({ endDate }) => <LoadCard entries={entries} endDate={endDate} />);
  const muscles = fromEvolution('h-48', loaded => <MuscleSets muscles={loaded.muscles} sessions={loaded.sessions} endDate={loaded.endDate} />);
  const map = <WorkoutMap today={today} isMobile={isMobile} />;
  // The goals start from the trend: before it arrives, the form would ask for the weight as if there were no weighing.
  const weights = <WeightHistory key={period} period={period} today={today} profile={profile} goalsReady={Boolean(data)} onGoals={openGoals} />;
  const saved = profile.profile;

  return (
    <>
      <HeaderActions>
        <Button type="button" size="sm" variant="outline" aria-label="Pesar: registrar pesagem" disabled={!data} onClick={() => setWeighing(true)} className={cn(isMobile && COMPACT)}>
          <Scale aria-hidden />{!isMobile && <span>Pesar</span>}
        </Button>
      </HeaderActions>

      {data ? (
        <>
          {evolution.isError && <WorkFeedback error message="Não foi possível atualizar. Os dados abaixo podem estar desatualizados." retry={reload} retryLabel="Tentar de novo" />}
          <EvolutionNumbers evolution={data} period={period} profile={profile} onGoals={openGoals} />
          <PeriodStory evolution={data} />
          <EvolutionChart key={`${data.startDate}-${data.endDate}`} evolution={data} />
        </>
      ) : evolution.isError ? <LoadFailure onRetry={reload} /> : <Loading />}

      {isMobile ? (
        <Tabs defaultValue="strength" className="flex flex-col gap-5">
          <TabsList aria-label="Detalhes da evolução" indicatorClassName="bg-card" className="grid h-auto grid-cols-4 gap-1 max-md:h-auto">
            {TABS.map(({ value, label }) => <TabsTrigger key={value} value={value} className="h-11 px-1 text-xs max-md:h-11">{label}</TabsTrigger>)}
          </TabsList>
          <CardResize>
            <TabsContent value="strength" className="mt-0">{strength}</TabsContent>
            <TabsContent value="load" className="mt-0">{load}</TabsContent>
            <TabsContent value="rhythm" className="mt-0 flex flex-col gap-6 data-[state=inactive]:hidden">{muscles}{map}</TabsContent>
            <TabsContent value="weights" className="mt-0">{weights}</TabsContent>
          </CardResize>
        </Tabs>
      ) : (
        <>
          {(data || !evolution.isError) && <div className="grid items-stretch gap-4 desktop:grid-cols-2">{strength}{load}</div>}
          {muscles}
          {map}
          {weights}
        </>
      )}

      {weight && <WeighDialog open={weighing} onOpenChange={setWeighing} summary={{ latestWeight: latest, date: today }} />}
      <HealthOnboarding
        open={goalsOpen}
        version={profile.version}
        today={today}
        todayKg={latest?.weighedOn === today ? latest.weightKg : null}
        editing={saved && { saved, trendKg: latest?.trendKg ?? null }}
        submitLabel="Salvar metas"
        onDismiss={() => setGoalsOpen(false)}
        onSaved={() => { setGoalsOpen(false); toast.success('Metas salvas'); }}
      />
    </>
  );
}

/** Evolução: the weight, the food and the workouts of a period together, each exercise, and the weighings behind it. */
export default function HealthEvolutionPage() {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const [params, setParams] = useSearchParams();
  const period = readPeriod(params.get('period'));
  const day = useApiToday();
  const today = useLastKnown(day.data);
  const profile = useHealthProfile();
  const failed = (day.isError && !today) || (profile.isError && !profile.data);

  const periods = (
    <SegmentedControl label="Período da evolução" value={period} options={PERIOD_OPTIONS} className={cn(isMobile && 'flex [&>button]:flex-1 [&>button]:max-md:min-h-11')}
      onChange={next => setParams(next === DEFAULT_PERIOD ? {} : { period: next }, { replace: true })} />
  );

  return (
    <div className="mx-auto flex w-full max-w-7xl flex-col gap-6 md:gap-5">
      <h1 className="sr-only">Evolução</h1>
      {/* Five targets for a finger do not fit beside the title of a phone. */}
      {isMobile ? periods : <HeaderActions>{periods}</HeaderActions>}
      {today && profile.data ? <Evolution period={period} today={today} profile={profile.data} isMobile={isMobile} />
        : failed ? <LoadFailure onRetry={() => { void day.refetch(); void profile.refetch(); }} /> : <Loading />}
    </div>
  );
}
