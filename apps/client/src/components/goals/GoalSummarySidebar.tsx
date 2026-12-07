import {
  Activity,
  AlertTriangle,
  CheckCircle2,
  Clock,
  Repeat,
  Target,
  type LucideIcon,
} from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { OVERDUE_BADGE_CLASS } from '@/lib/goal-icons';
import {
  formatAttentionItem,
  formatWeekRange,
  rateToPercent,
} from '@/lib/goal-summary';
import { cn } from '@/lib/utils';
import type { GoalAttentionItem, GoalWeeklyPulse } from '@/types/goals';

function RadialPulseGauge({
  rate,
  completed,
  expected,
}: {
  rate: number | null;
  completed: number;
  expected: number;
}) {
  const percent = rateToPercent(rate);
  const radius = 44;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - (percent ?? 0) / 100);
  const strokeClass = percent === 100 ? 'stroke-positive' : 'stroke-primary';
  const ariaLabel =
    percent !== null
      ? `Taxa semanal de hábitos: ${percent}%, ${completed} de ${expected} cumpridos`
      : 'Taxa semanal de hábitos indisponível, nenhum hábito previsto na semana';

  return (
    <div
      className="relative mx-auto flex size-32 items-center justify-center"
      role="img"
      aria-label={ariaLabel}
    >
      <svg viewBox="0 0 112 112" className="size-32 -rotate-90" aria-hidden="true">
        <circle
          cx="56"
          cy="56"
          r={radius}
          strokeWidth="9"
          className="fill-none stroke-muted"
        />
        {percent !== null && (
          <circle
            cx="56"
            cy="56"
            r={radius}
            strokeWidth="9"
            strokeLinecap="round"
            strokeDasharray={circumference}
            strokeDashoffset={dashOffset}
            className={cn('fill-none transition-[stroke-dashoffset] duration-300', strokeClass)}
          />
        )}
      </svg>
      <div className="absolute flex flex-col items-center text-center">
        <span className="text-2xl font-semibold leading-none tabular-nums text-foreground">
          {percent !== null ? `${percent}%` : '—'}
        </span>
        <span className="mt-1 text-2xs text-muted-foreground">
          {percent !== null ? 'taxa semanal' : 'sem previstos'}
        </span>
      </div>
    </div>
  );
}

function PulseMiniCard({
  icon: Icon,
  label,
  value,
  hint,
}: {
  icon: LucideIcon;
  label: string;
  value: string;
  hint: string;
}) {
  return (
    <div className="flex flex-col gap-1 rounded-md border bg-muted/20 p-2.5">
      <div className="flex items-center gap-1.5 text-2xs text-muted-foreground">
        <Icon aria-hidden className="size-3.5 shrink-0" />
        <span className="truncate">{label}</span>
      </div>
      <span className="text-base font-semibold leading-tight tabular-nums text-foreground">
        {value}
      </span>
      <span className="truncate text-2xs text-muted-foreground">{hint}</span>
    </div>
  );
}

export function GoalWeeklyPulseCard({
  pulse,
  scopedToGoal,
}: {
  pulse: GoalWeeklyPulse;
  scopedToGoal: boolean;
}) {
  const weekRange = formatWeekRange(pulse.weekStart, pulse.weekEnd);
  const habitsValue = `${pulse.habitCompleted}/${pulse.habitExpected}`;

  return (
    <Card>
      <CardHeader className="flex flex-row items-baseline justify-between space-y-0 pb-3">
        <CardTitle className="text-sm font-semibold">
          {scopedToGoal ? 'Pulso da meta' : 'Pulso da semana'}
        </CardTitle>
        {weekRange && (
          <span className="text-2xs tabular-nums text-muted-foreground">{weekRange}</span>
        )}
      </CardHeader>

      <CardContent className="space-y-4 pt-0">
        <RadialPulseGauge
          rate={pulse.habitRate}
          completed={pulse.habitCompleted}
          expected={pulse.habitExpected}
        />

        <div className="grid grid-cols-3 gap-2">
          <PulseMiniCard
            icon={Repeat}
            label="Hábitos"
            value={habitsValue}
            hint="cumpridos"
          />
          {scopedToGoal ? (
            <>
              <PulseMiniCard
                icon={CheckCircle2}
                label="Concluídos"
                value={String(pulse.concludedMilestones)}
                hint="marcos"
              />
              <PulseMiniCard
                icon={Clock}
                label="Em curso"
                value={String(pulse.inProgressMilestones)}
                hint="marcos"
              />
            </>
          ) : (
            <>
              <PulseMiniCard
                icon={Target}
                label="Metas ativas"
                value={String(pulse.activeGoals)}
                hint="em curso"
              />
              <PulseMiniCard
                icon={Activity}
                label="Marcos"
                value={String(pulse.concludedMilestones)}
                hint={`${pulse.inProgressMilestones} em curso`}
              />
            </>
          )}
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
      <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle
            aria-hidden
            className={cn('size-4', items.length > 0 ? 'text-negative' : 'text-muted-foreground')}
          />
          <CardTitle className="text-sm font-semibold">Precisa de atenção</CardTitle>
        </div>
        {items.length > 0 && (
          <Badge
            variant="property"
            className={cn(OVERDUE_BADGE_CLASS, 'tabular-nums font-medium')}
          >
            {items.length}
          </Badge>
        )}
      </CardHeader>

      <CardContent className="pt-0">
        {items.length === 0 ? (
          <div className="flex items-center gap-2.5 rounded-md border border-dashed bg-muted/20 px-3 py-4 text-xs text-muted-foreground">
            <CheckCircle2 aria-hidden className="size-4 shrink-0 text-positive" />
            <span>Tudo em dia nos últimos {attentionDays} dias.</span>
          </div>
        ) : (
          <ul className="space-y-2" aria-label="Itens que precisam de atenção">
            {items.map(item => {
              const formatted = formatAttentionItem(item, today, attentionDays);
              return (
                <li key={formatted.key}>
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => onOpenAttention(formatted.goalId, formatted.milestoneId)}
                    aria-label={`${formatted.title} — ${formatted.badge}`}
                    className="flex h-auto w-full flex-col items-stretch gap-1 rounded-md border bg-muted/20 px-3 py-2.5 text-left font-normal transition-colors hover:border-primary/40 hover:bg-muted/40"
                  >
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className="truncate text-sm font-medium text-foreground"
                        title={formatted.title}
                      >
                        {formatted.title}
                      </span>
                      <Badge
                        variant={formatted.destructive ? 'property' : 'secondary'}
                        className={
                          formatted.destructive
                            ? cn(OVERDUE_BADGE_CLASS, 'shrink-0')
                            : 'h-5 shrink-0 px-1.5 text-2xs font-normal'
                        }
                      >
                        {formatted.badge}
                      </Badge>
                    </div>
                    <p
                      className="truncate text-xs text-muted-foreground"
                      title={formatted.detail}
                    >
                      {formatted.detail}
                    </p>
                  </Button>
                </li>
              );
            })}
          </ul>
        )}
      </CardContent>
    </Card>
  );
}
