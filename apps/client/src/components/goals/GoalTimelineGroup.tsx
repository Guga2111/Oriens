import type { FocusEvent } from 'react';
import { cva } from 'class-variance-authority';
import { ChevronDown, ChevronRight } from 'lucide-react';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  formatGoalPeriod,
  goalProgressPercent,
  goalStatusLabel,
} from '@/lib/goal-icons';
import {
  goalTimelineAccessibleLabel,
  type GoalTimelineGroupData,
  type GoalTimelineMilestoneRow,
  type GoalTimelineTone,
} from '@/lib/goal-timeline';
import {
  formatDuration,
  TITLE_INSIDE_DAYS,
  type ObjectiveScale,
  type ObjectiveSpan,
} from '@/lib/objective-timeline';
import type { ObjectiveStatus } from '@/lib/objectives';
import { gridColumn, type Placement } from '@/lib/timeline';
import { cn } from '@/lib/utils';
import type { GoalTreeNode } from '@/types/goals';

/** Sticky first column; opaque so column lines and the today band pass under it. */
export const goalTimelineSidebarCell =
  'sticky left-0 z-10 col-start-1 row-start-1 flex min-w-0 items-center border-r bg-card';

/** Keyboard focus scrolls a bar clear of the sticky label column (WCAG 2.4.11). */
const focusClearOfSidebar = 'scroll-ml-objective-timeline-sidebar';

const revealFocused = (event: FocusEvent<HTMLElement>) => {
  if (event.currentTarget.matches(':focus-visible')) {
    event.currentTarget.scrollIntoView?.({ block: 'nearest', inline: 'nearest' });
  }
};

const barVariants = cva(
  `relative row-start-1 min-w-0 justify-start self-center overflow-clip px-0 font-normal text-foreground max-md:min-h-0 max-md:min-w-0 ${focusClearOfSidebar}`,
  {
    variants: {
      kind: {
        goal: 'h-8 rounded-sm text-xs font-medium',
        milestone: 'h-7 rounded-sm text-xs font-normal',
      },
      tone: {
        idle: 'bg-muted-foreground/30 hover:bg-muted-foreground/40',
        started: 'bg-state-started/40 hover:bg-state-started/50',
        done: 'bg-state-completed/30 hover:bg-state-completed/40',
        cancelled: 'bg-state-cancelled/25 hover:bg-state-cancelled/35',
        overdue: 'border-2 border-negative bg-card hover:bg-muted',
      },
      clippedStart: { true: 'rounded-l-none' },
      clippedEnd: { true: 'rounded-r-none' },
    },
  },
);

interface GoalTimelineBarProps {
  kind: 'goal' | 'milestone';
  title: string;
  status: ObjectiveStatus;
  startDate: string | null;
  dueDate: string | null;
  span: ObjectiveSpan;
  placement: Placement;
  tone: GoalTimelineTone;
  progress: number | null;
  overdue: boolean;
  outOfGoalRange?: boolean;
  scale: ObjectiveScale;
  days: number;
  onClick: () => void;
}

function GoalTimelineBar({
  kind,
  title,
  status,
  startDate,
  dueDate,
  span,
  placement,
  tone,
  progress,
  overdue,
  outOfGoalRange = false,
  scale,
  days,
  onClick,
}: GoalTimelineBarProps) {
  const inside = placement.span >= TITLE_INSIDE_DAYS[scale];
  const afterBar = placement.column + placement.span;
  const label = goalTimelineAccessibleLabel({
    kind: kind === 'goal' ? 'meta' : 'marco',
    title,
    status,
    startDate,
    dueDate,
    span,
    overdue,
    outOfGoalRange,
  });
  const periodText = formatGoalPeriod(startDate, dueDate, false);
  const statusText = goalStatusLabel(status);

  return (
    <>
      <Tooltip>
        <TooltipTrigger asChild>
          <Button
            type="button"
            variant={null}
            size={null}
            aria-label={label}
            onClick={onClick}
            onFocus={revealFocused}
            style={{ gridColumn: gridColumn(placement) }}
            className={barVariants({
              kind,
              tone,
              clippedStart: placement.clippedStart,
              clippedEnd: placement.clippedEnd,
            })}
          >
            {progress !== null && progress > 0 && (
              <span
                aria-hidden
                data-progress-fill
                className="pointer-events-none absolute inset-y-0 left-0 bg-foreground/10"
                style={{ width: `${progress}%` }}
              />
            )}
            {inside && (
              <span className="sticky left-objective-timeline-sidebar relative flex min-w-0 items-center gap-1.5 px-2.5">
                {overdue && (
                  <span className="shrink-0 font-medium text-negative">Atrasada ·</span>
                )}
                <span className="truncate">{title}</span>
              </span>
            )}
          </Button>
        </TooltipTrigger>
        <TooltipContent className="flex flex-col gap-0.5">
          <span className="font-medium">{title}</span>
          <span className="text-muted-foreground">
            {periodText} · {formatDuration(span)}
          </span>
          <span className={cn(overdue && 'font-medium text-negative')}>
            {statusText}
            {overdue ? (kind === 'goal' ? ' · Atrasada' : ' · Atrasado') : ''}
          </span>
          {outOfGoalRange && (
            <span className="text-xs text-muted-foreground">Fora do período da meta</span>
          )}
        </TooltipContent>
      </Tooltip>
      {!inside && afterBar <= days && (
        <span
          aria-hidden
          style={{ gridColumn: `${afterBar + 1} / -1` }}
          className="row-start-1 self-center truncate pl-2 text-xs text-muted-foreground"
        >
          {overdue && <span className="font-medium text-negative">Atrasada · </span>}
          {title}
        </span>
      )}
    </>
  );
}

function MilestoneTimelineRow({
  goal,
  row,
  scale,
  grid,
  days,
  onOpenGoalDetail,
}: {
  goal: GoalTreeNode;
  row: GoalTimelineMilestoneRow;
  scale: ObjectiveScale;
  grid: string;
  days: number;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
}) {
  const { milestone, span, placement, overdue, tone } = row;
  const progress = goalProgressPercent(milestone.completedTasks, milestone.nonCancelledTasks);
  const label = goalTimelineAccessibleLabel({
    kind: 'marco',
    title: milestone.title,
    status: milestone.status,
    startDate: milestone.startDate,
    dueDate: milestone.dueDate,
    span,
    overdue,
    outOfGoalRange: milestone.outOfGoalRange,
  });

  return (
    <div className={cn('group/ms relative grid h-11 hover:bg-accent/50', grid)}>
      <div className={cn(goalTimelineSidebarCell, 'pl-8 pr-4 sm:pl-10')}>
        <Button
          type="button"
          variant={null}
          size={null}
          tabIndex={placement ? -1 : 0}
          aria-hidden={placement ? true : undefined}
          aria-label={placement ? undefined : label}
          onClick={() => onOpenGoalDetail(goal, milestone.id)}
          className="size-full min-w-0 justify-between gap-2 rounded-none px-0 text-left text-sm font-normal text-foreground group-hover/ms:bg-accent/50"
        >
          <span className="flex min-w-0 items-center gap-2">
            <ObjectiveStatusIcon status={milestone.status} />
            <span className="truncate">{milestone.title}</span>
          </span>
          <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:inline">
            {formatDuration(span)}
          </span>
        </Button>
      </div>
      {placement && (
        <GoalTimelineBar
          kind="milestone"
          title={milestone.title}
          status={milestone.status}
          startDate={milestone.startDate}
          dueDate={milestone.dueDate}
          span={span}
          placement={placement}
          tone={tone}
          progress={progress}
          overdue={overdue}
          outOfGoalRange={milestone.outOfGoalRange}
          scale={scale}
          days={days}
          onClick={() => onOpenGoalDetail(goal, milestone.id)}
        />
      )}
    </div>
  );
}

export function GoalTimelineGroup({
  group,
  scale,
  grid,
  days,
  open,
  onOpenChange,
  onOpenGoalDetail,
}: {
  group: GoalTimelineGroupData;
  scale: ObjectiveScale;
  grid: string;
  days: number;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onOpenGoalDetail: (goal: GoalTreeNode, milestoneId?: number | null) => void;
}) {
  const { goal, span, placement, overdue, tone, milestones } = group;
  const progress = goalProgressPercent(goal.completedMilestones, goal.nonCancelledMilestones);
  const hasMilestones = milestones.length > 0;
  const Chevron = open ? ChevronDown : ChevronRight;
  const goalLabel = goalTimelineAccessibleLabel({
    kind: 'meta',
    title: goal.title,
    status: goal.status,
    startDate: goal.startDate,
    dueDate: goal.dueDate,
    span,
    overdue,
  });

  return (
    <Collapsible open={open} onOpenChange={onOpenChange}>
      <div className={cn('group/row relative grid h-11 hover:bg-accent/50', grid)}>
        <div className={cn(goalTimelineSidebarCell, 'gap-1 pl-2 pr-4')}>
          {hasMilestones ? (
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-6 shrink-0 max-md:min-h-0 max-md:min-w-0"
                aria-label={open ? `Recolher marcos de ${goal.title}` : `Expandir marcos de ${goal.title}`}
              >
                <Chevron aria-hidden className="size-3.5" />
              </Button>
            </CollapsibleTrigger>
          ) : (
            <span aria-hidden className="size-6 shrink-0" />
          )}
          <Button
            type="button"
            variant={null}
            size={null}
            tabIndex={placement ? -1 : 0}
            aria-hidden={placement ? true : undefined}
            aria-label={placement ? undefined : goalLabel}
            onClick={() => onOpenGoalDetail(goal, null)}
            className="size-full min-w-0 justify-between gap-2 rounded-none px-0 text-left text-sm font-normal text-foreground group-hover/row:bg-accent/50"
          >
            <span className="flex min-w-0 items-center gap-2">
              <ObjectiveStatusIcon status={goal.status} />
              <span className="truncate font-medium">{goal.title}</span>
            </span>
            <span className="hidden shrink-0 text-xs tabular-nums text-muted-foreground sm:inline">
              {formatDuration(span)}
            </span>
          </Button>
        </div>
        {placement && span && (
          <GoalTimelineBar
            kind="goal"
            title={goal.title}
            status={goal.status}
            startDate={goal.startDate}
            dueDate={goal.dueDate}
            span={span}
            placement={placement}
            tone={tone}
            progress={progress}
            overdue={overdue}
            scale={scale}
            days={days}
            onClick={() => onOpenGoalDetail(goal, null)}
          />
        )}
      </div>

      {hasMilestones && (
        <CollapsibleContent>
          {milestones.map(row => (
            <MilestoneTimelineRow
              key={row.milestone.id}
              goal={goal}
              row={row}
              scale={scale}
              grid={grid}
              days={days}
              onOpenGoalDetail={onOpenGoalDetail}
            />
          ))}
        </CollapsibleContent>
      )}
    </Collapsible>
  );
}
