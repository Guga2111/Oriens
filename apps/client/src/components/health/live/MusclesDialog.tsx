import { useState } from 'react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { ActivatedMuscles } from '@/components/health/body/ActivatedMuscles';
import { BodyMap } from '@/components/health/body/BodyMap';
import { Skeleton } from '@/components/ui/skeleton';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { useRecovery } from '@/hooks/useWorkoutSession';
import { MUSCLES } from '@/lib/health';
import { muscleSets } from '@/lib/workout';
import type { Exercise, MuscleGroup, SessionExercise } from '@/types/health';

type MapMode = 'fatigue' | 'exercise';

function Fatigue({ muscle }: { muscle: MuscleGroup }) {
  const recovery = useRecovery(true);
  if (recovery.data) return <BodyMap recovery={recovery.data} initial={muscle} />;
  if (recovery.isError) return <WorkFeedback error message="Não foi possível carregar a fadiga." retry={() => void recovery.refetch()} retryLabel="Tentar de novo" />;
  return <div role="status" aria-label="Carregando fadiga"><Skeleton className="h-72 w-full" /></div>;
}

/** How tired each muscle is with the sets already done here, or what the exercise on screen works. */
export function MusclesDialog({ open, name, exercise, exercises, onOpenChange }: {
  open: boolean; name: string; exercise: Exercise; exercises: readonly SessionExercise[]; onOpenChange: (open: boolean) => void;
}) {
  const [mode, setMode] = useState<MapMode>('fatigue');
  const returnFocus = useReturnFocus(open);
  const worked = muscleSets(exercises);
  return (
    <ResponsiveDialog open={open} onOpenChange={onOpenChange} className="sm:max-w-lg" title="Mapa de fadiga muscular" description={`${name} · toque em um músculo para ver o impacto`}
      contentProps={{ onCloseAutoFocus: returnFocus }}>
      <div className="flex flex-col gap-4">
        <SegmentedControl<MapMode> label="Modo do mapa" value={mode} onChange={setMode} className="grid grid-cols-2 max-md:[&>button]:h-11"
          options={[{ value: 'fatigue', label: 'Fadiga + sessão' }, { value: 'exercise', label: 'Exercício atual' }]} />
        {mode === 'fatigue' ? <Fatigue muscle={exercise.primaryMuscle} /> : <ActivatedMuscles primary={exercise.primaryMuscle} secondary={exercise.secondaryMuscles} />}
        <section className="border-t border-border pt-3">
          <h3 className="text-xs font-semibold">Grupos acionados nesta sessão</h3>
          {worked.length ? (
            <ul className="mt-2 flex flex-col gap-1.5 text-xs">
              {worked.map(({ muscle, sets }) => (
                <li key={muscle} className="flex justify-between gap-2"><span>{MUSCLES[muscle]}</span><span className="tabular-nums text-muted-foreground">+{sets.toLocaleString('pt-BR')} {sets === 1 ? 'série' : 'séries'}</span></li>
              ))}
            </ul>
          ) : <p className="mt-2 text-xs text-muted-foreground">Nenhuma série efetiva feita ainda.</p>}
        </section>
      </div>
    </ResponsiveDialog>
  );
}
