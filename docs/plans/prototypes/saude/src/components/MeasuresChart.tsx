import { CartesianGrid, ComposedChart, Line, ResponsiveContainer, XAxis, YAxis } from "recharts";
import { dayText, daysBefore, MEASURES, SAMPLE_TREND, timeOf, type MeasureKey, type MeasureLog } from "../data/bodyLog";
import { fmt1, TODAY } from "../data/healthFixtures";
import { niceTicks } from "../data/ticks";

const AXIS_TICK = { fill: "hsl(var(--muted-foreground))", fontSize: 11 };
type Point = { time: number; value: number };

interface LaneProps {
  title: string;
  points: Point[];
  domain: [number, number];
  color: string;
  height: number;
  /** Ponto só no dia medido; a tendência do peso é contínua */
  dots?: boolean;
  dates?: boolean;
}

function Lane({ title, points, domain, color, height, dots, dates }: LaneProps) {
  const ticks = niceTicks(points.map((p) => p.value), [0.5, 1, 2, 5, 10], 4);
  const [from, to] = domain;
  return (
    <div className="border-t border-border py-3 first:border-t-0 first:pt-0 last:pb-0">
      <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
      <div style={{ height: height + (dates ? 24 : 0) }} className="mt-1" aria-hidden>
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <ComposedChart data={points} accessibilityLayer={false} margin={{ top: 8, right: 24, left: 0, bottom: dates ? 0 : 8 }}>
            <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
            <XAxis
              type="number"
              dataKey="time"
              domain={domain}
              ticks={[from, (from + to) / 2, to]}
              hide={!dates}
              height={24}
              tick={AXIS_TICK}
              axisLine={false}
              tickLine={false}
              interval={0}
              tickFormatter={(time) => dayText(new Date(Number(time)).toISOString().slice(0, 10))}
            />
            <YAxis width={44} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} interval={0} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => fmt1(Number(v))} />
            <Line type="linear" dataKey="value" stroke={color} strokeWidth={2.5} dot={dots ? { r: 4, fill: color, stroke: "hsl(var(--card))", strokeWidth: 2 } : false} activeDot={false} isAnimationActive={false} />
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** A medida e a tendência do peso em faixas separadas, no mesmo eixo de datas. Os valores em texto estão na lista */
export function MeasuresChart({ logs, measure, days, shift, isMobile }: { logs: MeasureLog[]; measure: MeasureKey; days: number; shift: number; isMobile: boolean }) {
  const start = daysBefore(days);
  const domain: [number, number] = [timeOf(start), timeOf(TODAY)];
  const points = logs.flatMap<Point>((log) => {
    const value = log[measure];
    return value === undefined || log.date < start ? [] : [{ time: timeOf(log.date), value }];
  });
  const weight = SAMPLE_TREND.filter((p) => p.date >= start).map((p) => ({ time: timeOf(p.date), value: p.kg + shift }));
  const { label } = MEASURES[measure];
  if (!points.length) {
    return <p role="status" className="py-4 text-center text-xs text-muted-foreground">{label} sem medição neste período.</p>;
  }
  points.sort((a, b) => a.time - b.time);
  return (
    <figure aria-label={`${label} e peso nos últimos ${days} dias`}>
      <Lane title={`${label} (cm)`} points={points} domain={domain} color="hsl(var(--chart-3))" height={isMobile ? 120 : 140} dots />
      <Lane title="Tendência do peso (kg)" points={weight} domain={domain} color="hsl(var(--chart-1))" height={isMobile ? 90 : 100} dates />
    </figure>
  );
}
