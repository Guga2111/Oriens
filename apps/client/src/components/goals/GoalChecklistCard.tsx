import { useState } from 'react';
import {
  CalendarDays,
  ChevronDown,
  ChevronRight,
  Eye,
  MoreHorizontal,
  Pencil,
  Plus,
  Repeat,
  Trash2,
} from 'lucide-react';
import { ObjectiveStatusPicker } from '@/components/projects/ObjectiveProperties';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatChecklistProgress, shouldShowConcludeMilestoneBanner } from '@/lib/goal-checklist';
import {
  formatGoalDeadline,
  formatGoalPeriod,
  goalStatusDotClass,
  OVERDUE_BADGE_CLASS,
  resolveGoalIcon,
} from '@/lib/goal-icons';
import type { ObjectiveStatus } from '@/lib/objectives';
import { formatRate } from '@/lib/statistics';
import { cn } from '@/lib/utils';
import type { GoalTreeNode, MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';
import { GoalChecklistHabitsStrip } from './GoalChecklistHabitsStrip';
import { GoalChecklistMilestoneItem } from './GoalChecklistMilestoneItem';

export interface GoalChecklistCardProps {
  goal: GoalTreeNode;
  today: string;
  busy: boolean;
  busyTaskId: number | null;
  creatingTaskMilestoneId: number | null;
  onGoalStatusChange: (goal: GoalTreeNode, status: ObjectiveStatus) => void;
  onMilestoneStatusChange: (goal: GoalTreeNode, milestone: MilestoneTreeNode, status: ObjectiveStatus) => void;
  onToggleTask: (task: MilestoneTaskView) => void;
  onCreateTask: (
    milestoneId: number,
    title: string,
    key: string,
  ) => Promise<{ ok: boolean; error?: unknown }>;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
  onAddMilestone: (goal: GoalTreeNode) => void;
  onEditGoal: (goal: GoalTreeNode) => void;
  onDeleteGoal: (goal: GoalTreeNode) => void;
  onEditMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
  onDeleteMilestone: (goal: GoalTreeNode, milestone: MilestoneTreeNode) => void;
}

export function GoalChecklistCard({
  goal,
  today,
  busy,
  busyTaskId,
  creatingTaskMilestoneId,
  onGoalStatusChange,
  onMilestoneStatusChange,
  onToggleTask,
  onCreateTask,
  onOpenGoalDetail,
  onAddMilestone,
  onEditGoal,
  onDeleteGoal,
  onEditMilestone,
  onDeleteMilestone,
}: GoalChecklistCardProps) {
  const [open, setOpen] = useState(true);
  const GoalIcon = resolveGoalIcon(goal.icon);
  const deadline = formatGoalDeadline(goal.dueDate, goal.status, today);
  const overdue = Boolean(deadline?.overdue);
  const progressText = formatChecklistProgress(
    goal.completedMilestones,
    goal.nonCancelledMilestones,
    'marcos',
  );

  return (
    <Card className="overflow-hidden">
      <Collapsible open={open} onOpenChange={setOpen}>
        <CardHeader className="space-y-3 pb-4">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="flex min-w-0 basis-full flex-1 items-start gap-3 sm:basis-60">
              <CollapsibleTrigger asChild>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-0.5 size-8 shrink-0"
                  aria-label={`${open ? 'Recolher' : 'Expandir'} meta ${goal.title}`}
                >
                  {open ? (
                    <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
                  ) : (
                    <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
                  )}
                </Button>
              </CollapsibleTrigger>

              <span className="relative flex size-9 shrink-0 items-center justify-center rounded-md border bg-muted/40 text-foreground">
                <GoalIcon aria-hidden className="size-4" />
                <span
                  aria-hidden
                  className={cn(
                    'absolute -right-1 -top-1 size-2.5 rounded-full ring-2 ring-card',
                    goalStatusDotClass(goal.status, overdue),
                  )}
                />
              </span>

              <div className="min-w-0 flex-1">
                {goal.category && (
                  <p className="truncate text-xs font-medium text-muted-foreground">{goal.category}</p>
                )}
                <h2 className="break-words text-base font-semibold text-foreground">{goal.title}</h2>
                {goal.description && (
                  <p className="mt-0.5 line-clamp-2 text-sm text-muted-foreground">{goal.description}</p>
                )}
              </div>
            </div>

            <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-11 sm:pl-0">
              <ObjectiveStatusPicker
                label={`Status da meta ${goal.title}`}
                value={goal.status}
                disabled={busy}
                onChange={next => onGoalStatusChange(goal, next)}
              />

              <DropdownMenu>
                <DropdownMenuTrigger asChild>
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    className="size-8"
                    disabled={busy}
                    aria-label={`Ações da meta ${goal.title}`}
                  >
                    <MoreHorizontal aria-hidden className="size-4" />
                  </Button>
                </DropdownMenuTrigger>
                <DropdownMenuContent align="end">
                  <DropdownMenuItem onSelect={() => onOpenGoalDetail(goal, null)}>
                    <Eye aria-hidden className="mr-2 size-3.5" />
                    Abrir detalhes
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onAddMilestone(goal)}>
                    <Plus aria-hidden className="mr-2 size-3.5" />
                    Adicionar marco
                  </DropdownMenuItem>
                  <DropdownMenuItem onSelect={() => onEditGoal(goal)}>
                    <Pencil aria-hidden className="mr-2 size-3.5" />
                    Editar meta
                  </DropdownMenuItem>
                  <DropdownMenuSeparator />
                  <DropdownMenuItem
                    className="text-destructive focus:text-destructive"
                    onSelect={() => onDeleteGoal(goal)}
                  >
                    <Trash2 aria-hidden className="mr-2 size-3.5" />
                    Excluir meta
                  </DropdownMenuItem>
                </DropdownMenuContent>
              </DropdownMenu>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 pl-11 text-xs text-muted-foreground">
            <span
              className="font-medium tabular-nums text-foreground"
              aria-label={`Progresso da meta: ${progressText === '—' ? 'sem marcos' : progressText}`}
            >
              {progressText}
            </span>

            <span className="inline-flex items-center gap-1">
              <CalendarDays aria-hidden className="size-3.5 shrink-0" />
              {formatGoalPeriod(goal.startDate, goal.dueDate, true)}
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

            {goal.consistencyRate !== null && (
              <span className="inline-flex items-center gap-1 tabular-nums">
                <Repeat aria-hidden className="size-3.5 shrink-0" />
                Consistência {formatRate(Math.round(goal.consistencyRate * 100))}
              </span>
            )}
          </div>
        </CardHeader>

        <CollapsibleContent>
          <CardContent className="space-y-4 border-t pt-4">
            {goal.milestones.length === 0 ? (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-dashed bg-muted/20 px-4 py-3 text-sm text-muted-foreground">
                <span>Nenhum marco cadastrado nesta meta ainda.</span>
                <Button type="button" variant="outline" size="sm" onClick={() => onAddMilestone(goal)}>
                  <Plus aria-hidden className="size-3.5" />
                  Adicionar marco
                </Button>
              </div>
            ) : (
              <ol className="space-y-0" aria-label={`Marcos de ${goal.title}`}>
                {goal.milestones.map((milestone, index) => (
                  <GoalChecklistMilestoneItem
                    key={milestone.id}
                    milestone={milestone}
                    today={today}
                    isLast={index === goal.milestones.length - 1}
                    defaultOpen={
                      index === 0 ||
                      milestone.status === 'ON_DOING' ||
                      shouldShowConcludeMilestoneBanner(milestone)
                    }
                    busy={busy}
                    busyTaskId={busyTaskId}
                    creatingTask={creatingTaskMilestoneId === milestone.id}
                    onStatusChange={(target, status) => onMilestoneStatusChange(goal, target, status)}
                    onToggleTask={onToggleTask}
                    onCreateTask={onCreateTask}
                    onOpenDetail={target => onOpenGoalDetail(goal, target.id)}
                    onEdit={target => onEditMilestone(goal, target)}
                    onDelete={target => onDeleteMilestone(goal, target)}
                  />
                ))}
              </ol>
            )}

            {goal.habits.length > 0 && (
              <GoalChecklistHabitsStrip
                title="Hábitos ligados à meta"
                habits={goal.habits}
                className="border-t pt-4"
              />
            )}
          </CardContent>
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
