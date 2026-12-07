import { useState } from 'react';
import { Link } from 'react-router';
import { Clock, Flag, MoreHorizontal, Repeat } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { useToggleHabitOccurrence } from '@/hooks/useHabitOccurrences';
import { useSound } from '@/hooks/useSound';
import { apiError } from '@/lib/api-error';
import { isWorkVersionConflict } from '@/lib/work-form';
import { cn } from '@/lib/utils';
import type { HabitOccurrence } from '@/types/statistics';

/** Matches `TaskProperties.tsx`'s row chip scale so habit badges sit at the exact same size as task chips. */
const HABIT_CHIP = 'h-6 flex-none gap-1 bg-transparent px-2 text-xs [&_svg]:size-3';

function occurrenceCheckboxLabel(occurrence: HabitOccurrence): string {
  if (occurrence.state === 'UPCOMING') {
    return `Hábito futuro ${occurrence.name} (indisponível para marcação)`;
  }
  return occurrence.state === 'DONE'
    ? `Reabrir hábito ${occurrence.name}`
    : `Concluir hábito ${occurrence.name}`;
}

function HabitOccurrenceChips({ occurrence }: { occurrence: HabitOccurrence }) {
  const isUpcoming = occurrence.state === 'UPCOMING';
  const isMissed = occurrence.state === 'MISSED';
  const contextLabel = occurrence.milestone?.title ?? occurrence.goal?.title ?? null;
  const contextTitle =
    occurrence.milestone && occurrence.goal
      ? `${occurrence.goal.title} › ${occurrence.milestone.title}`
      : (contextLabel ?? undefined);

  return (
    <div className="relative z-10 flex min-w-0 flex-wrap items-center justify-end gap-1.5 max-md:order-last max-md:basis-full max-md:justify-start max-md:pl-9">
      <Badge
        variant="property"
        className={cn(HABIT_CHIP, 'border-primary/40 text-primary [&_svg]:text-primary')}
      >
        <Repeat aria-hidden />
        Hábito
      </Badge>

      {isUpcoming && (
        <Badge variant="property" className={cn(HABIT_CHIP, 'text-muted-foreground')}>
          Previsto
        </Badge>
      )}

      {isMissed && (
        <Badge variant="property" className={cn(HABIT_CHIP, 'border-negative/50 text-negative')}>
          Falta
        </Badge>
      )}

      {contextLabel && (
        <Badge variant="property" className={HABIT_CHIP} title={contextTitle}>
          <Flag aria-hidden />
          <span className="max-w-48 truncate">{contextLabel}</span>
        </Badge>
      )}

      {occurrence.startTime && (
        <Badge
          variant="property"
          className={cn(HABIT_CHIP, 'tabular-nums')}
          title={`Horário ${occurrence.startTime.slice(0, 5)}`}
        >
          <Clock aria-hidden />
          {occurrence.startTime.slice(0, 5)}
        </Badge>
      )}
    </div>
  );
}

interface HabitOccurrenceRowProps {
  occurrence: HabitOccurrence;
  onAfterToggle?: () => void;
  onRefresh?: () => void;
}

/**
 * Linha de ocorrência de hábito na tela Hoje (S1), alinhada pixel-perfect à `TaskRow`:
 * checkbox à esquerda, título + subtítulo de progresso semanal, chips compactos
 * (`[↻ Hábito]`, estado excepcional, contexto e horário) e menu `⋯` à direita.
 */
export function HabitOccurrenceRow({ occurrence, onAfterToggle, onRefresh }: HabitOccurrenceRowProps) {
  const toggle = useToggleHabitOccurrence();
  const playConcludedSound = useSound('/concluding-sound.wav');
  const [announcement, setAnnouncement] = useState('');
  const [feedbackError, setFeedbackError] = useState<unknown>(null);

  const isDone = occurrence.state === 'DONE';
  const isUpcoming = occurrence.state === 'UPCOMING';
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
      className={cn(
        'relative flex min-h-11 flex-wrap items-center gap-x-3 gap-y-1.5 border-b px-2 py-1.5 last:border-b-0 hover:bg-accent/50 focus:outline-none focus:ring-2 focus:ring-ring focus:ring-offset-2 focus:ring-offset-background md:flex-nowrap',
        isUpcoming && 'opacity-65',
      )}
    >
      <div className="relative z-10 -m-2 flex h-10 w-10 shrink-0 items-center justify-center">
        <Checkbox
          className="task-completion after:-inset-[14px]"
          checked={isDone}
          onCheckedChange={() => void handleToggle()}
          disabled={isUpcoming || isPending}
          aria-busy={isPending}
          aria-label={occurrenceCheckboxLabel(occurrence)}
        />
      </div>

      <div className="min-w-0 flex-1 basis-40 md:min-w-60">
        <p
          className={cn(
            'truncate text-sm text-foreground',
            isDone && 'text-muted-foreground line-through',
          )}
          title={occurrence.name}
        >
          {occurrence.name}
        </p>
        {occurrence.weeklyTarget !== null && (
          <p className="text-xs tabular-nums text-muted-foreground">
            {occurrence.weekDone ?? 0} de {occurrence.weeklyTarget} nesta semana
          </p>
        )}
      </div>

      <HabitOccurrenceChips occurrence={occurrence} />

      <DropdownMenu>
        <DropdownMenuTrigger asChild>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="relative z-10 h-11 w-11 md:h-8 md:w-8"
            aria-label={`Ações do hábito ${occurrence.name}`}
          >
            <MoreHorizontal className="h-4 w-4" aria-hidden />
          </Button>
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" className="max-sm:[&_[role=menuitem]]:min-h-11">
          <DropdownMenuItem asChild>
            <Link to={`/habits?habit=${occurrence.habitId}`}>Abrir hábito</Link>
          </DropdownMenuItem>
        </DropdownMenuContent>
      </DropdownMenu>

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
