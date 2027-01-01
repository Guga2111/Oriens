import { useState, type ReactNode } from 'react';
import { Pencil, Play, Trophy } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { MusclePair } from '@/components/health/body/MusclePair';
import { ExerciseMedia, MediaCredit } from '@/components/health/library/ExerciseMedia';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useDemonstration, useExerciseRecords } from '@/hooks/useExercises';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { MUSCLES, formatKg } from '@/lib/health';
import { EQUIPMENT, recordText, refKey, sameExercise, shortName } from '@/lib/workout';
import type { Exercise, MuscleGroup, WorkoutSession } from '@/types/health';

function Fact({ label, value }: { label: ReactNode; value: string }) {
  return (
    <div className="px-3 first:pl-0 last:pr-0">
      <dt className="flex items-center gap-1 text-muted-foreground">{label}</dt>
      <dd className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">{value}</dd>
    </div>
  );
}

/** The main muscle counts a whole set in the recovery, and each of the others half of one. */
function ActivatedMuscles({ primary, secondary }: { primary: MuscleGroup; secondary: MuscleGroup[] }) {
  return (
    <div className="flex flex-col items-center gap-2.5 rounded-xl bg-muted/40 p-3">
      <div className="flex items-center justify-center gap-4">
        <MusclePair className="h-32" fillOf={muscle => (muscle === primary ? 'fill-primary' : secondary.includes(muscle) ? 'fill-now/80' : undefined)} />
      </div>
      <ul className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
        <li className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <span className="size-2 rounded-full bg-primary" aria-hidden />{MUSCLES[primary]}<span className="tabular-nums text-muted-foreground">(1,0×)</span>
        </li>
        {secondary.map(muscle => (
          <li key={muscle} className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full bg-now" aria-hidden />{MUSCLES[muscle]}<span className="tabular-nums">(0,5×)</span>
          </li>
        ))}
      </ul>
    </div>
  );
}

function Steps({ steps, pending }: { steps: string[]; pending: boolean }) {
  if (pending) return <div role="status" aria-label="Carregando execução" className="flex flex-col gap-2">{[0, 1, 2].map(row => <Skeleton key={row} className="h-8 w-full" />)}</div>;
  if (!steps.length) return <p className="text-xs text-muted-foreground">Sem nota de execução.</p>;
  return (
    <ol className="flex flex-col gap-2.5">
      {steps.map((step, index) => (
        <li key={step} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
          <span aria-hidden className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-2xs font-semibold tabular-nums text-foreground">{index + 1}</span>
          <span className="min-w-0 break-words">{step}</span>
        </li>
      ))}
    </ol>
  );
}

function DemoBody({ exercise }: { exercise: Exercise }) {
  const demonstration = useDemonstration(exercise);
  const records = useExerciseRecords();
  const record = records.data?.get(refKey(exercise));
  const { catalog, custom, isPending } = demonstration;
  const steps = catalog?.steps ?? (custom?.note ? [custom.note] : []);
  const none = records.isError ? 'Indisponível' : records.isPending ? '…' : '—';
  return (
    <div className="flex flex-col gap-4">
      <ExerciseMedia key={refKey(exercise)} name={exercise.name} demonstration={demonstration} />
      <dl className="grid grid-cols-3 divide-x divide-border border-y border-border py-3 text-xs">
        <Fact label={<><Trophy className="size-3 text-primary" aria-hidden />Melhor série</>} value={record ? recordText(record) : none} />
        <Fact label="1RM estimado" value={record ? `${formatKg(record.estimatedOneRepMaxKg)} kg` : none} />
        <Fact label="Equipamento" value={EQUIPMENT[exercise.equipment]} />
      </dl>
      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)]">
        <section className="flex min-w-0 flex-col gap-2.5">
          <h3 className="text-xs font-semibold text-foreground">Execução passo a passo</h3>
          <Steps steps={steps} pending={isPending} />
          {!!catalog?.tips.length && (
            <ul aria-label="Dicas" className="flex list-disc flex-col gap-1 pl-4 text-xs leading-relaxed text-muted-foreground">{catalog.tips.map(tip => <li key={tip}>{tip}</li>)}</ul>
          )}
        </section>
        <section className="flex flex-col gap-2">
          <h3 className="text-xs font-semibold text-foreground">Músculos ativados</h3>
          <ActivatedMuscles primary={exercise.primaryMuscle} secondary={exercise.secondaryMuscles} />
        </section>
      </div>
      <MediaCredit catalog={catalog} />
    </div>
  );
}

/** How to do an exercise. The button leads to this exercise: in the workout under way, or in a new one. */
export function ExerciseDemoDialog({ exercise, onClose, live = null, busy = false, onTrain, onEdit }: {
  exercise: Exercise | null;
  onClose: () => void;
  live?: WorkoutSession | null;
  busy?: boolean;
  /** Absent inside the live workout: there it is only to look at. */
  onTrain?: (exercise: Exercise) => void;
  onEdit?: (exercise: Exercise) => void;
}) {
  // Stays while the dialog leaves the screen.
  const [shown, setShown] = useState(exercise);
  if (exercise && exercise !== shown) setShown(exercise);
  const returnFocus = useReturnFocus(exercise !== null);
  if (!shown) return null;
  const inSession = live?.exercises.some(item => sameExercise(item.exercise, shown));
  const others = shown.secondaryMuscles.map(muscle => MUSCLES[muscle]).join(', ');
  return (
    <ResponsiveDialog
      open={exercise !== null}
      onOpenChange={open => { if (!open) onClose(); }}
      className="sm:max-w-2xl"
      title={shown.name}
      description={`${EQUIPMENT[shown.equipment]} · Primário: ${MUSCLES[shown.primaryMuscle]}${others && ` · Secundário: ${others}`}`}
      contentProps={{ onCloseAutoFocus: returnFocus }}
      footer={onTrain && <>
        {shown.source === 'CUSTOM' && onEdit && <Button type="button" variant="outline" className="max-md:h-11" onClick={() => { onClose(); onEdit(shown); }}><Pencil aria-hidden />Editar</Button>}
        <Button type="button" className="min-w-0 max-md:h-11 max-md:flex-1" disabled={busy} onClick={() => { onClose(); onTrain(shown); }}>
          <Play aria-hidden /><span className="truncate">{!live ? 'Treinar agora' : inSession ? 'Ir para o exercício' : `Adicionar ao ${shortName(live.name)}`}</span>
        </Button>
      </>}
    >
      <DemoBody exercise={shown} />
    </ResponsiveDialog>
  );
}
