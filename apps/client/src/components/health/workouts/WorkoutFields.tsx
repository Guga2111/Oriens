import { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react';
import { ExercisePicker } from '@/components/health/library/ExercisePicker';
import { RoutineExerciseList } from '@/components/health/workouts/RoutineExerciseList';
import { Button } from '@/components/ui/button';
import { Collapse } from '@/components/ui/collapse';
import { Input } from '@/components/ui/input';
import { shake } from '@/lib/motion';
import { MAX_ROUTINE_EXERCISES, WEEKDAYS, exerciseCount, refKey, weekdayNames, type DraftWorkout } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { Exercise, RoutineMode } from '@/types/health';

const NAME_MAX = 80;

function DayPicker({ title, days, missing, onChange }: { title: string; days: number[]; missing: boolean; onChange: (days: number[]) => void }) {
  const errorRef = useRef<HTMLParagraphElement>(null);
  useEffect(() => {
    if (!missing || !errorRef.current) return;
    errorRef.current.focus();
    shake(errorRef.current);
  }, [missing]);
  return (
    <fieldset className="mb-2 min-w-0">
      <legend className="sr-only">Dias de treino de {title}</legend>
      <div className="grid grid-cols-7 gap-1 py-1">
        {WEEKDAYS.map(({ day, label }) => {
          const selected = days.includes(day);
          return (
            <Button key={day} type="button" size="sm" variant={selected ? 'secondary' : 'ghost'} aria-pressed={selected}
              className={cn('px-0 max-md:h-11 max-md:min-w-0', !selected && 'font-normal text-muted-foreground')}
              onClick={() => onChange(selected ? days.filter(other => other !== day) : [...days, day].sort())}>
              {label}
            </Button>
          );
        })}
      </div>
      {missing && <p role="alert" tabIndex={-1} ref={errorRef} className="text-xs text-now outline-none">Escolha pelo menos um dia para este treino.</p>}
    </fieldset>
  );
}

/** One workout of the routine: folded to its name, or open with its days and exercises. */
export function WorkoutFields({ workout, title, mode, open, missingDays, onOpen, onChange, onRemove, onCreateExercise }: {
  workout: DraftWorkout;
  title: string;
  mode: RoutineMode;
  open: boolean;
  missingDays: boolean;
  onOpen: (open: boolean) => void;
  onChange: (change: Partial<DraftWorkout>) => void;
  /** Absent when it is the only one left. */
  onRemove?: () => void;
  onCreateExercise: (name: string) => void;
}) {
  const [renaming, setRenaming] = useState(false);
  const [picking, setPicking] = useState(false);
  const { exercises } = workout;
  const fixed = mode === 'FIXED_DAYS';
  const toggle = (exercise: Exercise) => onChange({
    exercises: exercises.some(item => refKey(item.exercise) === refKey(exercise))
      ? exercises.filter(item => refKey(item.exercise) !== refKey(exercise))
      : [...exercises, { exercise, sets: 3, repsMin: 10, repsMax: 10 }],
  });
  return (
    <section aria-label={title} className="py-1">
      <div className="flex items-center gap-2">
        <Button type="button" variant="ghost" aria-expanded={open} onClick={() => onOpen(!open)}
          className="h-auto min-h-11 min-w-0 flex-1 justify-start whitespace-normal px-0 text-left hover:no-underline">
          <ChevronDown aria-hidden className="t-chevron text-muted-foreground" />
          <span className="min-w-0 flex-1 break-words">
            {title}
            {fixed && !open && <span className="block text-xs font-normal text-muted-foreground">{weekdayNames(workout.weekdays).join(' · ') || 'Sem dias definidos'}</span>}
          </span>
          <span className="shrink-0 text-xs font-normal tabular-nums text-muted-foreground">{exerciseCount(exercises.length)}</span>
        </Button>
        <Button type="button" variant="ghost" size="icon" aria-label={`Editar nome de ${title}`} aria-expanded={open && renaming} className="-mr-2 shrink-0 max-md:size-11"
          onClick={() => { onOpen(true); setRenaming(!open || !renaming); }}>
          <Pencil aria-hidden />
        </Button>
      </div>
      <Collapse open={open} className="-mx-1 px-1 pb-2">
        {renaming && (
          <div className="flex items-center gap-2 py-2">
            <Input aria-label="Nome do treino" value={workout.name} autoFocus maxLength={NAME_MAX} className="min-w-0 max-md:h-11" onChange={event => onChange({ name: event.target.value })}
              onKeyDown={event => { if (event.key !== 'Enter') return; event.preventDefault(); setRenaming(false); }} />
            {onRemove && <Button type="button" variant="ghost" size="icon" aria-label={`Remover ${title}`} className="shrink-0 max-md:size-11" onClick={onRemove}><Trash2 aria-hidden /></Button>}
            <Button type="button" variant="secondary" size="icon" aria-label="Confirmar nome" className="shrink-0 max-md:size-11" onClick={() => setRenaming(false)}><Check aria-hidden /></Button>
          </div>
        )}
        {fixed && <DayPicker title={title} days={workout.weekdays} missing={missingDays && !workout.weekdays.length} onChange={weekdays => onChange({ weekdays })} />}
        {picking ? (
          <div className="py-2">
            <ExercisePicker className="max-h-52" picked={exercises.map(({ exercise }) => refKey(exercise))} onToggle={toggle} onDone={() => setPicking(false)} onCreate={onCreateExercise} />
          </div>
        ) : (
          <>
            <RoutineExerciseList title={title} items={exercises} onChange={next => onChange({ exercises: next })} />
            <Button type="button" variant="outline" size="sm" className="mt-2 w-full border-dashed bg-transparent max-md:h-11" disabled={exercises.length >= MAX_ROUTINE_EXERCISES} onClick={() => setPicking(true)}>
              <Plus aria-hidden />Adicionar exercício
            </Button>
          </>
        )}
      </Collapse>
    </section>
  );
}
