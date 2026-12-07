import { formatGoalPeriod, goalStatusLabel, isActiveGoalStatus } from '@/lib/goal-icons';
import {
  formatDuration,
  objectiveSpan,
  objectiveWindow,
  type ObjectiveScale,
  type ObjectiveSpan,
} from '@/lib/objective-timeline';
import type { ObjectiveStatus } from '@/lib/objectives';
import { placeRange, type Placement, type TimelineWindow } from '@/lib/timeline';
import type { GoalTreeNode, MilestoneTreeNode } from '@/types/goals';

export type GoalTimelineTone = 'idle' | 'started' | 'done' | 'cancelled' | 'overdue';

export interface GoalTimelineMilestoneRow {
  milestone: MilestoneTreeNode;
  span: ObjectiveSpan;
  placement: Placement | null;
  overdue: boolean;
  tone: GoalTimelineTone;
}

export interface GoalTimelineGroupData {
  goal: GoalTreeNode;
  span: ObjectiveSpan | null;
  placement: Placement | null;
  overdue: boolean;
  tone: GoalTimelineTone;
  milestones: GoalTimelineMilestoneRow[];
}

export interface GoalTimelineUndatedItem {
  kind: 'goal' | 'milestone';
  key: string;
  goal: GoalTreeNode;
  milestone: MilestoneTreeNode | null;
  title: string;
  status: ObjectiveStatus;
  subtitle: string | null;
}

export interface GoalTimelineLayout {
  groups: GoalTimelineGroupData[];
  undated: GoalTimelineUndatedItem[];
  datedGoalsCount: number;
  datedMilestonesCount: number;
}

const byPosition = <T extends { position: number; id: number }>(a: T, b: T) =>
  a.position - b.position || a.id - b.id;

export function isGoalItemOverdue(
  dueDate: string | null | undefined,
  status: ObjectiveStatus,
  today: string,
): boolean {
  return Boolean(dueDate && isActiveGoalStatus(status) && dueDate < today);
}

export function goalTimelineTone(status: ObjectiveStatus, overdue: boolean): GoalTimelineTone {
  if (overdue) return 'overdue';
  if (status === 'ON_DOING') return 'started';
  if (status === 'CONCLUDED') return 'done';
  if (status === 'CANCELLED') return 'cancelled';
  return 'idle';
}

/**
 * Covers today, every dated goal and every dated milestone (including out-of-range milestones),
 * reusing `objectiveWindow` from `lib/objective-timeline.ts`.
 */
export function goalTimelineWindow(
  scale: ObjectiveScale,
  today: string,
  goals: GoalTreeNode[],
): TimelineWindow {
  const datedItems: Array<{ startDate: string | null; dueDate: string | null }> = [];
  for (const goal of goals) {
    datedItems.push({ startDate: goal.startDate, dueDate: goal.dueDate });
    for (const milestone of goal.milestones) {
      datedItems.push({ startDate: milestone.startDate, dueDate: milestone.dueDate });
    }
  }
  return objectiveWindow(scale, today, datedItems);
}

function buildMilestoneRow(
  milestone: MilestoneTreeNode,
  period: TimelineWindow,
  today: string,
): GoalTimelineMilestoneRow | null {
  const span = objectiveSpan(milestone);
  if (!span) return null;
  const overdue = isGoalItemOverdue(milestone.dueDate, milestone.status, today);
  return {
    milestone,
    span,
    placement: placeRange(period, span.lo, span.hi),
    overdue,
    tone: goalTimelineTone(milestone.status, overdue),
  };
}

/**
 * Splits visible goals and milestones into dated timeline groups and an undated list ("Sem prazo").
 * A goal without dates still appears as a collapsible group if it has dated milestones, and also
 * appears in the undated list so the user can open it and set dates.
 */
export function layoutGoalTimeline(
  goals: GoalTreeNode[],
  period: TimelineWindow,
  today: string,
): GoalTimelineLayout {
  const groups: GoalTimelineGroupData[] = [];
  const undated: GoalTimelineUndatedItem[] = [];
  let datedGoalsCount = 0;
  let datedMilestonesCount = 0;

  for (const goal of [...goals].sort(byPosition)) {
    const goalSpan = objectiveSpan(goal);
    const goalOverdue = isGoalItemOverdue(goal.dueDate, goal.status, today);
    const datedMilestones: GoalTimelineMilestoneRow[] = [];

    if (!goalSpan) {
      undated.push({
        kind: 'goal',
        key: `goal-${goal.id}`,
        goal,
        milestone: null,
        title: goal.title,
        status: goal.status,
        subtitle: goal.category,
      });
    } else {
      datedGoalsCount++;
    }

    for (const milestone of [...goal.milestones].sort(byPosition)) {
      const row = buildMilestoneRow(milestone, period, today);
      if (row) {
        datedMilestones.push(row);
        datedMilestonesCount++;
      } else {
        undated.push({
          kind: 'milestone',
          key: `milestone-${milestone.id}`,
          goal,
          milestone,
          title: milestone.title,
          status: milestone.status,
          subtitle: goal.title,
        });
      }
    }

    if (goalSpan || datedMilestones.length > 0) {
      groups.push({
        goal,
        span: goalSpan,
        placement: goalSpan ? placeRange(period, goalSpan.lo, goalSpan.hi) : null,
        overdue: goalOverdue,
        tone: goalTimelineTone(goal.status, goalOverdue),
        milestones: datedMilestones,
      });
    }
  }

  return { groups, undated, datedGoalsCount, datedMilestonesCount };
}

export function goalTimelineAccessibleLabel(params: {
  kind: 'meta' | 'marco';
  title: string;
  status: ObjectiveStatus;
  startDate: string | null;
  dueDate: string | null;
  span: ObjectiveSpan | null;
  overdue: boolean;
  outOfGoalRange?: boolean;
}): string {
  const periodText = formatGoalPeriod(params.startDate, params.dueDate, false);
  const overdueText = params.overdue ? (params.kind === 'meta' ? 'atrasada' : 'atrasado') : null;
  const parts = [
    `${params.kind === 'meta' ? 'Meta' : 'Marco'} ${params.title}`,
    goalStatusLabel(params.status),
    periodText,
    params.span ? `duração ${formatDuration(params.span)}` : null,
    overdueText,
    params.outOfGoalRange ? 'fora do período da meta' : null,
  ];
  return parts.filter(Boolean).join(', ');
}
