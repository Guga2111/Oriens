import { useState } from 'react';
import { Link } from 'react-router';
import { Clock, Repeat } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { useToggleHabitOccurrence } from '@/hooks/useHabitOccurrences';
import { useSound } from '@/hooks/useSound';
import { apiError } from '@/lib/api-error';
import { isWorkVersionConflict } from '@/lib/work-form';
import { cn } from '@/lib/utils';
import type { HabitOccurrence, HabitOccurrenceState } from '@/types/statistics';

const STATE_LABELS: Record<HabitOccurrenceState, string> = {
  PENDING: 'pendente',
  DONE: 'feito',
  MISSED: 'atrasado',
  UPCOMING: 'em breve',
  OPTIONAL: 'livre',
};

const chip =
  'inline-flex h-6 flex-none items-center gap-1 whitespace-nowrap rounded-md border border-border px-2 text-xs font-normal text-foreground [&_svg]:size-3 [&_svg]:shrink-0';

interface HabitOccurrenceRowProps {
  occurrence: HabitOccurrence;
  onAfterToggle?: () => void;
  onRefresh?: () => void;
}

/**
 * Linha de ocorrência de hábito na tela Hoje (S1), construída sobre os mesmos
 * primitivos de `TaskRow`, sem ações de tarefa (planejar, mover, excluir).
 */
export function HabitOccurrenceRow({ occurrence, onAfterToggle, onRefresh }: HabitOccurrenceRowProps) {
  const toggle = useToggleHabitOccurrence();
  const playConcludedSound = useSound('/concluding-sound.wav');
  const [announcement, setAnnouncement] = useState('');
  const [feedbackError, setFeedbackError] = useState<unknown>(null);

  const isDone = occurrence.state === 'DONE';
  const isUpcoming = occurrence.state === 'UPCOMING';
  const isMissed = occurrence.state === 'MISSED';
  const isPending = toggle.isPending;

  const handleToggle = async () => {
    if (isUpcoming || isPending) return;
    setFeedbackError(null);
    const nextCompleted = !isDone;
    try {
      await toggle.mutateAsync({
        habitId: occurrence.habitId,
        date: occurrence.date,
        version: occurrence.version,
        completed: nextCompleted,
      });
      if (nextCompleted) {
        setAnnouncement(`Hábito concluído: ${occurrence.name}`);
        playConcludedSound();
      } else {
        setAnnouncement(`Hábito reaberto: ${occurrence.name}`);
      }
      onAfterToggle?.();
    } catch (error) {
      setFeedbackError(error);
    }
  };

  const conflictMessage =
    feedbackError && (isWorkVersionConflict(feedbackError) || apiError(feedbackError).code === 'VERSION_CONFLICT')
      ? 'O hábito mudou em outra sessão. Recarregue os dados e tente novamente.'
      : undefined;

  return (
    <li
      id={`habit-row-${occurrence.habitId}-${occurrence.date}`}
      tabIndex={-1}
      className="relative flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-2 py-1.5 last:border-b-0 hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background md:flex-nowrap"
    >
      <div className="relative z-10 -m-2 flex h-10 w-10 shrink-0 items-center justify-center">
        <Checkbox
          className="task-completion after:-inset-[14px]"
          checked={isDone}
          onCheckedChange={() => void handleToggle()}
          disabled={isUpcoming || isPending}
          aria-busy={isPending}
          aria-label={
            isUpcoming
              ? `Concluir hábito ${occurrence.name} (em breve)`
              : isDone
                ? `Reabrir hábito ${occurrence.name}`
                : `Concluir hábito ${occurrence.name}`
          }
        />
      </div>

      <p
        className={cn(
          'min-w-0 flex-1 basis-40 truncate text-sm text-foreground md:min-w-60',
          isDone && 'text-muted-foreground line-through',
          isUpcoming && 'text-muted-foreground',
        )}
        title={occurrence.name}
      >
        {occurrence.name}
      </p>

      <div className="relative z-10 flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-md:order-last max-md:basis-full max-md:justify-start max-md:pl-9">
        {occurrence.startTime && (
          <span className={cn(chip, 'tabular-nums')} title={`Horário ${occurrence.startTime.slice(0, 5)}`}>
            <Clock aria-hidden className="text-muted-foreground" />
            {occurrence.startTime.slice(0, 5)}
          </span>
        )}

        <span className={chip}>
          <Repeat aria-hidden className="text-muted-foreground" />
          <span>
            {occurrence.milestone
              ? `Hábito · Marco ${occurrence.milestone.title}`
              : occurrence.goal
                ? `Hábito · Meta ${occurrence.goal.title}`
                : 'Hábito'}
          </span>
        </span>

        {occurrence.weeklyTarget !== null && (
          <span className={cn(chip, 'tabular-nums text-muted-foreground')}>
            {occurrence.weekDone ?? 0} de {occurrence.weeklyTarget} nesta semana
          </span>
        )}

        <span
          className={cn(
            chip,
            isMissed ? 'text-negative' : 'text-muted-foreground',
          )}
        >
          {STATE_LABELS[occurrence.state]}
        </span>

        <Button
          asChild
          variant="ghost"
          size="sm"
          className="h-6 px-2 text-xs text-muted-foreground hover:text-foreground"
        >
          <Link to={`/habits?habit=${occurrence.habitId}`} aria-label={`Abrir hábito ${occurrence.name}`}>
            Abrir hábito
          </Link>
        </Button>
      </div>

      <span className="sr-only" aria-live="polite">
        {announcement}
      </span>

      <div className="basis-full empty:hidden">
        <WorkFeedback
          error={feedbackError}
          message={conflictMessage}
          retry={() => {
            setFeedbackError(null);
            onRefresh?.();
          }}
        />
      </div>
    </li>
  );
}
