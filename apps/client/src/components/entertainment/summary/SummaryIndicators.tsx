import type { CSSProperties } from 'react';
import { Area, AreaChart, YAxis } from 'recharts';
import {
  BookOpen, Bookmark, CircleCheck, CircleDot, Flag, Gamepad2, Play, Star, TrendingDown, TrendingUp, Tv, type LucideIcon,
} from 'lucide-react';
import { ChartContainer, ChartTooltip } from '@/components/ui/chart';
import { Progress } from '@/components/ui/progress';
import { Skeleton } from '@/components/ui/skeleton';
import {
  closedCyclesText, formatDelta, formatKpi, kpiValue, pointLabels, previousLabel, type FlowKey, type KpiKey, type KpiKind,
} from '@/lib/entertainment-summary';
import { cn } from '@/lib/utils';
import type { LibrarySummary } from '@/types/entertainment';

interface KpiMeta { label: string; icon: LucideIcon; kind: KpiKind; now?: boolean }

const META: Record<KpiKey, KpiMeta> = {
  completed: { label: 'Concluídas', icon: CircleCheck, kind: 'count' },
  inProgress: { label: 'Em andamento', icon: CircleDot, kind: 'count', now: true },
  backlog: { label: 'Backlog', icon: Bookmark, kind: 'count', now: true },
  watchedMinutes: { label: 'Horas assistidas', icon: Tv, kind: 'time' },
  playedMinutes: { label: 'Horas jogadas', icon: Gamepad2, kind: 'time' },
  pagesRead: { label: 'Páginas lidas', icon: BookOpen, kind: 'count' },
  episodes: { label: 'Episódios assistidos', icon: Play, kind: 'count' },
  averageRating: { label: 'Nota média', icon: Star, kind: 'decimal' },
  completionRate: { label: 'Taxa de conclusão', icon: Flag, kind: 'percent' },
};

const GROUPS: { id: string; title: string; keys: KpiKey[]; className?: string }[] = [
  { id: 'ritmo', title: 'Ritmo', keys: ['completed', 'inProgress', 'backlog'] },
  { id: 'qualidade', title: 'Qualidade', keys: ['averageRating', 'completionRate'] },
  { id: 'tempo', title: 'Tempo', keys: ['watchedMinutes', 'playedMinutes', 'pagesRead', 'episodes'], className: 'md:col-span-2' },
];

const FLOW = new Set<KpiKey>(['completed', 'watchedMinutes', 'playedMinutes', 'pagesRead', 'episodes']);

/**
 * The figure in large digits with smaller units (“7 h 34 min”). Each digit is a strip from 0 to 9 that rolls to the
 * new value when the period changes; screen readers get the plain text.
 */
function RollingValue({ text }: { text: string }) {
  const tokens = text.match(/\d+|[^\d]+/g) ?? [text];
  return (
    <span className="flex items-end text-2xl font-semibold tabular-nums">
      <span className="sr-only">{text}</span>
      {tokens.map((token, index) => {
        if (!/^\d+$/.test(token)) {
          const separator = token === ',' || token === '.';
          return (
            <span key={index} aria-hidden className={cn('mb-[0.4rem] leading-none',
              separator ? '' : 'ml-[0.15em] mr-[0.3em] text-sm font-medium text-muted-foreground last:mr-0')}>{token.trim()}</span>
          );
        }
        return (
          <span key={index} aria-hidden className="inline-flex [mask-image:linear-gradient(to_bottom,transparent,#000_22%,#000_78%,transparent)]">
            {[...token].map((digit, position) => (
              <span key={token.length - position} className="inline-block h-[1.4em] w-[0.62em] overflow-hidden">
                <span className="flex flex-col transition-transform duration-[650ms] ease-[cubic-bezier(0.34,1.25,0.64,1)] motion-reduce:transition-none"
                  style={{ transform: `translateY(${-Number(digit) * 10}%)` }}>
                  {'0123456789'.split('').map(n => <span key={n} className="block h-[1.4em] text-center leading-[1.4em]">{n}</span>)}
                </span>
              </span>
            ))}
          </span>
        );
      })}
    </span>
  );
}

function TrendPill({ kind, delta }: { kind: KpiKind; delta: number }) {
  const rounded = Math.round(delta * 10) / 10;
  const tone = rounded === 0 ? 'bg-muted text-muted-foreground' : rounded > 0 ? 'bg-positive/[0.12] text-positive' : 'bg-negative/[0.12] text-negative';
  const Icon = rounded > 0 ? TrendingUp : TrendingDown;
  return (
    <span className={cn('inline-flex h-5 items-center gap-1 whitespace-nowrap rounded-full px-1.5 text-xs font-medium tabular-nums', tone)}>
      {rounded === 0 ? 'igual' : <><Icon aria-hidden className="size-3" />{formatDelta(kind, rounded)}</>}
    </span>
  );
}

/** A small area of the flow over the period's points, the latest one marked; hovering a point names it. */
function Sparkline({ summary, field, kind }: { summary: LibrarySummary; field: FlowKey; kind: KpiKind }) {
  const data = summary.timeline.map(point => ({ value: point[field], label: pointLabels(summary.period, point.start).full }));
  const last = data.length - 1;
  return (
    <ChartContainer config={{ value: { label: META[field].label } }} aria-hidden className="mt-2 aspect-auto h-8 w-full">
      <AreaChart data={data} margin={{ top: 3, right: 4, bottom: 3, left: 4 }}>
        <YAxis hide domain={[0, (max: number) => Math.max(1, max)]} />
        <ChartTooltip cursor={false} isAnimationActive={false} content={({ active, payload }) => {
          const point = active ? payload?.[0]?.payload as { value: number; label: string } | undefined : undefined;
          return point ? (
            <div className="whitespace-nowrap rounded-md border bg-popover px-2 py-1 text-xs text-popover-foreground shadow-md">
              {point.label}: {formatKpi(kind, point.value)}
            </div>
          ) : null;
        }} />
        <Area dataKey="value" type="monotone" isAnimationActive={false}
          stroke="hsl(var(--muted-foreground) / 0.8)" strokeWidth={1.5} fill="hsl(var(--muted-foreground) / 0.08)"
          dot={({ cx, cy, index }: { cx: number; cy: number; index: number }) => index === last
            ? <circle key="last" cx={cx} cy={cy} r={3.5} fill="hsl(var(--primary))" stroke="hsl(var(--card))" strokeWidth={2} />
            : <g key={index} />}
          activeDot={{ r: 3.5, fill: 'hsl(var(--primary))', stroke: 'hsl(var(--card))', strokeWidth: 2 }} />
      </AreaChart>
    </ChartContainer>
  );
}

function RatingScale({ value }: { value: number | null }) {
  const label = value == null ? 'Sem nota no período' : `Nota média ${formatKpi('decimal', value)} de 10`;
  return (
    <div className="mt-auto flex flex-col gap-1.5 pt-3">
      <div role="img" aria-label={label} className="flex items-center gap-0.5">
        {Array.from({ length: 10 }, (_, i) => {
          const fill = Math.max(0, Math.min(1, (value ?? 0) - i)) * 100;
          return <span key={i} className="h-1.5 flex-1 rounded-[2px]"
            style={{ background: `linear-gradient(90deg, hsl(var(--primary)) ${fill}%, hsl(var(--muted)) ${fill}%)` }} />;
        })}
      </div>
      <span className="text-xs text-muted-foreground">Escala de 1 a 10</span>
    </div>
  );
}

function KpiTile({ summary, field }: { summary: LibrarySummary; field: KpiKey }) {
  const meta = META[field];
  const value = kpiValue(summary, field);
  const previous = summary.previous;
  const before = previous && !meta.now ? kpiValue({ ...summary, indicators: previous.indicators }, field) : null;
  let line: string;
  if (meta.now) line = 'Agora';
  else if (previous) line = `vs. ${previousLabel(previous, summary.period)}: ${formatKpi(meta.kind, before)}`;
  else if (field === 'averageRating') line = 'Concluídas com nota';
  else line = `Desde ${summary.timeline[0]?.start.slice(0, 4) ?? summary.to.slice(0, 4)}`;
  const Icon = meta.icon;
  return (
    <div className="flex min-w-0 flex-col gap-1 bg-card px-4 pb-4 pt-3">
      <span className="flex min-w-0 items-center gap-1.5 text-[0.8125rem] text-muted-foreground">
        <Icon aria-hidden className="size-3.5 shrink-0" /><span className="truncate">{meta.label}</span>
      </span>
      <div className="flex items-center gap-x-2 gap-y-1 max-md:flex-wrap">
        <RollingValue text={formatKpi(meta.kind, value)} />
        {value != null && before != null && <TrendPill kind={meta.kind} delta={value - before} />}
      </div>
      <span className="text-xs text-muted-foreground">{line}</span>
      {FLOW.has(field) && <Sparkline summary={summary} field={field as FlowKey} kind={meta.kind} />}
      {field === 'averageRating' && <RatingScale value={value} />}
      {field === 'completionRate' && (
        <div className="mt-auto flex flex-col gap-1.5 pt-3">
          <Progress value={value ?? 0} aria-label={`Taxa de conclusão ${formatKpi('percent', value)}`} className="h-1.5 bg-muted" />
          <span className="text-xs text-muted-foreground">{closedCyclesText(summary.indicators)}</span>
        </div>
      )}
    </div>
  );
}

/** Indicadores in three groups (Ritmo, Qualidade, Tempo), each tile compared with the same days of the previous period. */
export function SummaryIndicators({ summary }: { summary: LibrarySummary }) {
  return (
    <div className="grid grid-cols-1 gap-3 md:grid-cols-[minmax(0,3fr)_minmax(0,2fr)]">
      {GROUPS.map(group => (
        <section key={group.id} aria-labelledby={`kpi-${group.id}`} className={cn('overflow-hidden rounded-lg border bg-card text-card-foreground', group.className)}>
          <h3 id={`kpi-${group.id}`} className="border-b px-4 pb-2 pt-3 text-[0.8125rem] font-semibold">{group.title}</h3>
          <div className="grid grid-cols-2 gap-px bg-border md:grid-cols-[repeat(var(--tiles),minmax(0,1fr))] max-md:[&>*:last-child:nth-child(odd)]:col-span-2"
            style={{ '--tiles': group.keys.length } as CSSProperties}>
            {group.keys.map(field => <KpiTile key={field} summary={summary} field={field} />)}
          </div>
        </section>
      ))}
    </div>
  );
}

export function SummaryIndicatorsSkeleton() {
  return (
    <div aria-hidden className="grid grid-cols-2 overflow-hidden rounded-lg border bg-card md:grid-cols-3">
      {Array.from({ length: 9 }, (_, i) => (
        <div key={i} className="flex flex-col gap-1 p-5 shadow-[1px_0_0_hsl(var(--border)),0_1px_0_hsl(var(--border))] max-md:p-4">
          <Skeleton className="h-4 w-24" /><Skeleton className="h-7 w-16" /><Skeleton className="h-3 w-32" />
        </div>
      ))}
    </div>
  );
}
