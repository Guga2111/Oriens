import { useState } from 'react';
import {
  AlertTriangle,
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
import { Card } from '@/components/ui/card';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { formatChecklistProgress, shouldShowConcludeMilestoneBanner } from '@/lib/goal-checklist';
import { GoalIcon } from '@/components/goals/GoalIcon';
import {
  formatGoalDeadline,
  formatGoalPeriod,
  goalProgressPercent,
  goalStatusDotClass,
  OVERDUE_BADGE_CLASS,
} from '@/lib/goal-icons';
import type { ObjectiveStatus } from '@/lib/objectives';
import { cn } from '@/lib/utils';
import type { GoalTreeNode, MilestoneTaskView, MilestoneTreeNode } from '@/types/goals';
import { MiniProgressPie } from './GoalSummaryCards';
import { GoalChecklistHabitsStrip } from './GoalChecklistHabitsStrip';
import { GoalChecklistMilestoneItem } from './GoalChecklistMilestoneItem';

export interface GoalChecklistCardProps {
  goal: GoalTreeNode;
  today: string;
  defaultOpen: boolean;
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
  defaultOpen,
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
  const [open, setOpen] = useState(defaultOpen);
  const [prevDefaultOpen, setPrevDefaultOpen] = useState(defaultOpen);
  if (defaultOpen !== prevDefaultOpen) {
    setPrevDefaultOpen(defaultOpen);
    if (defaultOpen) setOpen(true);
  }

  const deadline = formatGoalDeadline(goal.dueDate, goal.status, today);
  const overdue = Boolean(deadline?.overdue);
  const progress = goalProgressPercent(goal.completedMilestones, goal.nonCancelledMilestones);
  const goalPct = progress !== null ? progress : goal.status === 'CONCLUDED' ? 100 : null;
  const progressText = formatChecklistProgress(
    goal.completedMilestones,
    goal.nonCancelledMilestones,
    'marcos',
  );

  return (
    <Card className="overflow-hidden">
      <Collapsible open={open} onOpenChange={setOpen}>
        <div className="flex w-full flex-wrap items-center gap-x-2.5 gap-y-2 px-3 py-3 transition-colors hover:bg-accent/40">
          <div className="flex min-w-0 basis-full flex-1 items-center gap-2.5 sm:basis-60">
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 max-md:min-h-0 max-md:min-w-0"
                aria-label={`${open ? 'Recolher' : 'Expandir'} meta ${goal.title}`}
              >
                {open ? (
                  <ChevronDown aria-hidden className="size-4 text-muted-foreground" />
                ) : (
                  <ChevronRight aria-hidden className="size-4 text-muted-foreground" />
                )}
              </Button>
            </CollapsibleTrigger>

            <Button
              type="button"
              variant="ghost"
              onClick={() => onOpenGoalDetail(goal, null)}
              aria-label={`Abrir detalhes da meta ${goal.title}`}
              className="flex h-auto min-w-0 flex-1 items-center justify-start gap-3 whitespace-normal px-0 py-0 text-left font-normal hover:bg-transparent max-md:min-h-0 max-md:min-w-0"
            >
              <span className="relative flex size-10 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
                <GoalIcon icon={goal.icon} aria-hidden className="!size-5" />
                <span
                  aria-hidden
                  className={cn(
                    'absolute -bottom-0.5 -right-0.5 size-2 rounded-full ring-2 ring-card',
                    goalStatusDotClass(goal.status, overdue),
                  )}
                />
              </span>

              <div className="min-w-0 flex-1">
                <h2 className="truncate text-sm font-semibold text-foreground hover:underline">
                  {goal.title}
                </h2>
                {goal.description && (
                  <p className="truncate text-xs text-muted-foreground">{goal.description}</p>
                )}
              </div>
            </Button>
          </div>

          <div className="flex min-w-0 max-w-full flex-wrap items-center gap-2 pl-9 sm:shrink-0 sm:pl-0">
            {goal.nonCancelledMilestones > 0 ? (
              <span
                className="inline-flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground"
                aria-label={`Progresso da meta: ${progressText}`}
              >
                <MiniProgressPie percent={goalPct} />
                {progressText}
              </span>
            ) : (
              <span
                className="text-xs tabular-nums text-muted-foreground"
                aria-label="Progresso da meta: sem marcos"
              >
                —
              </span>
            )}

            <span className="text-xs tabular-nums text-muted-foreground">
              {formatGoalPeriod(goal.startDate, goal.dueDate, true)}
            </span>

            <ObjectiveStatusPicker
              density="compact"
              label={`Status da meta ${goal.title}`}
              value={goal.status}
              disabled={busy}
              onChange={next => onGoalStatusChange(goal, next)}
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
                  className="size-7 max-md:min-h-0 max-md:min-w-0"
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

        <CollapsibleContent>
          <div className="border-t px-4 py-3 sm:pl-12">
            <div className="mb-2 flex items-center justify-between gap-2">
              <p className="text-2xs font-medium uppercase tracking-wider text-muted-foreground">
                Marcos ({goal.milestones.length})
              </p>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-6 gap-1 px-2 text-xs text-muted-foreground hover:text-foreground max-md:min-h-0 max-md:min-w-0"
                onClick={() => onAddMilestone(goal)}
              >
                <Plus aria-hidden className="!size-3" />
                Novo marco
              </Button>
            </div>

            {goal.milestones.length === 0 ? (
              <p className="py-2 text-xs text-muted-foreground">
                Sem marcos ainda. Quebre a meta em marcos para acompanhar o progresso passo a passo.
              </p>
            ) : (
              <ol className="space-y-0" aria-label={`Marcos de ${goal.title}`}>
                {goal.milestones.map((milestone, index) => (
                  <GoalChecklistMilestoneItem
                    key={milestone.id}
                    milestone={milestone}
                    today={today}
                    isLast={index === goal.milestones.length - 1}
                    defaultOpen={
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
          </div>

          {goal.habits.length > 0 && (
            <div className="border-t bg-muted/25 px-4 py-2.5 sm:pl-12">
              <GoalChecklistHabitsStrip
                title="Hábitos ligados à meta"
                habits={goal.habits}
              />
            </div>
          )}
        </CollapsibleContent>
      </Collapsible>
    </Card>
  );
}
