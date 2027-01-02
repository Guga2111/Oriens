import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  CircleCheck,
  CircleDot,
  Flag,
  ListTree,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { ObjectiveStatusPicker } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useToggleMilestoneTask, useUpdateGoal, useUpdateMilestone } from '@/hooks/useGoals';
import { useProductToday } from '@/hooks/useProductToday';
import {
  countOpenGoalMilestones,
  countOpenMilestoneTasks,
  formatGoalHabitRecurrence,
  milestoneRailState,
} from '@/lib/goal-checklist';
import { GoalIcon } from '@/components/goals/GoalIcon';
import {
  COMPACT_CHIP_CLASS,
  formatGoalPeriod,
  formatGoalProgress,
  formatGoalTimeRemaining,
  goalProgressPercent,
  goalStatusDotClass,
  OVERDUE_BADGE_CLASS,
} from '@/lib/goal-icons';
import { formatStreakValue } from '@/lib/habits';
import type { ObjectiveStatus } from '@/lib/objectives';
import { formatRate, rate } from '@/lib/statistics';
import { cn } from '@/lib/utils';
import type { GoalHabitView, GoalTreeNode, MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';

function collectGoalHabits(goal: GoalTreeNode): GoalHabitView[] {
  const seen = new Set<number>();
  const combined: GoalHabitView[] = [];
  for (const habit of [...goal.habits, ...goal.milestones.flatMap(ms => ms.habits)]) {
    if (!seen.has(habit.id)) {
      seen.add(habit.id);
      combined.push(habit);
    }
  }
  return combined;
}

function SheetMilestoneDot({ milestone, today }: { milestone: MilestoneTreeNode; today: string }) {
  const state = milestoneRailState(milestone, today);
  if (state === 'concluded') {
    return (
      <span
        aria-hidden
        className="flex size-5 shrink-0 items-center justify-center rounded-full bg-state-completed text-background"
      >
        <CircleCheck className="size-3.5" />
      </span>
    );
  }
  if (state === 'overdue') {
    return (
      <span
        aria-hidden
        className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-negative bg-card"
      >
        <span className="size-1.5 rounded-full bg-negative" />
      </span>
    );
  }
  if (state === 'in_progress') {
    return (
      <span
        aria-hidden
        className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-primary bg-primary/10"
      >
        <span className="size-1.5 rounded-full bg-primary" />
      </span>
    );
  }
  return (
    <span
      aria-hidden
      className="flex size-5 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card"
    />
  );
}

function GoalSegmentedProgressBar({ goal }: { goal: GoalTreeNode }) {
  const percent = goalProgressPercent(goal.completedMilestones, goal.nonCancelledMilestones);
  const activeMilestones = goal.milestones.filter(ms => ms.status !== 'CANCELLED');
  const progressText = formatGoalProgress(
    goal.completedMilestones,
    goal.nonCancelledMilestones,
    'marcos',
  );

  return (
    <div className="space-y-2 rounded-lg border bg-muted/25 p-3">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">Progresso dos marcos</span>
        <span className="font-semibold tabular-nums text-foreground">
          {goal.nonCancelledMilestones > 0
            ? `${progressText}${percent !== null ? ` · ${percent}%` : ''}`
            : 'Sem itens'}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`Progresso dos marcos: ${progressText}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? 0}
        className="flex gap-1"
      >
        {activeMilestones.length > 0 ? (
          activeMilestones.map(ms => (
            <span
              key={ms.id}
              data-segment-status={ms.status}
              className={cn(
                'h-1.5 flex-1 rounded-full transition-colors',
                ms.status === 'CONCLUDED'
                  ? 'bg-state-completed'
                  : ms.status === 'ON_DOING'
                    ? 'bg-primary'
                    : 'bg-muted-foreground/20',
              )}
            />
          ))
        ) : (
          <span className="h-1.5 flex-1 rounded-full bg-muted-foreground/20" />
        )}
      </div>
    </div>
  );
}

function MilestoneSegmentedProgressBar({ milestone }: { milestone: MilestoneTreeNode }) {
  const percent = goalProgressPercent(milestone.completedTasks, milestone.nonCancelledTasks);
  const segments = Math.min(8, Math.max(4, milestone.nonCancelledTasks || 4));
  const filledSegments =
    milestone.nonCancelledTasks > 0
      ? Math.round((Math.min(milestone.completedTasks, milestone.nonCancelledTasks) / milestone.nonCancelledTasks) * segments)
      : 0;
  const progressText = formatGoalProgress(
    milestone.completedTasks,
    milestone.nonCancelledTasks,
    'tarefas',
  );

  return (
    <div className="space-y-2 rounded-lg border bg-muted/25 p-3">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="text-muted-foreground">Progresso das tarefas</span>
        <span className="font-semibold tabular-nums text-foreground">
          {milestone.nonCancelledTasks > 0
            ? `${progressText}${percent !== null ? ` · ${percent}%` : ''}`
            : 'Sem itens'}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`Progresso das tarefas: ${progressText}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? 0}
        className="flex gap-1"
      >
        {Array.from({ length: segments }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-1.5 flex-1 rounded-full transition-colors',
              index < filledSegments ? 'bg-state-completed' : 'bg-muted-foreground/20',
            )}
          />
        ))}
      </div>
    </div>
  );
}

function GoalHabitsList({ habits, emptyText }: { habits: GoalHabitView[]; emptyText: string }) {
  if (habits.length === 0) {
    return <p className="text-xs text-muted-foreground">{emptyText}</p>;
  }
  return (
    <ul className="divide-y rounded-lg border bg-card">
      {habits.map(habit => {
        const habitRate = rate(habit.completed, habit.expected);
        const habitPercent = habitRate !== null ? Math.round(habitRate) : 0;
        const weekly = habit.weeklyTarget !== null;
        const recurrence = formatGoalHabitRecurrence(habit);
        return (
          <li key={habit.id} className="flex items-center gap-3 px-3 py-2.5">
            <Repeat aria-hidden className="size-3.5 shrink-0 text-primary" />
            <div className="min-w-0 flex-1">
              <p className="truncate text-sm font-medium text-foreground">{habit.name}</p>
              <p className="text-2xs text-muted-foreground">
                {recurrence} · seq. {formatStreakValue(habit.currentStreak, weekly)}
              </p>
            </div>
            <div className="flex shrink-0 items-center gap-2">
              <div
                className="hidden h-1.5 w-14 overflow-hidden rounded-full bg-muted sm:block"
                aria-hidden
              >
                <div
                  className="h-full rounded-full bg-primary"
                  style={{ width: `${habitPercent}%` }}
                />
              </div>
              <span className="w-10 text-right text-xs font-semibold tabular-nums text-foreground">
                {formatRate(habitRate)}
              </span>
            </div>
          </li>
        );
      })}
    </ul>
  );
}

function MilestoneTasksList({
  tasks,
  busyTaskId,
  onToggle,
}: {
  tasks: MilestoneTaskView[];
  busyTaskId: number | null;
  onToggle: (task: MilestoneTaskView) => void;
}) {
  if (tasks.length === 0) {
    return <p className="text-xs text-muted-foreground">Nenhuma tarefa vinculada a este marco.</p>;
  }
  return (
    <ul className="rounded-lg border bg-card px-3 py-1.5">
      {tasks.map(task => {
        const done = task.status === 'CONCLUDED';
        const doing = task.status === 'ON_DOING';
        const cancelled = task.status === 'CANCELLED';
        const busy = busyTaskId === task.id;
        return (
          <li
            key={task.id}
            className="-mx-2 flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-accent/40"
          >
            <Checkbox
              className="task-completion shrink-0"
              checked={done ? true : doing ? 'indeterminate' : false}
              disabled={busy || cancelled}
              aria-label={done ? `Reabrir tarefa ${task.title}` : `Concluir tarefa ${task.title}`}
              onCheckedChange={() => onToggle(task)}
            />
            <Button
              type="button"
              variant="ghost"
              disabled={busy || cancelled}
              onClick={() => onToggle(task)}
              className={cn(
                'h-auto min-w-0 flex-1 justify-start whitespace-normal break-words px-0 py-0 text-left text-sm font-normal text-foreground hover:bg-transparent max-md:min-h-0 max-md:min-w-0',
                (done || cancelled) && 'text-muted-foreground line-through',
              )}
              title={task.title}
            >
              {task.title}
            </Button>
            {doing && (
              <Badge
                variant="property"
                className={cn(COMPACT_CHIP_CLASS, 'border-now/40 text-foreground [&_svg]:!text-now')}
              >
                <CircleDot aria-hidden />
                Em andamento
              </Badge>
            )}
            {cancelled && (
              <Badge variant="property" className={cn(COMPACT_CHIP_CLASS, 'text-muted-foreground')}>
                Cancelada
              </Badge>
            )}
          </li>
        );
      })}
    </ul>
  );
}

function PropertyStrip({
  status,
  statusLabel,
  startDate,
  dueDate,
  today,
  busy,
  onStatusChange,
  onEdit,
  onDelete,
  editLabel,
  deleteLabel,
}: {
  status: ObjectiveStatus;
  statusLabel: string;
  startDate: string | null;
  dueDate: string | null;
  today: string;
  busy: boolean;
  onStatusChange: (status: ObjectiveStatus) => void;
  onEdit: () => void;
  onDelete: () => void;
  editLabel: string;
  deleteLabel: string;
}) {
  const remaining = formatGoalTimeRemaining(dueDate, status, today);
  const overdue = remaining.overdue;

  return (
    <div className="flex flex-wrap items-center justify-between gap-1.5 border-y py-2.5 sm:flex-nowrap">
      <div className="flex min-w-0 flex-wrap items-center gap-1">
        <ObjectiveStatusPicker
          density="compact"
          label={statusLabel}
          value={status}
          disabled={busy}
          onChange={onStatusChange}
        />
        {overdue && (
          <Badge variant="property" className={OVERDUE_BADGE_CLASS}>
            <AlertTriangle aria-hidden />
            Atrasada
          </Badge>
        )}
        <span className="inline-flex h-6 items-center gap-1 rounded-md border border-border px-1.5 text-xs tabular-nums text-muted-foreground">
          <CalendarDays aria-hidden className="size-3 shrink-0" />
          <span>{formatGoalPeriod(startDate, dueDate, true)}</span>
        </span>
        <span
          className={cn(
            'inline-flex h-6 items-center gap-1 rounded-md border border-border px-1.5 text-xs tabular-nums',
            overdue ? 'border-negative/40 text-negative' : 'text-muted-foreground',
          )}
        >
          <Flag aria-hidden className="size-3 shrink-0" />
          <span>{remaining.label}</span>
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-0.5">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6 text-muted-foreground hover:text-foreground max-md:min-h-0 max-md:min-w-0"
          disabled={busy}
          aria-label={editLabel}
          onClick={onEdit}
        >
          <Pencil aria-hidden className="!size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-6 text-muted-foreground hover:text-destructive max-md:min-h-0 max-md:min-w-0"
          disabled={busy}
          aria-label={deleteLabel}
          onClick={onDelete}
        >
          <Trash2 aria-hidden className="!size-3.5" />
        </Button>
      </div>
    </div>
  );
}

function GoalDetailBody({
  goal,
  today,
  busy,
  onStatusChange,
  onEditGoal,
  onDeleteGoal,
  onAddMilestone,
  onSelectMilestone,
}: {
  goal: GoalTreeNode;
  today: string;
  busy: boolean;
  onStatusChange: (status: ObjectiveStatus) => void;
  onEditGoal: () => void;
  onDeleteGoal: () => void;
  onAddMilestone: () => void;
  onSelectMilestone: (milestoneId: number) => void;
}) {
  const openMilestonesCount = countOpenGoalMilestones(goal);
  const linkedHabits = collectGoalHabits(goal);

  return (
    <div className="space-y-5">
      <PropertyStrip
        status={goal.status}
        statusLabel="Status da meta"
        startDate={goal.startDate}
        dueDate={goal.dueDate}
        today={today}
        busy={busy}
        onStatusChange={onStatusChange}
        onEdit={onEditGoal}
        onDelete={onDeleteGoal}
        editLabel={`Editar meta ${goal.title}`}
        deleteLabel={`Excluir meta ${goal.title}`}
      />

      {goal.status === 'CONCLUDED' && openMilestonesCount > 0 && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-now/50 bg-now/10 px-3 py-2 text-xs text-foreground"
        >
          <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-now" />
          <span>
            Há {openMilestonesCount}{' '}
            {openMilestonesCount === 1 ? 'marco aberto' : 'marcos abertos'}. Nada foi concluído
            automaticamente.
          </span>
        </div>
      )}

      <GoalSegmentedProgressBar goal={goal} />

      {goal.description && (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
          {goal.description}
        </p>
      )}

      {goal.completionCriteria && (
        <div className="space-y-1">
          <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">
            Critério de conclusão
          </p>
          <p className="whitespace-pre-wrap break-words rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed text-foreground">
            {goal.completionCriteria}
          </p>
        </div>
      )}

      <section aria-labelledby={`goal-sheet-milestones-${goal.id}`} className="space-y-2">
        <div className="flex items-center justify-between gap-2">
          <h3
            id={`goal-sheet-milestones-${goal.id}`}
            className="text-2xs font-medium uppercase tracking-wider text-muted-foreground"
          >
            Marcos ({goal.milestones.length})
          </h3>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground max-md:min-h-0 max-md:min-w-0"
            onClick={onAddMilestone}
          >
            <Plus aria-hidden className="!size-3" />
            Novo marco
          </Button>
        </div>
        {goal.milestones.length === 0 ? (
          <p className="text-xs text-muted-foreground">Nenhum marco cadastrado para esta meta.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {goal.milestones.map(ms => (
              <li key={ms.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="flex h-auto w-full items-center justify-start gap-2.5 rounded-none px-3 py-2.5 text-left font-normal hover:bg-accent/40"
                  onClick={() => onSelectMilestone(ms.id)}
                >
                  <SheetMilestoneDot milestone={ms} today={today} />
                  <span
                    className={cn(
                      'min-w-0 flex-1 truncate text-sm text-foreground',
                      ms.status === 'CONCLUDED' && 'text-muted-foreground',
                    )}
                  >
                    {ms.title}
                  </span>
                  <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                    {ms.nonCancelledTasks > 0
                      ? `${ms.completedTasks}/${ms.nonCancelledTasks}`
                      : '—'}
                  </span>
                  <ChevronRight aria-hidden className="!size-3.5 shrink-0 text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section aria-labelledby={`goal-sheet-habits-${goal.id}`} className="space-y-2">
        <h3
          id={`goal-sheet-habits-${goal.id}`}
          className="text-2xs font-medium uppercase tracking-wider text-muted-foreground"
        >
          Hábitos ligados ({linkedHabits.length})
        </h3>
        <GoalHabitsList
          habits={linkedHabits}
          emptyText="Nenhum hábito vinculado a esta meta."
        />
      </section>
    </div>
  );
}

function MilestoneDetailBody({
  milestone,
  today,
  busy,
  busyTaskId,
  onStatusChange,
  onEditMilestone,
  onDeleteMilestone,
  onToggleTask,
}: {
  milestone: MilestoneTreeNode;
  today: string;
  busy: boolean;
  busyTaskId: number | null;
  onStatusChange: (status: ObjectiveStatus) => void;
  onEditMilestone: () => void;
  onDeleteMilestone: () => void;
  onToggleTask: (task: MilestoneTaskView) => void;
}) {
  const openTasksCount = countOpenMilestoneTasks(milestone);

  return (
    <div className="space-y-5">
      <PropertyStrip
        status={milestone.status}
        statusLabel="Status do marco"
        startDate={milestone.startDate}
        dueDate={milestone.dueDate}
        today={today}
        busy={busy}
        onStatusChange={onStatusChange}
        onEdit={onEditMilestone}
        onDelete={onDeleteMilestone}
        editLabel={`Editar marco ${milestone.title}`}
        deleteLabel={`Excluir marco ${milestone.title}`}
      />

      {milestone.status === 'CONCLUDED' && openTasksCount > 0 && (
        <div
          role="status"
          className="flex items-center gap-2 rounded-lg border border-now/50 bg-now/10 px-3 py-2 text-xs text-foreground"
        >
          <AlertTriangle aria-hidden className="size-3.5 shrink-0 text-now" />
          <span>
            Há {openTasksCount} {openTasksCount === 1 ? 'tarefa aberta' : 'tarefas abertas'}. Nada
            foi concluído automaticamente.
          </span>
        </div>
      )}

      {milestone.outOfGoalRange && (
        <div className="flex items-start gap-2 rounded-lg border border-now/50 bg-now/10 px-3 py-2 text-xs text-foreground">
          <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0 text-now" />
          <span>As datas deste marco saem do período definido para a meta.</span>
        </div>
      )}

      <MilestoneSegmentedProgressBar milestone={milestone} />

      {milestone.description && (
        <p className="whitespace-pre-wrap break-words text-sm leading-relaxed text-muted-foreground">
          {milestone.description}
        </p>
      )}

      {milestone.completionCriteria && (
        <div className="space-y-1">
          <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">
            Critério de conclusão
          </p>
          <p className="whitespace-pre-wrap break-words rounded-lg border bg-muted/20 p-3 text-xs leading-relaxed text-foreground">
            {milestone.completionCriteria}
          </p>
        </div>
      )}

      <section aria-labelledby={`ms-sheet-tasks-${milestone.id}`} className="space-y-2">
        <h3
          id={`ms-sheet-tasks-${milestone.id}`}
          className="text-2xs font-medium uppercase tracking-wider text-muted-foreground"
        >
          Tarefas ({milestone.completedTasks}/{milestone.nonCancelledTasks})
        </h3>
        <MilestoneTasksList
          tasks={milestone.tasks}
          busyTaskId={busyTaskId}
          onToggle={onToggleTask}
        />
      </section>

      <section aria-labelledby={`ms-sheet-habits-${milestone.id}`} className="space-y-2">
        <h3
          id={`ms-sheet-habits-${milestone.id}`}
          className="text-2xs font-medium uppercase tracking-wider text-muted-foreground"
        >
          Hábitos ligados ({milestone.habits.length})
        </h3>
        <GoalHabitsList
          habits={milestone.habits}
          emptyText="Nenhum hábito ligado a este marco."
        />
      </section>
    </div>
  );
}

function GoalSheetHeader({
  goal,
  activeMilestone,
  today,
  busy,
  onBack,
  onClose,
}: {
  goal: GoalTreeNode;
  activeMilestone: MilestoneTreeNode | null;
  today: string;
  busy: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const item = activeMilestone ?? goal;
  const overdue = formatGoalTimeRemaining(item.dueDate, item.status, today).overdue;
  const subtitle = activeMilestone
    ? goal.category
      ? `Marco · ${goal.category}`
      : 'Marco'
    : goal.category;

  return (
    <header className="shrink-0 px-4 pb-3 pt-5">
      {activeMilestone && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 mb-2 h-7 px-2 text-xs font-medium text-muted-foreground hover:text-foreground"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden className="!size-3.5" />
          <span className="truncate">{goal.title}</span>
        </Button>
      )}
      <div className="flex items-start justify-between gap-3">
        <div className="flex min-w-0 flex-1 items-start gap-3">
          <span className="relative flex size-11 shrink-0 items-center justify-center rounded-xl bg-muted text-muted-foreground">
            {activeMilestone ? (
              <Flag aria-hidden className="size-5" />
            ) : (
              <GoalIcon icon={goal.icon} aria-hidden className="size-5" />
            )}
            <span
              aria-hidden
              className={cn(
                'absolute -bottom-0.5 -right-0.5 size-2.5 rounded-full ring-2 ring-card',
                goalStatusDotClass(item.status, overdue),
              )}
            />
          </span>
          <div className="min-w-0 flex-1">
            <SheetTitle className="break-words text-base font-semibold leading-snug">
              {activeMilestone ? activeMilestone.title : goal.title}
            </SheetTitle>
            {subtitle && (
              <p className="mt-0.5 truncate text-xs text-muted-foreground">{subtitle}</p>
            )}
            <SheetDescription className="sr-only">
              {activeMilestone
                ? `Detalhes do marco ${activeMilestone.title}`
                : `Detalhes da meta ${goal.title}`}
            </SheetDescription>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0 max-md:min-h-0 max-md:min-w-0"
          disabled={busy}
          aria-label="Fechar detalhes"
          onClick={onClose}
        >
          <X aria-hidden className="size-4" />
        </Button>
      </div>
    </header>
  );
}

export interface GoalDetailSheetProps {
  goal: GoalTreeNode | null;
  initialMilestoneId?: number | null;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onEditGoal: (goal: GoalTreeNode) => void;
  onDeleteGoal: (goal: GoalTreeNode) => void;
  onAddMilestone: (goal: GoalTreeNode) => void;
  onEditMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
  onDeleteMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
}

export function GoalDetailSheet({
  goal,
  initialMilestoneId = null,
  open,
  onOpenChange,
  onEditGoal,
  onDeleteGoal,
  onAddMilestone,
  onEditMilestone,
  onDeleteMilestone,
}: GoalDetailSheetProps) {
  const navigate = useNavigate();
  const today = useProductToday();
  const [selectedMilestoneId, setSelectedMilestoneId] = useState<number | null>(initialMilestoneId);
  const [prevKey, setPrevKey] = useState<string>(`${goal?.id ?? 'none'}:${initialMilestoneId ?? 'none'}:${open}`);
  const [busyTaskId, setBusyTaskId] = useState<number | null>(null);
  const [actionError, setActionError] = useState<unknown>(null);

  const currentKey = `${goal?.id ?? 'none'}:${initialMilestoneId ?? 'none'}:${open}`;
  if (currentKey !== prevKey) {
    setPrevKey(currentKey);
    setSelectedMilestoneId(initialMilestoneId);
    setActionError(null);
  }

  const updateGoal = useUpdateGoal();
  const updateMilestone = useUpdateMilestone();
  const toggleTask = useToggleMilestoneTask();

  if (!open || !goal) return null;

  const activeMilestone =
    selectedMilestoneId !== null
      ? goal.milestones.find(item => item.id === selectedMilestoneId) ?? null
      : null;

  const busy = updateGoal.isPending || updateMilestone.isPending;

  const handleGoalStatus = async (status: ObjectiveStatus) => {
    if (status === goal.status) return;
    setActionError(null);
    try {
      await updateGoal.mutateAsync({ id: goal.id, version: goal.version, body: { status } });
      toast.success('Status da meta atualizado.');
    } catch (err) {
      setActionError(err);
    }
  };

  const handleMilestoneStatus = async (milestone: MilestoneTreeNode, status: ObjectiveStatus) => {
    if (status === milestone.status) return;
    setActionError(null);
    try {
      await updateMilestone.mutateAsync({
        goalId: goal.id,
        milestoneId: milestone.id,
        version: milestone.version,
        body: { status },
      });
      toast.success('Status do marco atualizado.');
    } catch (err) {
      setActionError(err);
    }
  };

  const handleToggleTask = async (task: MilestoneTaskView) => {
    setActionError(null);
    setBusyTaskId(task.id);
    const nextStatus = task.status === 'CONCLUDED' ? 'PENDING' : 'CONCLUDED';
    try {
      await toggleTask.mutateAsync({ taskId: task.id, version: task.version, status: nextStatus });
    } catch (err) {
      setActionError(err);
    } finally {
      setBusyTaskId(null);
    }
  };

  const handleOpenChecklist = () => {
    onOpenChange(false);
    void navigate(`/goals?view=checklist&goal=${goal.id}`);
  };

  return (
    <Sheet open onOpenChange={next => { if (!next && !busy) onOpenChange(false); }}>
      <SheetContent
        side="right"
        showClose={false}
        className="flex w-full flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-lg"
      >
        <GoalSheetHeader
          goal={goal}
          activeMilestone={activeMilestone}
          today={today}
          busy={busy}
          onBack={() => setSelectedMilestoneId(null)}
          onClose={() => onOpenChange(false)}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 pb-5 pt-2">
          {actionError !== null && (
            <div className="mb-3">
              <WorkFeedback error={actionError} />
            </div>
          )}

          {activeMilestone ? (
            <MilestoneDetailBody
              milestone={activeMilestone}
              today={today}
              busy={busy}
              busyTaskId={busyTaskId}
              onStatusChange={status => void handleMilestoneStatus(activeMilestone, status)}
              onEditMilestone={() => onEditMilestone(goal, activeMilestone)}
              onDeleteMilestone={() => onDeleteMilestone(goal, activeMilestone)}
              onToggleTask={task => void handleToggleTask(task)}
            />
          ) : (
            <GoalDetailBody
              goal={goal}
              today={today}
              busy={busy}
              onStatusChange={status => void handleGoalStatus(status)}
              onEditGoal={() => onEditGoal(goal)}
              onDeleteGoal={() => onDeleteGoal(goal)}
              onAddMilestone={() => onAddMilestone(goal)}
              onSelectMilestone={setSelectedMilestoneId}
            />
          )}
        </div>

        <footer className="flex shrink-0 items-center justify-center border-t px-4 py-3">
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="w-full gap-1.5 text-xs text-muted-foreground hover:text-foreground"
            onClick={handleOpenChecklist}
          >
            <ListTree aria-hidden className="size-3.5" />
            Abrir no Checklist
          </Button>
        </footer>
      </SheetContent>
    </Sheet>
  );
}
