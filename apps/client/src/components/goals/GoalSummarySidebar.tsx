import {
  AlertTriangle,
  CircleDot,
  Flag,
  Repeat,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { COMPACT_CHIP_CLASS } from '@/lib/goal-icons';
import {
  formatAttentionItem,
  formatWeekRange,
  rateToPercent,
} from '@/lib/goal-summary';
import { cn } from '@/lib/utils';
import type { GoalAttentionItem, GoalWeeklyPulse } from '@/types/goals';

function CompactPulseBanner({
  rate,
  completed,
  expected,
}: {
  rate: number | null;
  completed: number;
  expected: number;
}) {
  const percent = rateToPercent(rate);
  const ariaLabel =
    percent !== null
      ? `Taxa semanal de hábitos: ${percent}%, ${completed} de ${expected} cumpridos`
      : 'Taxa semanal de hábitos indisponível, nenhum hábito previsto na semana';

  return (
    <div className="flex items-center gap-3.5 rounded-lg bg-muted/40 p-3">
      <div
        className="relative flex size-14 shrink-0 items-center justify-center"
        role="img"
        aria-label={ariaLabel}
      >
        <svg viewBox="0 0 48 48" className="size-14 -rotate-90" aria-hidden="true">
          <circle
            cx="24"
            cy="24"
            r="20"
            fill="none"
            stroke="currentColor"
            strokeWidth="4"
            className="text-border"
          />
          {percent !== null && percent > 0 && (
            <circle
              cx="24"
              cy="24"
              r="20"
              fill="none"
              stroke="currentColor"
              strokeWidth="4"
              pathLength="100"
              strokeDasharray={`${percent} 100`}
              strokeLinecap="round"
              className={percent >= 100 ? 'text-state-completed' : 'text-primary'}
            />
          )}
        </svg>
        <span className="absolute text-xs font-semibold tabular-nums text-foreground">
          {percent !== null ? `${percent}%` : '—'}
        </span>
      </div>

      <div className="min-w-0">
        <p className="text-xs text-muted-foreground">Taxa semanal</p>
        <p className="text-lg font-semibold leading-tight tabular-nums text-foreground">
          {expected > 0 ? `${completed} / ${expected}` : '—'}
        </p>
        <p className="text-2xs text-muted-foreground">
          {expected > 0 ? 'ocorrências feitas' : 'sem hábitos ativos'}
        </p>
      </div>
    </div>
  );
}

function PulseMiniCard({
  icon: Icon,
  iconClassName,
  label,
  value,
}: {
  icon: LucideIcon;
  iconClassName: string;
  label: string;
  value: string;
}) {
  return (
    <div className="flex flex-col items-center rounded-lg border bg-card px-2 py-2.5 text-center">
      <Icon aria-hidden className={cn('mb-1 size-3.5 shrink-0', iconClassName)} />
      <span className="text-base font-semibold leading-none tabular-nums text-foreground">
        {value}
      </span>
      <span className="mt-1 text-2xs text-muted-foreground">{label}</span>
    </div>
  );
}

export function GoalWeeklyPulseCard({
  pulse,
  scopedToGoal,
  activeHabitsCount,
  scopedMilestonesTotal,
}: {
  pulse: GoalWeeklyPulse;
  scopedToGoal: boolean;
  activeHabitsCount: number;
  scopedMilestonesTotal?: number;
}) {
  const weekRange = formatWeekRange(pulse.weekStart, pulse.weekEnd);
  const firstValue = scopedToGoal
    ? `${pulse.concludedMilestones}/${scopedMilestonesTotal ?? pulse.concludedMilestones + pulse.inProgressMilestones}`
    : String(pulse.activeGoals);

  return (
    <Card>
      <CardHeader className="flex-row items-baseline justify-between space-y-0 p-4 pb-2">
        <CardTitle className="text-sm font-medium">
          {scopedToGoal ? 'Pulso da meta' : 'Pulso da semana'}
        </CardTitle>
        {weekRange && (
          <span className="text-2xs tabular-nums text-muted-foreground">{weekRange}</span>
        )}
      </CardHeader>

      <CardContent className="space-y-3 p-4 pt-1">
        <CompactPulseBanner
          rate={pulse.habitRate}
          completed={pulse.habitCompleted}
          expected={pulse.habitExpected}
        />

        <div className="grid grid-cols-3 gap-2">
          <PulseMiniCard
            icon={Flag}
            iconClassName="text-muted-foreground"
            label={scopedToGoal ? 'Marcos' : 'Metas'}
            value={firstValue}
          />
          <PulseMiniCard
            icon={CircleDot}
            iconClassName="text-state-started"
            label="Em curso"
            value={String(pulse.inProgressMilestones)}
          />
          <PulseMiniCard
            icon={Repeat}
            iconClassName="text-primary"
            label="Hábitos"
            value={String(activeHabitsCount)}
          />
        </div>
      </CardContent>
    </Card>
  );
}

export function GoalAttentionCard({
  items,
  today,
  attentionDays,
  onOpenAttention,
}: {
  items: GoalAttentionItem[];
  today: string;
  attentionDays: number;
  onOpenAttention: (goalId: number, milestoneId: number | null) => void;
}) {
  return (
    <Card>
      <CardHeader className="p-4 pb-2">
        <div className="flex items-center justify-between gap-2">
          <CardTitle className="text-sm font-medium">Precisa de atenção</CardTitle>
          {items.length > 0 && (
            <span className="text-xs tabular-nums text-muted-foreground">{items.length}</span>
          )}
        </div>
      </CardHeader>

      <CardContent className="p-4 pt-1">
        {items.length === 0 ? (
          <p className="py-2 text-sm text-muted-foreground">
            Nenhum atraso ou falta nos últimos {attentionDays} dias.
          </p>
        ) : (
          <ul className="divide-y divide-border" aria-label="Itens que precisam de atenção">
            {items.map(item => {
              const formatted = formatAttentionItem(item, today, attentionDays);
              return (
                <li key={formatted.key} className="py-2 first:pt-1 last:pb-1">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onOpenAttention(formatted.goalId, formatted.milestoneId)}
                    aria-label={`${formatted.title} — ${formatted.badge}`}
                    className="-mx-2 flex h-auto w-[calc(100%+1rem)] flex-col items-stretch gap-1 rounded-md px-2 py-1 text-left font-normal transition-colors hover:bg-accent/50"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="min-w-0 truncate text-sm font-medium text-foreground"
                        title={formatted.title}
                      >
                        {formatted.title}
                      </span>
                      <Badge
                        variant="property"
                        className={cn(
                          COMPACT_CHIP_CLASS,
                          'shrink-0 border-negative/40 text-negative [&_svg]:!text-negative',
                        )}
                      >
                        <AlertTriangle aria-hidden />
                        {formatted.badge}
                      </Badge>
                    </div>
                    <span
                      className="truncate text-xs text-muted-foreground"
                      title={formatted.detail}
                    >
                      {formatted.detail}
                    </span>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
        <p className="mt-2.5 border-t pt-2.5 text-2xs text-muted-foreground">
          Só fatos: prazo vencido, marco vencido ou falta nos últimos {attentionDays} dias.
        </p>
      </CardContent>
    </Card>
  );
}
