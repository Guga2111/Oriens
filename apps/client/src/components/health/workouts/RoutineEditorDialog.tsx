import { useId, useRef, useState, type FormEvent } from 'react';
import { Plus, Trash2 } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { DraftDialog } from '@/components/common/DraftDialog';
import { SegmentedControl } from '@/components/common/SegmentedControl';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { WorkoutFields } from '@/components/health/workouts/WorkoutFields';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Field, FieldError, FieldLabel } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { writeError } from '@/hooks/useHealth';
import { useDeleteRoutine, useRoutineTemplates, useSaveRoutine } from '@/hooks/useRoutines';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { isConflict, isNotFound } from '@/hooks/useWorkoutSession';
import { shake } from '@/lib/motion';
import { MAX_WORKOUTS, exerciseCount, nextWorkoutName, plural, routineDraft, type DraftWorkout, type RoutineDraft } from '@/lib/workout';
import type { Routine, RoutineInput, RoutineMode } from '@/types/health';

const MODES = [{ value: 'SEQUENTIAL', label: 'Rotação' }, { value: 'FIXED_DAYS', label: 'Dias fixos' }] as const satisfies readonly { value: RoutineMode; label: string }[];

/** The keys are of this form only, and the days of a fixed week wait here while the person tries the rotation. */
const contentOf = (draft: RoutineDraft) => JSON.stringify(draft, (key, value) => (key === 'key' ? undefined : value));
const titleOf = (workout: DraftWorkout, index: number) => workout.name.trim() || `Treino ${index + 1}`;

function inputOf({ name, mode, workouts }: RoutineDraft, kept: Routine | null): RoutineInput {
  return {
    name: name.trim(), mode,
    workouts: workouts.map((workout, index) => ({
      // A workout that was taken out elsewhere comes back as a new one.
      ...(kept?.workouts.some(({ id }) => id === workout.id) && { id: workout.id }),
      name: titleOf(workout, index),
      weekdays: mode === 'FIXED_DAYS' ? workout.weekdays : [],
      exercises: workout.exercises.map(({ exercise, sets, repsMin, repsMax }) => ({ exercise: { source: exercise.source, id: exercise.id }, sets, repsMin, repsMax })),
    })),
  };
}

/** While nothing was typed in a new routine, a template can fill it. */
function TemplateRow({ onPick }: { onPick: (draft: RoutineDraft) => void }) {
  const id = useId();
  const templates = useRoutineTemplates(true);
  if (!templates.data?.length) return null;
  return (
    <div className="mb-4 flex flex-col gap-2">
      <span id={id} className="text-sm font-medium">Começar de um modelo</span>
      <div role="group" aria-labelledby={id} className="flex flex-wrap gap-1.5">
        {templates.data.map(template => (
          <Button key={template.key} type="button" size="sm" variant="secondary" className="max-md:h-11" onClick={() => onPick(routineDraft(template))}>{template.name}</Button>
        ))}
      </div>
    </div>
  );
}

/**
 * Creates or edits a routine. It works on a copy from when it opened: with a change from another place, the API refuses
 * the save, and the person chooses between the two without losing what was typed.
 */
export function RoutineEditorDialog({ open, routine, start, onOpenChange, onCreateExercise }: {
  open: boolean;
  /** Null to create one, from `start`. */
  routine: Routine | null;
  start: RoutineDraft;
  onOpenChange: (open: boolean) => void;
  onCreateExercise: (name: string) => void;
}) {
  const formId = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [known, setKnown] = useState(routine);
  const [original, setOriginal] = useState(start);
  const [draft, setDraft] = useState(start);
  const [openKey, setOpenKey] = useState<string | null>(start.workouts[0]?.key ?? null);
  const [missing, setMissing] = useState<{ name?: boolean; days?: string }>({});
  const [deleting, setDeleting] = useState(false);
  /** The routine as it is now, when it changed after this form opened. Undefined without a conflict; null when it was deleted. */
  const [changed, setChanged] = useState<Routine | null>();
  const save = useSaveRoutine();
  const remove = useDeleteRoutine();
  const returnFocus = useReturnFocus(open);
  const locked = save.isPending || save.uncertain;
  const total = draft.workouts.reduce((sum, { exercises }) => sum + exercises.length, 0);

  const change = (next: Partial<RoutineDraft>) => {
    save.change();
    setMissing({});
    setDraft(before => ({ ...before, ...next }));
  };
  const changeWorkout = (key: string, next: Partial<DraftWorkout>) =>
    change({ workouts: draft.workouts.map(workout => (workout.key === key ? { ...workout, ...next } : workout)) });
  const addWorkout = () => {
    const workout = { key: crypto.randomUUID(), name: nextWorkoutName(draft.workouts), weekdays: [], exercises: [] };
    change({ workouts: [...draft.workouts, workout] });
    setOpenKey(workout.key);
  };
  const removeWorkout = (key: string) => {
    const left = draft.workouts.filter(workout => workout.key !== key);
    change({ workouts: left });
    setOpenKey(left[0]?.key ?? null);
  };

  const finish = () => { toast.success('Ficha salva'); onOpenChange(false); };
  const send = (over: Routine | null) => save.mutate({ known: over, input: inputOf(draft, over) }, {
    onSuccess: finish,
    onError: async error => {
      if (!over || !(isConflict(error) || isNotFound(error))) return;
      const current = await save.reread(over.id).catch(() => undefined);
      if (current === undefined) return;
      // An earlier try that lost its answer did save it.
      if (current && JSON.stringify(inputOf(routineDraft(current), current)) === JSON.stringify(inputOf(draft, current))) finish();
      else setChanged(current);
    },
  });
  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim()) {
      setMissing({ name: true });
      nameRef.current?.focus();
      if (nameRef.current) shake(nameRef.current);
      return;
    }
    const undated = draft.mode === 'FIXED_DAYS' && draft.workouts.find(({ weekdays }) => !weekdays.length);
    if (undated) {
      setMissing({ days: undated.key });
      setOpenKey(undated.key);
      return;
    }
    send(known);
  };
  const keepMine = () => { setKnown(changed ?? null); setChanged(undefined); send(changed ?? null); };
  const fill = (next: RoutineDraft) => {
    setOriginal(next);
    setDraft(next);
    setOpenKey(next.workouts[0]?.key ?? null);
    setMissing({});
    save.change();
  };
  const takeSaved = () => {
    if (!changed) { onOpenChange(false); return; }
    setKnown(changed);
    fill(routineDraft(changed));
    setChanged(undefined);
  };
  const dirty = contentOf(draft) !== contentOf(original);

  return (
    <>
      <DraftDialog open={open} onOpenChange={onOpenChange} dirty={dirty} busy={save.isPending} uncertain={save.uncertain}
        className="sm:max-w-xl" title={routine ? 'Editar ficha de treino' : 'Criar ficha de treino'} description="Defina a agenda e monte os exercícios de cada treino."
        contentProps={{ onCloseAutoFocus: returnFocus }}
        footer={<Button type="submit" form={formId} disabled={save.isPending || changed !== undefined}>{save.isPending ? 'Salvando…' : save.uncertain ? 'Repetir tentativa' : 'Salvar ficha'}</Button>}>
        <form id={formId} onSubmit={submit} noValidate>
          <fieldset disabled={locked} className="min-w-0">
            {!routine && !dirty && <TemplateRow onPick={fill} />}
            <Field data-invalid={missing.name}>
              <FieldLabel htmlFor={`${formId}-name`}>Nome da ficha</FieldLabel>
              <Input ref={nameRef} id={`${formId}-name`} value={draft.name} maxLength={80} placeholder="Ex.: Hipertrofia ABC" onChange={event => change({ name: event.target.value })}
                aria-invalid={missing.name} aria-describedby={missing.name ? `${formId}-name-error` : undefined} />
              {missing.name && <FieldError id={`${formId}-name-error`} className="text-xs text-now">Dê um nome para a ficha.</FieldError>}
            </Field>
            <div className="mt-4 flex items-center justify-between gap-2">
              <span className="text-sm font-medium">Agenda</span>
              <SegmentedControl label="Agenda da ficha" options={MODES} value={draft.mode} onChange={mode => change({ mode })} />
            </div>
            <div className="mt-5 flex items-center justify-between border-t border-border pt-3">
              <h3 className="text-sm font-semibold">Treinos</h3>
              <Button type="button" variant="link" size="sm" onClick={addWorkout} disabled={draft.workouts.length >= MAX_WORKOUTS} className="gap-1 px-0 max-md:h-11"><Plus aria-hidden />Novo treino</Button>
            </div>
            <div className="divide-y divide-border">
              {draft.workouts.map((workout, index) => (
                <WorkoutFields key={workout.key} workout={workout} title={titleOf(workout, index)} mode={draft.mode} open={workout.key === openKey}
                  missingDays={missing.days === workout.key} onOpen={opened => setOpenKey(opened ? workout.key : null)} onChange={next => changeWorkout(workout.key, next)}
                  onRemove={draft.workouts.length > 1 ? () => removeWorkout(workout.key) : undefined} onCreateExercise={onCreateExercise} />
              ))}
            </div>
          </fieldset>
          <div className="mt-3 flex flex-col gap-3 border-t border-border pt-3">
            <div className="flex min-h-8 items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
              <span>{plural(draft.workouts.length, 'treino', 'treinos')} · {exerciseCount(total)}</span>
              {routine && <Button type="button" variant="ghost" size="sm" disabled={locked} onClick={() => setDeleting(true)}><Trash2 aria-hidden />Excluir ficha</Button>}
            </div>
            {changed !== undefined ? (
              <Alert role="alert">
                <AlertDescription className="flex flex-col gap-3">
                  <span>{changed ? 'Esta ficha mudou em outro lugar depois que você a abriu.' : 'Esta ficha foi excluída em outro lugar.'} O que você editou continua aqui.</span>
                  <span className="flex flex-wrap gap-2">
                    <Button type="button" size="sm" onClick={keepMine}>{changed ? 'Salvar a minha versão' : 'Salvar como nova'}</Button>
                    <Button type="button" size="sm" variant="outline" onClick={takeSaved}>{changed ? 'Usar a que está salva' : 'Descartar'}</Button>
                  </span>
                </AlertDescription>
              </Alert>
            ) : save.uncertain ? <WorkFeedback error message="Não deu para confirmar se a ficha foi salva. Repita a tentativa: ela não é criada duas vezes." />
              : save.error && <WorkFeedback error message={writeError(save.error, 'Não foi possível salvar a ficha. O que você montou continua aqui.')} />}
          </div>
        </form>
      </DraftDialog>
      {routine && (
        <ConfirmDialog open={deleting} onOpenChange={setDeleting} title="Excluir ficha?" objectName={routine.name} confirmLabel="Excluir"
          description={<>A ficha <strong>{routine.name}</strong> sai da lista. Os treinos já feitos continuam no histórico.</>}
          error={remove.error}
          onConfirm={async () => { await remove.mutateAsync(known ?? routine); toast.success('Ficha excluída'); onOpenChange(false); }} />
      )}
    </>
  );
}
