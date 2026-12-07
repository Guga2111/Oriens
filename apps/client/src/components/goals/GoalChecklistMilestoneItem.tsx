import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
} from 'lucide-react';
import { ObjectiveStatusPicker } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Field, FieldError } from '@/components/ui/field';
import { Input } from '@/components/ui/input';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import {
  formatChecklistProgress,
  milestoneRailState,
  milestoneRailStateLabel,
  shouldShowConcludeMilestoneBanner,
  type MilestoneRailState,
} from '@/lib/goal-checklist';
import { formatGoalDeadline, formatGoalPeriod, OVERDUE_BADGE_CLASS } from '@/lib/goal-icons';
import type { ObjectiveStatus } from '@/lib/objectives';
import { cn } from '@/lib/utils';
import type { MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';
import { GoalChecklistHabitsStrip } from './GoalChecklistHabitsStrip';

function StepperRailNode({ state, isLast }: { state: MilestoneRailState; isLast: boolean }) {
  return (
    <div className="relative flex w-6 shrink-0 flex-col items-center pt-1.5">
      <span
        data-rail-state={state}
        className={cn(
          'relative z-10 flex size-5 items-center justify-center rounded-full border transition-colors',
          state === 'concluded' && 'border-positive bg-positive text-primary-foreground',
          state === 'overdue' && 'border-negative bg-negative/15',
          state === 'in_progress' && 'border-primary bg-primary/15',
          state === 'neutral' && 'border-border bg-card',
        )}
      >
        <span className="sr-only">{milestoneRailStateLabel(state)}</span>
        {state === 'concluded' ? (
          <Check aria-hidden className="size-3 stroke-[2.5]" />
        ) : (
          <span
            aria-hidden
            className={cn(
              'size-2 rounded-full',
              state === 'overdue' && 'bg-negative',
              state === 'in_progress' && 'bg-primary',
              state === 'neutral' && 'bg-muted-foreground/50',
            )}
          />
        )}
      </span>
      {!isLast && <span aria-hidden className="mt-1 w-px flex-1 bg-border" />}
    </div>
  );
}

function InlineMilestoneTaskForm({
  milestoneTitle,
  pending,
  onAdd,
  onCancel,
}: {
  milestoneTitle: string;
  pending: boolean;
  onAdd: (title: string, key: string) => Promise<{ ok: boolean; error?: unknown }>;
  onCancel: () => void;
}) {
  const [title, setTitle] = useState('');
  const [error, setError] = useState('');
  const attempt = useCreationAttempt();

  async function handleSubmit(event: FormEvent) {
    event.preventDefault();
    const trimmed = title.trim();
    if (!trimmed) {
      setError('Informe o título da tarefa.');
      return;
    }
    if (trimmed.length > 200) {
      setError('Use no máximo 200 caracteres.');
      return;
    }
    setError('');
    const prepared = attempt.prepare({ title: trimmed });
    const result = await onAdd(prepared.body.title, prepared.key);
    if (result.ok) {
      attempt.reset();
      setTitle('');
      onCancel();
    } else {
      attempt.failed(result.error);
    }
  }

  return (
    <form noValidate className="space-y-1.5 pt-1" onSubmit={event => void handleSubmit(event)}>
      <div className="flex flex-wrap items-center gap-2">
        <Field data-invalid={!!error || undefined} className="min-w-0 flex-1">
          <Input
            autoFocus
            maxLength={200}
            value={title}
            disabled={pending || attempt.uncertain}
            aria-label={`Nova tarefa para ${milestoneTitle}`}
            aria-invalid={!!error || undefined}
            placeholder="Título da nova tarefa…"
            className="h-8 bg-card text-sm"
            onChange={event => {
              setTitle(event.target.value);
              if (error) setError('');
            }}
            onKeyDown={event => {
              if (event.key === 'Escape' && !pending) {
                event.stopPropagation();
                onCancel();
              }
            }}
          />
        </Field>
        <Button type="submit" size="sm" className="h-8" disabled={pending}>
          {pending ? 'Adicionando…' : attempt.uncertain ? 'Reenviar' : 'Adicionar'}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="h-8" disabled={pending} onClick={onCancel}>
          Cancelar
        </Button>
      </div>
      {error && <FieldError>{error}</FieldError>}
    </form>
  );
}

function MilestoneTasksSection({
  milestone,
  busyTaskId,
  creatingTask,
  onToggleTask,
  onCreateTask,
}: {
  milestone: MilestoneTreeNode;
  busyTaskId: number | null;
  creatingTask: boolean;
  onToggleTask: (task: MilestoneTaskView) => void;
  onCreateTask: (
    milestoneId: number,
    title: string,
    key: string,
  ) => Promise<{ ok: boolean; error?: unknown }>;
}) {
  const [adding, setAdding] = useState(false);

  return (
    <div className="space-y-2">
      {milestone.tasks.length === 0 ? (
        <p className="text-xs text-muted-foreground">Nenhuma tarefa vinculada a este marco.</p>
      ) : (
        <ul className="space-y-1" aria-label={`Tarefas de ${milestone.title}`}>
          {milestone.tasks.map(task => {
            const done = task.status === 'CONCLUDED';
            const cancelled = task.status === 'CANCELLED';
            const busy = busyTaskId === task.id;
            return (
              <li
                key={task.id}
                className="flex items-center gap-2.5 rounded-md px-2 py-1.5 transition-colors hover:bg-card/80"
              >
                <Checkbox
                  className="task-completion"
                  checked={done}
                  disabled={busy || cancelled}
                  aria-label={done ? `Reabrir tarefa ${task.title}` : `Concluir tarefa ${task.title}`}
                  onCheckedChange={() => onToggleTask(task)}
                />
                <span
                  className={cn(
                    'min-w-0 flex-1 break-words text-sm text-foreground',
                    (done || cancelled) && 'text-muted-foreground line-through',
                  )}
                >
                  {task.title}
                </span>
                {cancelled && (
                  <Badge variant="outline" className="h-5 shrink-0 text-xs font-normal text-muted-foreground">
                    Cancelada
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>
      )}

      {adding ? (
        <InlineMilestoneTaskForm
          milestoneTitle={milestone.title}
          pending={creatingTask}
          onAdd={(title, key) => onCreateTask(milestone.id, title, key)}
          onCancel={() => setAdding(false)}
        />
      ) : (
        <Button
          type="button"
          variant="ghost"
          size="sm"
          className="h-7 px-2 text-xs text-muted-foreground hover:text-foreground"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden className="size-3.5" />
          Adicionar tarefa
        </Button>
      )}
    </div>
  );
}

export interface GoalChecklistMilestoneItemProps {
  milestone: MilestoneTreeNode;
  today: string;
  isLast: boolean;
  defaultOpen: boolean;
  busy: boolean;
  busyTaskId: number | null;
  creatingTask: boolean;
  onStatusChange: (milestone: MilestoneTreeNode, status: ObjectiveStatus) => void;
  onToggleTask: (task: MilestoneTaskView) => void;
  onCreateTask: (
    milestoneId: number,
    title: string,
    key: string,
  ) => Promise<{ ok: boolean; error?: unknown }>;
  onOpenDetail: (milestone: MilestoneTreeNode) => void;
  onEdit: (milestone: MilestoneTreeNode) => void;
  onDelete: (milestone: MilestoneTreeNode) => void;
}

export function GoalChecklistMilestoneItem({
  milestone,
  today,
  isLast,
  defaultOpen,
  busy,
  busyTaskId,
  creatingTask,
  onStatusChange,
  onToggleTask,
  onCreateTask,
  onOpenDetail,
  onEdit,
  onDelete,
}: GoalChecklistMilestoneItemProps) {
  const [open, setOpen] = useState(defaultOpen);
  const railState = milestoneRailState(milestone, today);
  const deadline = formatGoalDeadline(milestone.dueDate, milestone.status, today);
  const showConcludeBanner = shouldShowConcludeMilestoneBanner(milestone);
  const progressText = formatChecklistProgress(
    milestone.completedTasks,
    milestone.nonCancelledTasks,
    'tarefas',
  );

  return (
    <li className="flex gap-3">
      <StepperRailNode state={railState} isLast={isLast} />

      <div className={cn('min-w-0 flex-1', !isLast && 'pb-4')}>
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="flex flex-wrap items-center justify-between gap-2 py-0.5">
            <div className="flex min-w-0 basis-full flex-1 flex-wrap items-center gap-1.5 sm:basis-60">
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="-ml-1.5 h-auto min-w-0 justify-start gap-1.5 px-1.5 py-1 text-left font-medium hover:bg-accent/50"
                  aria-label={`${open ? 'Recolher' : 'Expandir'} marco ${milestone.title}`}
                >
                  {open ? (
                    <ChevronDown aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                  ) : (
                    <ChevronRight aria-hidden className="size-3.5 shrink-0 text-muted-foreground" />
                  )}
                  <span className="truncate text-sm font-medium text-foreground">{milestone.title}</span>
                </Button>
              </CollapsibleTrigger>

              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{progressText}</span>

              {deadline && (
                <Badge
                  variant={deadline.overdue ? 'property' : 'secondary'}
                  className={
                    deadline.overdue
                      ? cn(OVERDUE_BADGE_CLASS, 'shrink-0')
                      : 'h-5 shrink-0 rounded-md px-1.5 text-xs font-normal'
                  }
                >
                  {deadline.label}
                </Badge>
              )}

              {milestone.outOfGoalRange && (
                <Badge
                  variant="outline"
                  className="h-5 shrink-0 gap-1 rounded-md border-primary/40 bg-primary/10 px-1.5 text-xs font-normal text-foreground"
                >
                  <AlertTriangle aria-hidden className="size-3 shrink-0 text-primary" />
                  Fora do período da meta
                </Badge>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              {(milestone.startDate || milestone.dueDate) && (
                <span className="hidden items-center gap-1 text-xs text-muted-foreground md:inline-flex">
                  <CalendarDays aria-hidden className="size-3 shrink-0" />
                  {formatGoalPeriod(milestone.startDate, milestone.dueDate, true)}
                </span>
              )}

              <ObjectiveStatusPicker
                label={`Status do marco ${milestone.title}`}
                value={milestone.status}
                disabled={busy}
                onChange={next => onStatusChange(milestone, next)}
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-7"
                    disabled={busy}
                    aria-label={`Ações do marco ${milestone.title}`}
                  >
                    <MoreHorizontal aria-hidden className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onOpenDetail(milestone)}>
                    <Eye aria-hidden className="mr-2 size-3.5" />
                    Ver detalhes
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onEdit(milestone)}>
                    <Pencil aria-hidden className="mr-2 size-3.5" />
                    Editar marco
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => onDelete(milestone)}
                  >
                    <Trash2 aria-hidden className="mr-2 size-3.5" />
                    Excluir marco
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <CollapsibleContent className="mt-2">
            <div className="space-y-3 rounded-lg border bg-muted/20 p-3">
              {milestone.description && (
                <p className="text-xs text-muted-foreground">{milestone.description}</p>
              )}

              {showConcludeBanner && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-positive/40 bg-positive/10 px-3 py-2 text-xs text-foreground"
                >
                  <span className="inline-flex items-center gap-2">
                    <CheckCircle2 aria-hidden className="size-4 shrink-0 text-positive" />
                    Todas as tarefas deste marco foram concluídas. Deseja marcá-lo como concluído?
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 text-xs"
                    disabled={busy}
                    onClick={() => onStatusChange(milestone, 'CONCLUDED')}
                  >
                    Concluir marco
                  </Button>
                </div>
              )}

              <MilestoneTasksSection
                milestone={milestone}
                busyTaskId={busyTaskId}
                creatingTask={creatingTask}
                onToggleTask={onToggleTask}
                onCreateTask={onCreateTask}
              />

              {milestone.habits.length > 0 && (
                <GoalChecklistHabitsStrip
                  title="Hábitos de apoio do marco"
                  habits={milestone.habits}
                  className="border-t pt-3"
                />
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </li>
  );
}
