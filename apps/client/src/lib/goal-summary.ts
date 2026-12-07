import { format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { parseLocalDate } from '@/lib/date';
import { formatGoalDeadline, goalProgressPercent, isActiveGoalStatus } from '@/lib/goal-icons';
import type {
  GoalAttentionItem,
  GoalConsistencyItem,
  GoalTreeNode,
  MilestoneTreeNode,
} from '@/types/goals';

export interface SegmentedBarModel {
  filled: number;
  total: number;
}

export interface FormattedAttentionItem {
  key: string;
  title: string;
  badge: string;
  detail: string;
  destructive: boolean;
  goalId: number;
  milestoneId: number | null;
}

/**
 * Formats progress as "X/Y <unit>" or "—" when there are no non-cancelled items (SPEC Métricas).
 */
export function formatSummaryProgress(
  completed: number,
  nonCancelled: number,
  unit: 'marcos' | 'tarefas',
): string {
  if (nonCancelled <= 0) return '—';
  const safeCompleted = Math.min(Math.max(completed, 0), nonCancelled);
  return `${safeCompleted}/${nonCancelled} ${unit}`;
}

/**
 * Converts a [0..1] rate (or completed/expected) to a rounded integer percentage, or null when undefined.
 */
export function rateToPercent(rateValue: number | null): number | null {
  if (rateValue === null || !Number.isFinite(rateValue)) return null;
  const clamped = Math.min(Math.max(rateValue, 0), 1);
  return Math.round(clamped * 100);
}

/**
 * Computes consistency rate from raw sums: Σ completed ÷ Σ expected, or null when expected === 0.
 */
export function consistencyRateFromSums(completed: number, expected: number): number | null {
  if (expected <= 0) return null;
  return Math.min(Math.max(completed, 0), expected) / expected;
}

/**
 * Computes filled blocks for a fixed-size segmented bar (default 10 blocks for 28-day consistency).
 */
export function segmentedConsistencyBlocks(
  rateValue: number | null,
  totalBlocks = 10,
): SegmentedBarModel {
  if (rateValue === null || !Number.isFinite(rateValue) || totalBlocks <= 0) {
    return { filled: 0, total: Math.max(totalBlocks, 0) };
  }
  const clamped = Math.min(Math.max(rateValue, 0), 1);
  return {
    filled: Math.round(clamped * totalBlocks),
    total: totalBlocks,
  };
}

/**
 * Computes per-task segmented bar for a milestone mini card.
 */
export function milestoneTaskSegments(
  completedTasks: number,
  nonCancelledTasks: number,
  maxSegments = 12,
): SegmentedBarModel {
  if (nonCancelledTasks <= 0) {
    return { filled: 0, total: 0 };
  }
  const safeCompleted = Math.min(Math.max(completedTasks, 0), nonCancelledTasks);
  if (nonCancelledTasks <= maxSegments) {
    return { filled: safeCompleted, total: nonCancelledTasks };
  }
  return {
    filled: Math.round((safeCompleted / nonCancelledTasks) * maxSegments),
    total: maxSegments,
  };
}

/**
 * Selects active upcoming milestones (not concluded or cancelled) ordered by position and id.
 */
export function selectUpcomingMilestones(milestones: MilestoneTreeNode[]): MilestoneTreeNode[] {
  return milestones
    .filter(milestone => isActiveGoalStatus(milestone.status))
    .sort((a, b) => a.position - b.position || a.id - b.id);
}

/**
 * Formats an ISO date string as dd/MM/yy or dd/MM in pt-BR.
 */
export function formatShortDate(isoDate: string | null | undefined, withYear = false): string | null {
  if (!isoDate) return null;
  const parsed = parseLocalDate(isoDate);
  if (!parsed) return isoDate;
  return format(parsed, withYear ? 'dd/MM/yy' : 'dd/MM', { locale: ptBR });
}

/**
 * Formats the weekly pulse date range (e.g. "30/11 – 06/12").
 */
export function formatWeekRange(weekStart: string | null | undefined, weekEnd: string | null | undefined): string | null {
  const start = formatShortDate(weekStart, false);
  const end = formatShortDate(weekEnd, false);
  if (!start || !end) return null;
  return `${start} – ${end}`;
}

/**
 * Formats a factual attention item into a uniform 2-line structure (title + right badge, detail below).
 */
export function formatAttentionItem(
  item: GoalAttentionItem,
  today: string,
  attentionDays: number,
): FormattedAttentionItem {
  if (item.kind === 'GOAL_OVERDUE') {
    const deadline = formatGoalDeadline(item.dueDate, 'ON_DOING', today);
    const formattedDue = formatShortDate(item.dueDate, true);
    return {
      key: `goal-overdue-${item.goalId}`,
      title: item.goalTitle,
      badge: 'Prazo vencido',
      detail: [formattedDue ? `Prazo em ${formattedDue}` : null, deadline?.label ?? null]
        .filter(Boolean)
        .join(' · ') || 'Meta ativa com prazo vencido',
      destructive: true,
      goalId: item.goalId,
      milestoneId: null,
    };
  }

  if (item.kind === 'MILESTONE_OVERDUE') {
    const deadline = formatGoalDeadline(item.dueDate, 'ON_DOING', today);
    const formattedDue = formatShortDate(item.dueDate, true);
    return {
      key: `milestone-overdue-${item.goalId}-${item.milestoneId ?? 'none'}`,
      title: item.milestoneTitle ?? item.goalTitle,
      badge: 'Marco atrasado',
      detail: [item.goalTitle, formattedDue ? `Prazo em ${formattedDue}` : null, deadline?.label ?? null]
        .filter(Boolean)
        .join(' · '),
      destructive: true,
      goalId: item.goalId,
      milestoneId: item.milestoneId,
    };
  }

  const missedCount = item.missedCount ?? 1;
  const missedLabel = `${missedCount} ${missedCount === 1 ? 'falta' : 'faltas'} · ${attentionDays}d`;
  const lastMissed = formatShortDate(item.lastMissedDate, false);
  return {
    key: `habit-missed-${item.goalId}-${item.habitId ?? 'none'}`,
    title: item.habitName ?? item.goalTitle,
    badge: missedLabel,
    detail: [
      item.goalTitle,
      item.milestoneTitle,
      lastMissed ? `Última em ${lastMissed}` : null,
    ]
      .filter(Boolean)
      .join(' · '),
    destructive: false,
    goalId: item.goalId,
    milestoneId: item.milestoneId,
  };
}

/**
 * Filters consistency items to match currently visible goals in the page.
 */
export function filterConsistencyByGoals(
  items: GoalConsistencyItem[],
  visibleGoals: GoalTreeNode[],
): GoalConsistencyItem[] {
  const visibleIds = new Set(visibleGoals.map(goal => goal.id));
  return items.filter(item => visibleIds.has(item.goalId));
}

/**
 * Filters attention items to match currently visible goals in the page.
 */
export function filterAttentionByGoals(
  items: GoalAttentionItem[],
  visibleGoals: GoalTreeNode[],
): GoalAttentionItem[] {
  const visibleIds = new Set(visibleGoals.map(goal => goal.id));
  return items.filter(item => visibleIds.has(item.goalId));
}

export { goalProgressPercent };
