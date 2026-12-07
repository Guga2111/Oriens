import { useState } from 'react';
import { useNavigate } from 'react-router';
import {
  AlertTriangle,
  ArrowLeft,
  CalendarDays,
  ChevronRight,
  Flame,
  ListChecks,
  Pencil,
  Plus,
  Repeat,
  Trash2,
  X,
} from 'lucide-react';
import { toast } from 'sonner';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { ObjectiveStatusIcon, ObjectiveStatusPicker } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Separator } from '@/components/ui/separator';
import { Sheet, SheetContent, SheetDescription, SheetTitle } from '@/components/ui/sheet';
import { useToggleMilestoneTask, useUpdateGoal, useUpdateMilestone } from '@/hooks/useGoals';
import { useProductToday } from '@/hooks/useProductToday';
import {
  formatGoalDeadline,
  formatGoalPeriod,
  formatGoalProgress,
  goalProgressPercent,
  goalStatusLabel,
  OVERDUE_BADGE_CLASS,
  resolveGoalIcon,
} from '@/lib/goal-icons';
import { formatStreakValue } from '@/lib/habits';
import type { ObjectiveStatus } from '@/lib/objectives';
import { formatRate, rate } from '@/lib/statistics';
import { cn } from '@/lib/utils';
import type { GoalHabitView, GoalTreeNode, MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';

function SegmentedProgressBar({
  completed,
  total,
  label,
  unit,
}: {
  completed: number;
  total: number;
  label: string;
  unit: 'marcos' | 'tarefas';
}) {
  const percent = goalProgressPercent(completed, total);
  const segments = total > 0 ? Math.min(total, 12) : 6;
  const filledSegments =
    total > 0 ? Math.round((Math.min(completed, total) / total) * segments) : 0;

  return (
    <div className="space-y-2">
      <div className="flex items-baseline justify-between gap-2 text-xs">
        <span className="font-medium text-foreground">{label}</span>
        <span className="tabular-nums text-muted-foreground">
          {formatGoalProgress(completed, total, unit)}
          {percent !== null && <span className="ml-1.5 font-medium text-foreground">({percent}%)</span>}
        </span>
      </div>
      <div
        role="progressbar"
        aria-label={`${label}: ${formatGoalProgress(completed, total, unit)}`}
        aria-valuemin={0}
        aria-valuemax={100}
        aria-valuenow={percent ?? 0}
        className="flex gap-1"
      >
        {Array.from({ length: segments }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-2 flex-1 rounded-sm transition-colors',
              index < filledSegments ? 'bg-primary' : 'bg-muted',
            )}
          />
        ))}
      </div>
    </div>
  );
}

function GoalHabitsList({ habits, emptyText }: { habits: GoalHabitView[]; emptyText: string }) {
  if (habits.length === 0) {
    return <p className="text-sm text-muted-foreground">{emptyText}</p>;
  }
  return (
    <ul className="space-y-2">
      {habits.map(habit => {
        const habitRate = rate(habit.completed, habit.expected);
        const weekly = habit.weeklyTarget !== null;
        return (
          <li
            key={habit.id}
            className="flex items-center justify-between gap-2 rounded-md border bg-muted/30 px-3 py-2 text-sm"
          >
            <div className="flex min-w-0 items-center gap-2">
              <Repeat aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
              <span className="truncate font-medium text-foreground">{habit.name}</span>
            </div>
            <div className="flex shrink-0 items-center gap-2.5 text-xs tabular-nums text-muted-foreground">
              <span>{formatRate(habitRate)}</span>
              <span className="inline-flex items-center gap-1">
                <Flame
                  aria-hidden
                  className={cn('size-3', habit.currentStreak > 0 ? 'text-streak' : 'text-muted-foreground')}
                />
                {formatStreakValue(habit.currentStreak, weekly)}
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
    return <p className="text-sm text-muted-foreground">Nenhuma tarefa vinculada a este marco.</p>;
  }
  return (
    <ul className="divide-y divide-border rounded-md border">
      {tasks.map(task => {
        const done = task.status === 'CONCLUDED';
        const cancelled = task.status === 'CANCELLED';
        const busy = busyTaskId === task.id;
        return (
          <li key={task.id} className="flex items-center gap-3 px-3 py-2">
            <Checkbox
              className="task-completion"
              checked={done}
              disabled={busy || cancelled}
              aria-label={done ? `Reabrir tarefa ${task.title}` : `Concluir tarefa ${task.title}`}
              onCheckedChange={() => onToggle(task)}
            />
            <span
              className={cn(
                'min-w-0 flex-1 truncate text-sm',
                (done || cancelled) && 'text-muted-foreground line-through',
              )}
              title={task.title}
            >
              {task.title}
            </span>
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
  const deadline = formatGoalDeadline(dueDate, status, today);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border bg-muted/20 px-3 py-2">
      <div className="flex flex-wrap items-center gap-2">
        <ObjectiveStatusPicker
          label={statusLabel}
          value={status}
          disabled={busy}
          onChange={onStatusChange}
        />
        <span className="inline-flex items-center gap-1 text-xs text-muted-foreground">
          <CalendarDays aria-hidden className="size-3.5 shrink-0" />
          <span>{formatGoalPeriod(startDate, dueDate, true)}</span>
        </span>
        {deadline && (
          <Badge
            variant={deadline.overdue ? 'property' : 'secondary'}
            className={
              deadline.overdue
                ? OVERDUE_BADGE_CLASS
                : 'h-5 rounded-md px-1.5 text-xs font-normal'
            }
          >
            {deadline.label}
          </Badge>
        )}
      </div>

      <div className="flex items-center gap-1">
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7"
          disabled={busy}
          aria-label={editLabel}
          onClick={onEdit}
        >
          <Pencil aria-hidden className="size-3.5" />
        </Button>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 text-muted-foreground hover:text-destructive"
          disabled={busy}
          aria-label={deleteLabel}
          onClick={onDelete}
        >
          <Trash2 aria-hidden className="size-3.5" />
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

      {goal.description && (
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{goal.description}</p>
      )}

      {goal.completionCriteria && (
        <div className="rounded-md border bg-muted/20 p-3 text-xs">
          <p className="mb-1 font-medium text-foreground">Critério de conclusão</p>
          <p className="whitespace-pre-wrap break-words text-muted-foreground">{goal.completionCriteria}</p>
        </div>
      )}

      <SegmentedProgressBar
        completed={goal.completedMilestones}
        total={goal.nonCancelledMilestones}
        label="Progresso dos marcos"
        unit="marcos"
      />

      <Separator />

      <section aria-labelledby={`goal-sheet-milestones-${goal.id}`} className="space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <h3 id={`goal-sheet-milestones-${goal.id}`} className="text-sm font-medium text-foreground">
            Marcos ({goal.milestones.length})
          </h3>
          <Button type="button" variant="outline" size="sm" className="h-7 text-xs" onClick={onAddMilestone}>
            <Plus aria-hidden className="size-3.5" />
            Novo marco
          </Button>
        </div>
        {goal.milestones.length === 0 ? (
          <p className="text-sm text-muted-foreground">Nenhum marco cadastrado para esta meta.</p>
        ) : (
          <ul className="space-y-1.5">
            {goal.milestones.map(ms => (
              <li key={ms.id}>
                <Button
                  type="button"
                  variant="ghost"
                  className="h-auto w-full justify-between gap-2 rounded-md border px-3 py-2.5 text-left font-normal hover:bg-accent/50"
                  onClick={() => onSelectMilestone(ms.id)}
                >
                  <div className="flex min-w-0 items-center gap-2">
                    <ObjectiveStatusIcon status={ms.status} />
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-foreground">{ms.title}</p>
                      <p className="text-xs text-muted-foreground">
                        {goalStatusLabel(ms.status)} · {formatGoalProgress(ms.completedTasks, ms.nonCancelledTasks, 'tarefas')}
                      </p>
                    </div>
                  </div>
                  <ChevronRight aria-hidden className="size-4 shrink-0 text-muted-foreground" />
                </Button>
              </li>
            ))}
          </ul>
        )}
      </section>

      <Separator />

      <section aria-labelledby={`goal-sheet-habits-${goal.id}`} className="space-y-2.5">
        <h3 id={`goal-sheet-habits-${goal.id}`} className="text-sm font-medium text-foreground">
          Hábitos ligados ({goal.habits.length})
        </h3>
        <GoalHabitsList
          habits={goal.habits}
          emptyText="Nenhum hábito ligado diretamente a esta meta."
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

      {milestone.outOfGoalRange && (
        <div className="flex items-start gap-2 rounded-md border border-now/50 bg-now/10 p-2.5 text-xs text-foreground">
          <AlertTriangle aria-hidden className="mt-0.5 size-3.5 shrink-0 text-now" />
          <span>As datas deste marco saem do período definido para a meta.</span>
        </div>
      )}

      {milestone.description && (
        <p className="whitespace-pre-wrap break-words text-sm text-muted-foreground">{milestone.description}</p>
      )}

      {milestone.completionCriteria && (
        <div className="rounded-md border bg-muted/20 p-3 text-xs">
          <p className="mb-1 font-medium text-foreground">Critério de conclusão</p>
          <p className="whitespace-pre-wrap break-words text-muted-foreground">{milestone.completionCriteria}</p>
        </div>
      )}

      <SegmentedProgressBar
        completed={milestone.completedTasks}
        total={milestone.nonCancelledTasks}
        label="Progresso das tarefas"
        unit="tarefas"
      />

      <Separator />

      <section aria-labelledby={`ms-sheet-tasks-${milestone.id}`} className="space-y-2.5">
        <h3 id={`ms-sheet-tasks-${milestone.id}`} className="text-sm font-medium text-foreground">
          Tarefas do marco ({milestone.tasks.length})
        </h3>
        <MilestoneTasksList
          tasks={milestone.tasks}
          busyTaskId={busyTaskId}
          onToggle={onToggleTask}
        />
      </section>

      <Separator />

      <section aria-labelledby={`ms-sheet-habits-${milestone.id}`} className="space-y-2.5">
        <h3 id={`ms-sheet-habits-${milestone.id}`} className="text-sm font-medium text-foreground">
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
  busy,
  onBack,
  onClose,
}: {
  goal: GoalTreeNode;
  activeMilestone: MilestoneTreeNode | null;
  busy: boolean;
  onBack: () => void;
  onClose: () => void;
}) {
  const GoalIcon = resolveGoalIcon(goal.icon);
  return (
    <header className="shrink-0 border-b px-4 py-3">
      {activeMilestone && (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="-ml-2 mb-1 h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          onClick={onBack}
        >
          <ArrowLeft aria-hidden className="size-3.5" />
          <span className="truncate">{goal.title}</span>
        </Button>
      )}
      <div className="flex items-start justify-between gap-2">
        <div className="flex min-w-0 flex-1 items-start gap-2.5">
          <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-foreground">
            <GoalIcon aria-hidden className="size-4" />
          </span>
          <div className="min-w-0 flex-1">
            {goal.category && !activeMilestone && (
              <p className="truncate text-xs font-medium text-muted-foreground">{goal.category}</p>
            )}
            <SheetTitle className="break-words text-base">
              {activeMilestone ? activeMilestone.title : goal.title}
            </SheetTitle>
            <SheetDescription className="sr-only">
              {activeMilestone ? `Detalhes do marco ${activeMilestone.title}` : `Detalhes da meta ${goal.title}`}
            </SheetDescription>
          </div>
        </div>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          className="size-7 shrink-0"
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
        className="flex w-full flex-col gap-0 overflow-hidden bg-card p-0 sm:max-w-md"
      >
        <GoalSheetHeader
          goal={goal}
          activeMilestone={activeMilestone}
          busy={busy}
          onBack={() => setSelectedMilestoneId(null)}
          onClose={() => onOpenChange(false)}
        />

        <div className="min-h-0 flex-1 overflow-y-auto px-4 py-4">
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

        <footer className="flex shrink-0 items-center justify-end border-t px-4 py-2.5">
          <Button type="button" variant="ghost" size="sm" onClick={handleOpenChecklist}>
            <ListChecks aria-hidden className="size-4" />
            Abrir no Checklist
          </Button>
        </footer>
      </SheetContent>
    </Sheet>
  );
}
