import { useState, type KeyboardEvent, type PointerEvent } from 'react';
import { Link } from 'react-router';
import { ArrowUpRight, Scale } from 'lucide-react';
import { CartesianGrid, ComposedChart, Line, ReferenceLine, Scatter, XAxis, YAxis } from 'recharts';
import { HelpTip, TREND_HELP } from '@/components/health/HelpTip';
import { Button } from '@/components/ui/button';
import { ChartContainer } from '@/components/ui/chart';
import { NumberTicker } from '@/components/ui/number-ticker';
import { HEALTH_TABS, dayAndMonth, formatChange, formatKg, formatTrend, niceTicks } from '@/lib/health';
import type { HealthSummary, HealthWeight, PhysicalProfile } from '@/types/health';

/** The size of the drawing; the pointer uses it to find the day. */
const AXIS_WIDTH = 40;
const EDGE = 16;
const CONFIG = { trend: { label: 'Tendência', color: 'hsl(var(--chart-1))' } };

type Point = { date: string; label: string; trend: number; scale: number | null };

function trendPoints(summary: HealthSummary, latest: HealthWeight): Point[] {
  return summary.days.flatMap(({ date, trendKg }) => trendKg === null ? [] : [{
    date, trend: trendKg, label: dayAndMonth(date), scale: latest.weighedOn === date ? latest.weightKg : null,
  }]);
}

function TrendChart({ points, active, onActive }: { points: Point[]; active: number; onActive: (index: number | null) => void }) {
  const last = points.length - 1;
  const point = points[active];
  const ticks = niceTicks(points.flatMap(({ trend, scale }) => scale === null ? [trend] : [trend, scale]), [0.5, 1, 2, 5], 5);

  const scrub = (event: PointerEvent<HTMLDivElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    const start = AXIS_WIDTH + EDGE;
    const ratio = (event.clientX - box.left - start) / Math.max(1, box.width - start - EDGE);
    onActive(Math.round(Math.min(1, Math.max(0, ratio)) * last));
  };
  const handleKeyDown = (event: KeyboardEvent) => {
    if (event.key === 'Escape') return onActive(null);
    const next = { ArrowLeft: active - 1, ArrowRight: active + 1, Home: 0, End: last }[event.key];
    if (next === undefined) return;
    event.preventDefault();
    onActive(Math.min(last, Math.max(0, next)));
  };

  return (
    <div
      role="slider"
      tabIndex={0}
      aria-label="Tendência do peso nos últimos 7 dias. Use as setas para ver cada dia."
      aria-valuemin={0}
      aria-valuemax={last}
      aria-valuenow={active}
      aria-valuetext={`${point.label}: tendência ${formatTrend(point.trend)} kg${point.scale === null ? '' : `, balança ${formatKg(point.scale)} kg`}`}
      onPointerDown={scrub}
      onPointerMove={scrub}
      // By touch the chosen day stays; when the gesture became a scroll, it goes back to the last one.
      onPointerLeave={event => event.pointerType === 'mouse' && onActive(null)}
      onPointerCancel={() => onActive(null)}
      onKeyDown={handleKeyDown}
      className="h-52 cursor-crosshair touch-pan-y select-none rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
    >
      <ChartContainer config={CONFIG} aria-hidden className="pointer-events-none aspect-auto size-full">
        <ComposedChart data={points} accessibilityLayer={false} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
          <XAxis dataKey="label" scale="point" padding={{ left: EDGE, right: EDGE }} height={24} axisLine={false} tickLine={false}
            interval="preserveStartEnd" minTickGap={16} fontSize={11} />
          <YAxis width={AXIS_WIDTH} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} interval={0} axisLine={false}
            tickLine={false} fontSize={11} tickFormatter={value => formatKg(Number(value))} />
          <ReferenceLine x={point.label} stroke="hsl(var(--foreground))" strokeOpacity={0.35} />
          <Line type="monotone" dataKey="trend" stroke="var(--color-trend)" strokeWidth={3} strokeLinecap="round" activeDot={false}
            isAnimationActive={false}
            dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) => index === active
              ? <circle key={index} cx={cx} cy={cy} r={6} fill="var(--color-trend)" stroke="hsl(var(--card))" strokeWidth={2.5} />
              : <g key={index} />} />
          <Scatter dataKey="scale" isAnimationActive={false}
            shape={({ cx, cy }: { cx?: number; cy?: number }) => typeof cy === 'number' && Number.isFinite(cy)
              ? <circle cx={cx} cy={cy} r={4} fill="hsl(var(--card))" stroke="hsl(var(--muted-foreground))" strokeWidth={1.5} />
              : <g />} />
        </ComposedChart>
      </ChartContainer>
    </div>
  );
}

function pace({ weeklyPace }: HealthSummary) {
  if (weeklyPace.changeKg === null) return 'Ainda faltam pesagens para calcular o ritmo da semana.';
  return <><strong className="font-semibold text-foreground">{formatChange(weeklyPace.changeKg)} kg</strong> por semana</>;
}

/** How far the trend is from the target, on the side that the goal comes from; past it, the target is still reached. */
function targetText({ goal, targetWeightKg: target }: PhysicalProfile, trendKg?: number) {
  if (target === null) return null;
  if (trendKg === undefined) return `Meta ${formatKg(target)} kg`;
  const missing = goal === 'GAIN' ? target - trendKg : trendKg - target;
  if (missing <= 0) return `Meta alcançada · ${formatKg(target)} kg`;
  return `Meta ${formatKg(target)} kg${missing >= 0.05 ? ` · faltam ${formatKg(missing)} kg` : ''}`;
}

/** The trend of the weight in the 7 days, the last weighing and how far the target is. */
export function WeightTrendCard({ summary, profile, onWeigh }: { summary: HealthSummary; profile: PhysicalProfile | null; onWeigh: () => void }) {
  const [scrubbed, setScrubbed] = useState<number | null>(null);
  const { latestWeight: latest } = summary;
  const points = latest ? trendPoints(summary, latest) : [];
  const last = points.length - 1;
  const active = Math.min(scrubbed ?? last, last);
  const target = profile && targetText(profile, latest?.trendKg);

  return (
    <article className="flex min-w-0 flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-0.5">
            <h2 className="text-sm font-semibold tracking-tight">Tendência de peso</h2>
            <HelpTip term="tendência de peso">{TREND_HELP}</HelpTip>
          </div>
          {latest ? (
            <>
              <p className="mt-2 text-4xl font-semibold leading-none tabular-nums tracking-tight">
                <NumberTicker value={points[active]?.trend ?? latest.trendKg} from={points[0]?.trend ?? latest.trendKg} format={formatTrend} instant={scrubbed !== null} />
                <span className="ml-1.5 text-base font-normal tracking-normal text-muted-foreground">kg</span>
              </p>
              <p className="mt-2 text-xs tabular-nums text-muted-foreground">{pace(summary)}</p>
            </>
          ) : (
            <p className="mt-2 max-w-sm text-sm text-muted-foreground">Nenhuma pesagem ainda. Com a primeira, a tendência começa a aparecer aqui.</p>
          )}
        </div>
        <Button type="button" size="sm" variant="outline" onClick={onWeigh} className="shrink-0"><Scale aria-hidden />Pesar</Button>
      </div>

      {last > 0 && <TrendChart points={points} active={active} onActive={setScrubbed} />}

      {latest && (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
          {last > 0 && <>
            <span className="font-medium text-foreground">{points[active].date === summary.date ? 'Hoje' : points[active].label}</span>
            <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-sm bg-chart-1" aria-hidden />Tendência</span>
          </>}
          <span className="inline-flex items-center gap-1.5">
            <span className="size-2 rounded-full border-2 border-muted-foreground/70" aria-hidden />
            Balança {formatKg(latest.weightKg)} kg, {latest.weighedOn === summary.date ? 'hoje' : dayAndMonth(latest.weighedOn)}
          </span>
        </div>
      )}

      {(target || HEALTH_TABS.evolution) && (
        <div className="flex items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
          {target && <span>{target}</span>}
          {HEALTH_TABS.evolution && (
            <Button asChild size="sm" variant="ghost" className="ml-auto"><Link to={HEALTH_TABS.evolution}>Ver evolução<ArrowUpRight aria-hidden /></Link></Button>
          )}
        </div>
      )}
    </article>
  );
}
