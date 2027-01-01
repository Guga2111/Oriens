import { useState } from 'react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { ExercisePicker } from '@/components/health/library/ExercisePicker';
import { Button } from '@/components/ui/button';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { writeError } from '@/hooks/useHealth';
import { useSessionExercises } from '@/hooks/useWorkoutSession';
import { MAX_SESSION_EXERCISES, exerciseCount, refKey } from '@/lib/workout';
import type { Exercise, WorkoutSession } from '@/types/health';

/** Chooses one or more exercises, in the order they will be done. `onAdded` gets the first of them in the session. */
export function AddExercisesDialog({ open, session, onOpenChange, onAdded }: {
  open: boolean; session: WorkoutSession; onOpenChange: (open: boolean) => void; onAdded: (exerciseId: number) => void;
}) {
  const [picked, setPicked] = useState<Exercise[]>([]);
  const { add, changeChoice } = useSessionExercises(session);
  const returnFocus = useReturnFocus(open);
  const present = session.exercises.map(({ exercise }) => refKey(exercise));
  const room = MAX_SESSION_EXERCISES - present.length;
  const close = () => { if (add.isPending) return; onOpenChange(false); setPicked([]); changeChoice(); };
  const toggle = (exercise: Exercise) => {
    if (add.isPending) return;
    changeChoice();
    const key = refKey(exercise);
    setPicked(before => (before.some(item => refKey(item) === key) ? before.filter(item => refKey(item) !== key) : before.length < room ? [...before, exercise] : before));
  };
  const send = () => add.mutate(picked, {
    onSuccess: next => {
      const first = next.exercises.find(({ exercise }) => refKey(exercise) === refKey(picked[0]));
      onOpenChange(false);
      setPicked([]);
      if (first) onAdded(first.id);
    },
  });
  return (
    <ResponsiveDialog
      open={open}
      onOpenChange={next => { if (!next) close(); }}
      className="sm:max-w-md"
      title="Adicionar exercícios"
      description="Escolha na ordem em que vai fazer."
      contentProps={{ onCloseAutoFocus: returnFocus }}
      footer={(
        <Button type="button" className="h-11 w-full" disabled={!picked.length || add.isPending} onClick={send}>
          {add.isPending ? 'Adicionando…' : picked.length ? `Adicionar ${exerciseCount(picked.length)}` : 'Adicionar'}
        </Button>
      )}
    >
      {add.error && <div className="pb-3"><WorkFeedback error message={writeError(add.error, 'Não foi possível confirmar. Tente de novo: eles não entram duas vezes.')} /></div>}
      {open && <ExercisePicker picked={picked.map(refKey)} excluded={present} ordered onToggle={toggle} className="max-h-[45dvh]" />}
    </ResponsiveDialog>
  );
}
