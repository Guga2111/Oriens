import { useState, type FormEvent } from 'react';
import {
  AlertTriangle,
  ChevronDown,
  ChevronRight,
  CircleCheck,
  CircleDot,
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
import {
  COMPACT_CHIP_CLASS,
  formatGoalDeadline,
  formatGoalPeriod,
  OVERDUE_BADGE_CLASS,
} from '@/lib/goal-icons';
import type { ObjectiveStatus } from '@/lib/objectives';
import { cn } from '@/lib/utils';
import type { MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';
import { GoalChecklistHabitsStrip } from './GoalChecklistHabitsStrip';

function StepperRailNode({ state, isLast }: { state: MilestoneRailState; isLast: boolean }) {
  return (
    <div className="relative flex w-5 shrink-0 flex-col items-center pt-2.5">
      <span
        data-rail-state={state}
        className={cn(
          'relative z-10 flex size-5 shrink-0 items-center justify-center rounded-full transition-colors',
          state === 'concluded' && 'bg-state-completed text-background',
          state === 'overdue' && 'border-2 border-negative bg-card',
          state === 'in_progress' && 'border-2 border-primary bg-primary/10',
          state === 'neutral' && 'border-2 border-border bg-card',
        )}
      >
        <span className="sr-only">{milestoneRailStateLabel(state)}</span>
        {state === 'concluded' && <CircleCheck aria-hidden className="size-3.5" />}
        {state === 'overdue' && <span aria-hidden className="size-1.5 rounded-full bg-negative" />}
        {state === 'in_progress' && <span aria-hidden className="size-1.5 rounded-full bg-primary" />}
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
      <div className="flex flex-wrap items-center gap-1.5">
        <Field data-invalid={!!error || undefined} className="min-w-0 flex-1">
          <Input
            autoFocus
            maxLength={200}
            value={title}
            disabled={pending || attempt.uncertain}
            aria-label={`Nova tarefa para ${milestoneTitle}`}
            aria-invalid={!!error || undefined}
            placeholder="Nova tarefa neste marco…"
            className="h-7 max-w-xs bg-card text-xs"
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
        <Button type="submit" size="sm" className="h-7 px-2.5 text-xs" disabled={pending}>
          {pending ? 'Adicionando…' : attempt.uncertain ? 'Reenviar' : 'Adicionar'}
        </Button>
        <Button type="button" variant="ghost" size="sm" className="h-7 px-2 text-xs" disabled={pending} onClick={onCancel}>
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
    <div className="space-y-1.5">
      {milestone.tasks.length === 0 ? (
        <p className="py-1 text-xs text-muted-foreground">Nenhuma tarefa vinculada a este marco.</p>
      ) : (
        <ul className="space-y-0.5" aria-label={`Tarefas de ${milestone.title}`}>
          {milestone.tasks.map(task => {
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
                  onCheckedChange={() => onToggleTask(task)}
                />
                <Button
                  type="button"
                  variant="ghost"
                  disabled={busy || cancelled}
                  onClick={() => onToggleTask(task)}
                  className={cn(
                    'h-auto min-w-0 flex-1 justify-start whitespace-normal break-words px-0 py-0 text-left text-sm font-normal text-foreground hover:bg-transparent max-md:min-h-0 max-md:min-w-0',
                    (done || cancelled) && 'text-muted-foreground line-through',
                  )}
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
          className="h-7 gap-1 px-1.5 text-xs text-muted-foreground hover:text-foreground max-md:min-h-0 max-md:min-w-0"
          onClick={() => setAdding(true)}
        >
          <Plus aria-hidden className="!size-3.5" />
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
  const overdue = Boolean(deadline?.overdue);
  const showConcludeBanner = shouldShowConcludeMilestoneBanner(milestone);
  const progressText = formatChecklistProgress(
    milestone.completedTasks,
    milestone.nonCancelledTasks,
    'tarefas',
  );

  return (
    <li className="flex gap-3">
      <StepperRailNode state={railState} isLast={isLast} />

      <div className={cn('min-w-0 flex-1', !isLast && 'pb-3')}>
        <Collapsible open={open} onOpenChange={setOpen}>
          <div className="flex w-full flex-wrap items-center justify-between gap-x-2 gap-y-1 py-1.5">
            <div className="flex min-w-0 basis-full flex-1 items-center gap-1.5 sm:basis-60">
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="size-6 shrink-0 max-md:min-h-0 max-md:min-w-0"
                  aria-label={`${open ? 'Recolher' : 'Expandir'} marco ${milestone.title}`}
                >
                  {open ? (
                    <ChevronDown aria-hidden className="!size-3.5 text-muted-foreground" />
                  ) : (
                    <ChevronRight aria-hidden className="!size-3.5 text-muted-foreground" />
                  )}
                </Button>
              </CollapsibleTrigger>

              <Button
                type="button"
                variant="ghost"
                onClick={() => onOpenDetail(milestone)}
                aria-label={`Abrir detalhes do marco ${milestone.title}`}
                className="flex h-auto min-w-0 flex-1 flex-wrap items-baseline justify-start gap-x-2 whitespace-normal px-0.5 py-0.5 text-left font-normal hover:bg-transparent hover:underline max-md:min-h-0 max-md:min-w-0"
              >
                <span
                  className={cn(
                    'truncate text-sm font-medium text-foreground',
                    milestone.status === 'CONCLUDED' && 'text-muted-foreground',
                  )}
                >
                  {milestone.title}
                </span>
                <span className="shrink-0 text-xs tabular-nums text-muted-foreground">
                  {milestone.nonCancelledTasks > 0 ? progressText : 'sem tarefas'}
                </span>
              </Button>
            </div>

            <div className="flex min-w-0 max-w-full flex-wrap items-center gap-1.5 pl-7 sm:shrink-0 sm:pl-0">
              {milestone.outOfGoalRange && (
                <Badge
                  variant="property"
                  className={cn(COMPACT_CHIP_CLASS, 'border-now/50 text-foreground')}
                >
                  Fora do período
                </Badge>
              )}

              {(milestone.startDate || milestone.dueDate) && (
                <span className="text-xs tabular-nums text-muted-foreground">
                  {formatGoalPeriod(milestone.startDate, milestone.dueDate, true)}
                </span>
              )}

              <ObjectiveStatusPicker
                density="compact"
                label={`Status do marco ${milestone.title}`}
                value={milestone.status}
                disabled={busy}
                onChange={next => onStatusChange(milestone, next)}
              />

              {overdue && (
                <Badge variant="property" className={OVERDUE_BADGE_CLASS}>
                  <AlertTriangle aria-hidden />
                  Atrasada
                </Badge>
              )}

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-6 max-md:min-h-0 max-md:min-w-0"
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

          <CollapsibleContent className="mt-1">
            <div className="space-y-2 rounded-lg border bg-muted/20 px-3 py-2.5">
              {milestone.description && (
                <p className="text-xs text-muted-foreground">{milestone.description}</p>
              )}

              <MilestoneTasksSection
                milestone={milestone}
                busyTaskId={busyTaskId}
                creatingTask={creatingTask}
                onToggleTask={onToggleTask}
                onCreateTask={onCreateTask}
              />

              {showConcludeBanner && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-state-completed/40 bg-state-completed/10 px-3 py-2 text-xs text-foreground"
                >
                  <span className="inline-flex items-center gap-1.5 font-medium">
                    <CircleCheck aria-hidden className="size-3.5 shrink-0 text-state-completed" />
                    Todas as {milestone.nonCancelledTasks} tarefas deste marco foram concluídas.
                  </span>
                  <Button
                    type="button"
                    size="sm"
                    className="h-7 px-2.5 text-xs"
                    disabled={busy}
                    onClick={() => onStatusChange(milestone, 'CONCLUDED')}
                  >
                    Concluir marco
                  </Button>
                </div>
              )}

              {milestone.habits.length > 0 && (
                <GoalChecklistHabitsStrip
                  title="Hábitos de apoio"
                  habits={milestone.habits}
                  className="border-t border-dashed pt-2"
                />
              )}
            </div>
          </CollapsibleContent>
        </Collapsible>
      </div>
    </li>
  );
}
