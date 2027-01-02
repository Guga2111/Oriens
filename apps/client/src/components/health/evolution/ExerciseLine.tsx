import { CartesianGrid, Line, LineChart, ReferenceLine, XAxis, YAxis } from 'recharts';
import { ChartScrubber } from '@/components/health/ChartScrubber';
import { ChartContainer } from '@/components/ui/chart';
import { scrubProps } from '@/lib/chart-scrub';
import { dayIn, type ProgressSession } from '@/lib/evolution';
import { dayAndMonth, niceTicks } from '@/lib/health';
import { formatWeight } from '@/lib/workout';
import { cn } from '@/lib/utils';

const AXIS_WIDTH = 38;
const EDGE = 16;
const CONFIG = { value: { color: 'hsl(var(--chart-1))' } };
type DotProps = { cx?: number; cy?: number; index?: number };

/** One number of an exercise, workout by workout. A filled dot is a workout with a record. */
export function ExerciseLine({ label, sessions, endDate, valueOf, steps, describe, active, onActive, className }: {
  label: string; sessions: ProgressSession[]; endDate: string;
  valueOf: (session: ProgressSession) => number;
  steps: number[];
  /** The value in words, without its date. */
  describe: (session: ProgressSession) => string;
  active: number; onActive: (index: number | null) => void; className?: string;
}) {
  const points = sessions.map((session, index) => ({ index, value: valueOf(session) }));
  const ticks = niceTicks(points.map(({ value }) => value), steps, 5);
  const session = sessions[active];
  return (
    <ChartScrubber
      label={label}
      valueText={`${dayIn(session.date, endDate)}: ${describe(session)}${session.isRecord ? ', com recorde' : ''}`}
      count={sessions.length} active={active} onActive={onActive}
      {...scrubProps({ count: sessions.length, start: AXIS_WIDTH + EDGE, end: EDGE }, onActive)}
      className={cn('w-full cursor-crosshair touch-pan-y select-none', className)}
    >
      <ChartContainer config={CONFIG} aria-hidden className="pointer-events-none aspect-auto size-full">
        <LineChart data={points} accessibilityLayer={false} margin={{ top: 10, right: 0, left: 0, bottom: 0 }}>
          <CartesianGrid strokeDasharray="3 4" stroke="hsl(var(--border))" vertical={false} />
          <XAxis dataKey="index" scale="point" padding={{ left: EDGE, right: EDGE }} axisLine={false} tickLine={false} fontSize={11} interval="preserveStartEnd"
            minTickGap={16} tickFormatter={index => dayAndMonth(sessions[Number(index)].date)} />
          <YAxis width={AXIS_WIDTH} ticks={ticks} domain={[ticks[0], ticks[ticks.length - 1]]} interval={0} axisLine={false} tickLine={false} fontSize={11}
            tickFormatter={tick => formatWeight(Number(tick))} />
          <ReferenceLine x={active} stroke="hsl(var(--foreground))" strokeOpacity={0.25} />
          <Line type="monotone" dataKey="value" stroke="var(--color-value)" strokeWidth={2.5} activeDot={false} isAnimationActive={false}
            dot={({ cx, cy, index = 0 }: DotProps) => (
              <circle key={index} cx={cx} cy={cy} r={index === active ? 5.5 : 3.5} stroke="var(--color-value)" strokeWidth={index === active ? 2.5 : 1.5}
                fill={sessions[index]?.isRecord ? 'var(--color-value)' : 'hsl(var(--card))'} />
            )} />
        </LineChart>
      </ChartContainer>
    </ChartScrubber>
  );
}

/** What the filled dot means, where there is one. */
export function RecordLegend({ sessions }: { sessions: ProgressSession[] }) {
  if (!sessions.some(({ isRecord }) => isRecord)) return null;
  return <span className="inline-flex items-center gap-1.5 text-2xs text-muted-foreground"><span className="size-2 rounded-full bg-chart-1" aria-hidden />Treino com recorde</span>;
}
