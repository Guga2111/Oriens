import { useState, type ComponentProps, type ReactNode } from 'react';
import { Bar, CartesianGrid, ComposedChart, Line, ReferenceLine, Scatter, XAxis, YAxis } from 'recharts';
import { ChartScrubber } from '@/components/health/ChartScrubber';
import { EmptyResult } from '@/components/health/EmptyResult';
import { ChartContainer } from '@/components/ui/chart';
import { scrubProps } from '@/lib/chart-scrub';
import { chartDays, dayIn, describeChartDay, formatLoad, isAlone, isBlank, sessionNames, type ChartDay } from '@/lib/evolution';
import { dayAndMonth, formatChange, formatInt, formatKg, formatTrend, formatTyped, niceTicks } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { HealthEvolution } from '@/types/health';

const AXIS_WIDTH = 44;
const EDGE = 4;
const CONFIG = {};
/** With more days than this, each column is too thin to fill, and the bars keep a width that can be seen. */
const WIDE_DAYS = 31;
const THIN_BAR = 3;
type DotProps = { cx?: number; cy?: number; index?: number };
type BarShape = { x?: number; y?: number; width?: number; height?: number; index?: number };

interface LaneProps {
  title: string;
  /** Null says that nobody recorded it. */
  value: string | null;
  unit?: string;
  absent?: string;
  notes: ReactNode;
  days: ChartDay[];
  active: number;
  ticks: number[];
  formatTick: (value: number) => string;
  className: string;
  /** Only the last lane shows the dates. */
  dates?: boolean;
  main?: boolean;
  pointer: ComponentProps<'div'>;
  children: ReactNode;
}

/** One measure with its own scale: the value of the day and, beside it, the drawing on the same dates as the other lanes. */
function Lane({ title, value, unit, absent = 'Sem registro', notes, days, active, ticks, formatTick, className, dates = false, main = false, pointer, children }: LaneProps) {
  return (
    <div className="grid gap-2 border-t border-border py-4 first:border-t-0 first:pt-0 last:pb-0 md:grid-cols-[10rem_minmax(0,1fr)] md:items-center md:gap-4 desktop:grid-cols-[12rem_minmax(0,1fr)] desktop:gap-6">
      <div className="tabular-nums max-md:flex max-md:min-h-[3.25rem] max-md:items-end max-md:justify-between max-md:gap-x-3">
        <div className="min-w-0">
          <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
          <p className={cn('mt-1 whitespace-nowrap font-semibold leading-none tracking-tight', value === null ? 'text-base' : main ? 'text-3xl' : 'text-xl')}>
            {value ?? absent}
            {value !== null && unit && <span className="ml-1 text-sm font-normal tracking-normal text-muted-foreground">{unit}</span>}
          </p>
        </div>
        <div className="min-w-0 text-xs leading-relaxed text-muted-foreground max-md:text-right md:mt-2">{notes}</div>
      </div>
      <div {...pointer} className={cn('touch-pan-y select-none', className)}>
        <ChartContainer config={CONFIG} aria-hidden className="pointer-events-none aspect-auto size-full">
          <ComposedChart data={days} accessibilityLayer={false} margin={{ top: 8, right: EDGE, left: 0, bottom: dates ? 0 : 8 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
            <XAxis dataKey="date" scale="band" hide={!dates} height={24} axisLine={false} tickLine={false} interval="preserveStartEnd" minTickGap={24}
              fontSize={11} tickFormatter={date => dayAndMonth(String(date))} />
            <YAxis width={AXIS_WIDTH} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} interval={0} axisLine={false} tickLine={false} fontSize={11}
              tickFormatter={tick => formatTick(Number(tick))} />
            <ReferenceLine x={days[active].date} stroke="hsl(var(--foreground))" strokeOpacity={0.35} />
            {children}
          </ComposedChart>
        </ChartContainer>
      </div>
    </div>
  );
}

/** A dot on the day in focus, and a small one on a day with no neighbour, which no line would show. */
const dots = (values: (number | null)[], active: number, color: string) => function Dot({ cx, cy, index = 0 }: DotProps) {
  const visible = values[index] !== null && cx !== undefined && typeof cy === 'number' && Number.isFinite(cy);
  if (!visible || (index !== active && !isAlone(values, index))) return <g key={index} />;
  return <circle key={index} cx={cx} cy={cy} r={index === active ? 5 : 2.5} fill={color} stroke="hsl(var(--card))" strokeWidth={index === active ? 2 : 0} />;
};
const scaleDot = (many: boolean) => function ScaleDot({ cx, cy }: DotProps) {
  if (typeof cy !== 'number' || !Number.isFinite(cy)) return <g />;
  return <circle cx={cx} cy={cy} r={many ? 2 : 3.5} fill="hsl(var(--card))" stroke="hsl(var(--muted-foreground))" strokeOpacity={0.7} strokeWidth={many ? 1 : 1.5} />;
};
/** A workout without load still has a mark on the base line. */
const volumeBar = (days: ChartDay[], active: number) => function VolumeBar({ x = 0, y = 0, width = 0, height = 0, index = 0 }: BarShape) {
  if (days[index].volumeKg === null) return <g />;
  const shown = Math.max(2, height);
  return <rect x={x} y={y + height - shown} width={width} height={shown} rx={Math.min(3, width / 2)} fill="hsl(var(--chart-3))" fillOpacity={index === active ? 1 : 0.5} />;
};
const numbers = (values: (number | null)[]) => values.filter((value): value is number => value !== null);

function WeightLane({ days, active, changeKg, startDate, pointer }: { days: ChartDay[]; active: number; changeKg: number | null; startDate: string; pointer: ComponentProps<'div'> }) {
  const day = days[active];
  const trend = days.map(({ trendKg }) => trendKg);
  const known = numbers([...trend, ...days.map(({ weightKg }) => weightKg)]);
  return (
    <Lane days={days} active={active} pointer={pointer} main title="Peso" value={day.trendKg === null ? null : formatTrend(day.trendKg)} unit="kg"
      className="h-[150px] md:h-[190px]" ticks={niceTicks(known.length ? known : [60, 80], [0.5, 1, 2, 5, 10, 20], 5)} formatTick={formatKg}
      notes={<>
        {changeKg !== null && <span className="block">{formatChange(changeKg)} kg desde {dayAndMonth(startDate)}</span>}
        <span className="flex flex-wrap items-center gap-x-3 max-md:justify-end md:mt-1">
          <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full bg-chart-1" aria-hidden />Tendência</span>
          <span className="inline-flex items-center gap-1.5 whitespace-nowrap"><span className="size-2 rounded-full border-2 border-muted-foreground/70" aria-hidden />Balança {day.weightKg === null ? '—' : formatTyped(day.weightKg)}</span>
        </span>
      </>}>
      <Scatter dataKey="weightKg" isAnimationActive={false} shape={scaleDot(days.length > WIDE_DAYS * 2)} />
      <Line type="monotone" dataKey="trendKg" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={dots(trend, active, 'hsl(var(--chart-1))')} activeDot={false} isAnimationActive={false} />
    </Lane>
  );
}

function FoodLane({ days, active, pointer }: { days: ChartDay[]; active: number; pointer: ComponentProps<'div'> }) {
  const day = days[active];
  const kcal = days.map(value => value.kcal);
  const goal = days.map(({ goalKcal }) => goalKcal);
  const known = numbers([...kcal, ...goal]);
  return (
    <Lane days={days} active={active} pointer={pointer} title="Calorias por dia" value={day.kcal === null ? null : formatInt(day.kcal)} unit="kcal"
      className="h-[84px] md:h-24" ticks={niceTicks(known.length ? known : [0, 2000], [100, 200, 250, 500, 1000, 2000], 4)} formatTick={formatInt}
      notes={<>
        {day.kcal !== null && day.goalKcal !== null && <span className="block">{day.kcal === day.goalKcal ? 'Na meta' : `${formatInt(Math.abs(day.kcal - day.goalKcal))} kcal ${day.kcal < day.goalKcal ? 'abaixo' : 'acima'} da meta`}</span>}
        <span className="inline-flex items-center gap-1.5 md:mt-1"><span className="w-4 border-t-2 border-dotted border-muted-foreground" aria-hidden />{day.goalKcal === null ? 'Sem meta no dia' : `Meta ${formatInt(day.goalKcal)}`}</span>
      </>}>
      <Line type="step" dataKey="goalKcal" stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" strokeWidth={1.5} connectNulls={false}
        dot={dots(goal, -1, 'hsl(var(--muted-foreground))')} activeDot={false} isAnimationActive={false} />
      <Line type="linear" dataKey="kcal" stroke="hsl(var(--chart-4))" strokeWidth={2} connectNulls={false} dot={dots(kcal, active, 'hsl(var(--chart-4))')} activeDot={false} isAnimationActive={false} />
    </Lane>
  );
}

function VolumeLane({ days, active, pointer }: { days: ChartDay[]; active: number; pointer: ComponentProps<'div'> }) {
  const day = days[active];
  const ticks = niceTicks([0, ...numbers(days.map(({ volumeKg }) => volumeKg))], [50, 100, 200, 500, 1000, 2000, 5000, 10_000, 20_000, 50_000], 4);
  const inTons = ticks[ticks.length - 1] >= 1000;
  return (
    <Lane days={days} active={active} pointer={pointer} dates title="Volume de treino" value={day.volumeKg === null ? null : formatLoad(day.volumeKg)} absent="Sem treino"
      className="h-[108px] md:h-[120px]" ticks={ticks} formatTick={tick => (inTons ? `${formatTyped(tick / 1000).replace(',0', '')} t` : `${formatInt(tick)} kg`)}
      notes={day.sessions.length > 0 && <span className="line-clamp-2 break-words">{sessionNames(day.sessions)}</span>}>
      <Bar dataKey="volumeKg" {...(days.length > WIDE_DAYS ? { barSize: THIN_BAR } : { maxBarSize: 24 })} isAnimationActive={false} shape={volumeBar(days, active)} />
    </Lane>
  );
}

/**
 * The weight, the calories and the workouts in three lanes with the same dates. They are three units: one over the other,
 * their crossings would seem to mean something. The mouse, a finger or the arrows choose the same day in the three.
 */
export function EvolutionChart({ evolution }: { evolution: HealthEvolution }) {
  const [hovered, setHovered] = useState<number | null>(null);
  const [pinned, setPinned] = useState<number | null>(null);
  const days = chartDays(evolution);
  const last = days.length - 1;
  const active = Math.min(last, hovered ?? pinned ?? last);
  const day = days[active];
  const pointer: ComponentProps<'div'> = {
    ...scrubProps({ count: days.length, start: AXIS_WIDTH, end: EDGE, bands: true }, setHovered),
    onClick: () => setPinned(active === pinned ? null : active),
  };
  const choose = (index: number | null) => { setHovered(null); setPinned(index); };
  const lane = { days, active, pointer };

  return (
    <section aria-label="Peso, calorias e treino no período" className="flex flex-col gap-4 md:rounded-lg md:border md:border-border md:bg-card md:p-5">
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Peso, calorias e treino</h2>
        {!isBlank(evolution) && <span className="text-xs font-medium tabular-nums">{active === last && 'Hoje · '}{dayIn(day.date, evolution.endDate)}</span>}
      </div>
      {isBlank(evolution) ? <EmptyResult title="Nada registrado neste período" description="Pesagens, refeições marcadas e treinos concluídos aparecem aqui, no mesmo calendário." /> : (
        <ChartScrubber label="Dia mostrado no gráfico. Use as setas para mudar." valueText={describeChartDay(day)} count={days.length} active={active} onActive={choose} className="cursor-crosshair">
          <WeightLane {...lane} changeKg={evolution.weight.changeKg} startDate={evolution.startDate} />
          <FoodLane {...lane} />
          <VolumeLane {...lane} />
        </ChartScrubber>
      )}
    </section>
  );
}
