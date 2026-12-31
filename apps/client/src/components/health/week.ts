import type { GoalKey } from '@/lib/health';
import type { PulseDay } from '@/types/health';

export type WeekProps = { days: PulseDay[]; selected: string; onSelect: (date: string) => void };

export const GOAL_COLORS: Record<GoalKey, { stroke: string; dot: string }> = {
  workout: { stroke: 'stroke-primary', dot: 'bg-primary' },
  protein: { stroke: 'stroke-chart-3', dot: 'bg-chart-3' },
  water: { stroke: 'stroke-chart-4', dot: 'bg-chart-4' },
};
