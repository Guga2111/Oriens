import type { FocusEvent } from 'react';
import { cva } from 'class-variance-authority';
import { AlertTriangle, Check, ChevronDown, ChevronRight } from 'lucide-react';
import { ObjectiveStatusIcon } from '@/components/projects/ObjectiveProperties';
import { Button } from '@/components/ui/button';
import { Collapsible, CollapsibleContent, CollapsibleTrigger } from '@/components/ui/collapsible';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import {
  formatGoalPeriod,
  goalStatusDotClass,
  goalStatusLabel,
  resolveGoalIcon,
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
  `row-start-1 min-w-0 justify-start self-center overflow-clip px-0 max-md:min-h-0 max-md:min-w-0 ${focusClearOfSidebar}`,
  {
    variants: {
      kind: {
        goal: 'h-7 rounded-md text-xs font-medium',
        milestone: 'h-6 rounded-sm text-xs font-normal',
      },
      tone: {
        idle: 'bg-muted-foreground/25 text-foreground hover:bg-muted-foreground/35',
        started: 'bg-state-started/35 text-foreground hover:bg-state-started/45',
        done: 'bg-state-completed/25 text-foreground hover:bg-state-completed/35',
        cancelled: 'bg-state-cancelled/20 text-muted-foreground hover:bg-state-cancelled/30',
        overdue: 'border border-negative bg-negative/15 text-negative hover:bg-negative/25',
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
  const Icon = overdue ? AlertTriangle : tone === 'done' ? Check : null;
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
            {inside && (
              <span className="sticky left-objective-timeline-sidebar flex min-w-0 items-center gap-1.5 px-2">
                {Icon && <Icon aria-hidden className="size-3.5 shrink-0" />}
                <span className={cn('truncate', tone === 'done' && 'line-through')}>{title}</span>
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
          className={cn(
            'row-start-1 flex min-w-0 items-center gap-1 self-center truncate pl-2 text-xs',
            overdue ? 'font-medium text-negative' : 'text-muted-foreground',
            tone === 'done' && 'line-through',
          )}
        >
          {Icon && <Icon aria-hidden className="size-3 shrink-0" />}
          <span className="truncate">{title}</span>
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
    <div className={cn('group/ms relative grid h-11 border-b border-muted/70 bg-muted/10 sm:h-10', grid)}>
      <div className={cn(goalTimelineSidebarCell, 'pl-7 pr-2 sm:pl-9 sm:pr-3')}>
        <Button
          type="button"
          variant={null}
          size={null}
          tabIndex={placement ? -1 : 0}
          aria-hidden={placement ? true : undefined}
          aria-label={placement ? undefined : label}
          onClick={() => onOpenGoalDetail(goal, milestone.id)}
          className="size-full min-w-0 justify-between gap-2 rounded-none px-1.5 text-left text-xs font-normal text-foreground group-hover/ms:bg-accent/50"
        >
          <span className="flex min-w-0 items-center gap-1.5">
            <ObjectiveStatusIcon status={milestone.status} />
            <span className={cn('truncate', overdue && 'text-negative')}>{milestone.title}</span>
          </span>
          <span className="hidden shrink-0 text-2xs tabular-nums text-muted-foreground sm:inline">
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
  const GoalIcon = resolveGoalIcon(goal.icon);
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
      <div className={cn('group/row relative grid h-11 border-b border-muted hover:bg-accent/40', grid)}>
        <div className={cn(goalTimelineSidebarCell, 'gap-1 px-1.5 sm:px-2.5')}>
          {hasMilestones ? (
            <CollapsibleTrigger asChild>
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0"
                aria-label={open ? `Recolher marcos de ${goal.title}` : `Expandir marcos de ${goal.title}`}
              >
                <Chevron aria-hidden className="size-3.5" />
              </Button>
            </CollapsibleTrigger>
          ) : (
            <span aria-hidden className="size-7 shrink-0" />
          )}
          <Button
            type="button"
            variant={null}
            size={null}
            tabIndex={placement ? -1 : 0}
            aria-hidden={placement ? true : undefined}
            aria-label={placement ? undefined : goalLabel}
            onClick={() => onOpenGoalDetail(goal, null)}
            className="size-full min-w-0 justify-between gap-2 rounded-none px-1 text-left font-normal group-hover/row:bg-accent/40"
          >
            <span className="flex min-w-0 items-center gap-2">
              <span className="relative flex size-6 shrink-0 items-center justify-center rounded border bg-muted/40 text-foreground">
                <GoalIcon aria-hidden className="size-3.5" />
                <span
                  aria-hidden
                  className={cn(
                    'absolute -right-0.5 -top-0.5 size-2 rounded-full ring-1 ring-card',
                    goalStatusDotClass(goal.status, overdue),
                  )}
                />
              </span>
              <span className={cn('truncate text-sm font-medium', overdue && 'text-negative')}>
                {goal.title}
              </span>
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
