import { useState } from 'react';
import { Link, useParams } from 'react-router';
import { FinishCelebration } from '@/components/health/live/FinishCelebration';
import { LiveWorkout, type WorkoutEnd } from '@/components/health/live/LiveWorkout';
import { WorkoutReport } from '@/components/health/live/WorkoutReport';
import { EmptyResult } from '@/components/health/EmptyResult';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { isNotFound, useWorkoutSession } from '@/hooks/useWorkoutSession';

const WORKOUTS = '/health/workouts';

function Loading() {
  return (
    <div role="status" aria-label="Carregando treino" className="flex h-dvh flex-col bg-background">
      <div className="border-b border-border bg-card px-3 py-2 md:px-5"><Skeleton className="h-11 w-full max-w-md" /></div>
      <div className="mx-auto grid w-full max-w-lg gap-4 px-3 pt-4 desktop:max-w-5xl desktop:grid-cols-2"><Skeleton className="h-56 w-full" /><Skeleton className="h-72 w-full" /></div>
    </div>
  );
}

function Message({ title, description, retry }: { title: string; description: string; retry?: () => void }) {
  return (
    <main className="flex h-dvh items-center justify-center bg-background">
      <h1 className="sr-only">Treino</h1>
      <EmptyResult role="alert" title={title} description={description}>
        {retry && <Button type="button" className="max-md:h-11" onClick={retry}>Tentar de novo</Button>}
        <Button asChild variant="outline" className="max-md:h-11"><Link to={WORKOUTS}>Ir para Treinos</Link></Button>
      </EmptyResult>
    </main>
  );
}

function SessionScreen({ id }: { id: number }) {
  const { data: session, error, refetch } = useWorkoutSession(id);
  const reducedMotion = useMediaQuery('(prefers-reduced-motion: reduce)');
  /** Only for a workout that ended on this screen: opened later, it goes straight to the result. */
  const [end, setEnd] = useState<WorkoutEnd | null>(null);
  const [celebrated, setCelebrated] = useState(false);

  if (!Number.isSafeInteger(id) || id <= 0 || isNotFound(error)) return <Message title="Este treino não existe" description="Ele pode ter sido descartado, ou o endereço está errado." />;
  if (!session) return error ? <Message title="Não foi possível abrir o treino" description="Confira a conexão. As séries já salvas continuam lá." retry={() => void refetch()} /> : <Loading />;
  if (session.status === 'IN_PROGRESS') return <LiveWorkout session={session} onEnd={setEnd} />;
  if (end && !celebrated && !reducedMotion) return <FinishCelebration name={session.name} totals={end.totals} onDone={() => setCelebrated(true)} />;
  return <WorkoutReport session={session} planned={end?.plannedEffective ?? null} entering={end !== null} />;
}

/** The workout under way, or the result of one that has ended, without the menu of the app. */
export default function HealthLiveWorkoutPage() {
  const { sessionId } = useParams();
  return <SessionScreen key={sessionId} id={/^\d+$/.test(sessionId ?? '') ? Number(sessionId) : NaN} />;
}
