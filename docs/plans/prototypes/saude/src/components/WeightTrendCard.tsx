import { useState, type KeyboardEvent, type PointerEvent } from "react";
import { ArrowUpRight, Scale } from "lucide-react";
import { CartesianGrid, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, XAxis, YAxis } from "recharts";
import { Button } from "@/components/ui/button";
import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";
import { fmt1, fmt2, fmtSigned2, type SummaryWindow } from "../data/healthFixtures";
import { niceTicks } from "../data/ticks";
import { TREND_HELP, HelpTip } from "./HelpTip";
import { useViewportModal } from "./ResponsiveModal";

interface WeightTrendCardProps {
  /** Período escolhido no cabeçalho do Resumo */
  period: SummaryWindow;
  goalKg?: number;
  onOpenWeigh: () => void;
  onOpenEvolution: () => void;
}

const AXIS_TICK = { fill: "hsl(var(--muted-foreground))", fontSize: 11 };
/** Medidas do desenho: também convertem o toque em dia */
const AXIS_W = 40;
const EDGE = 16;

/** Tendência do peso no período; passar o dedo ou usar as setas mostra cada pesagem */
export function WeightTrendCard({ period, goalKg = 76, onOpenWeigh, onOpenEvolution }: WeightTrendCardProps) {
  const { isMobile } = useViewportModal();
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);
  const { points, weeklyRate, trendDelta, range } = period;
  const lastIdx = points.length - 1;
  const activeIdx = scrubIdx ?? lastIdx;
  const active = points[activeIdx];
  const ticks = niceTicks(points.flatMap((p) => [p.trend, p.raw]), [0.5, 1, 2, 5], 5);
  const missing = Math.abs(goalKg - points[lastIdx].trend);

  const scrub = (e: PointerEvent<HTMLDivElement>) => {
    const box = e.currentTarget.getBoundingClientRect();
    const start = AXIS_W + EDGE;
    const ratio = (e.clientX - box.left - start) / Math.max(1, box.width - start - EDGE);
    setScrubIdx(Math.round(Math.min(1, Math.max(0, ratio)) * lastIdx));
  };

  const handleKeyDown = (e: KeyboardEvent) => {
    if (e.key === "Escape") return setScrubIdx(null);
    const next = { ArrowLeft: activeIdx - 1, ArrowRight: activeIdx + 1, Home: 0, End: lastIdx }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setScrubIdx(Math.min(lastIdx, Math.max(0, next)));
  };

  return (
    <article className="flex min-w-0 flex-col gap-4">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-0.5">
            <h2 className="text-sm font-semibold tracking-tight text-foreground">Tendência de peso</h2>
            <HelpTip term="tendência de peso">{TREND_HELP}</HelpTip>
          </div>
          <p className="mt-2 text-4xl font-semibold leading-none tabular-nums tracking-tight text-foreground">
            <NumberTicker value={active.trend} from={points[0].trend} format={fmt2} instant={scrubIdx !== null} />
            <span className="ml-1.5 text-base font-normal tracking-normal text-muted-foreground">kg</span>
          </p>
          <p className="mt-2 text-xs tabular-nums text-muted-foreground">
            <strong className="font-semibold text-foreground">{fmtSigned2(trendDelta)} kg</strong> em {range.replace("d", " dias")}
            {range !== "7d" && ` · ${fmtSigned2(weeklyRate)} kg/sem`}
          </p>
        </div>
        <Button size="sm" variant="outline" onClick={onOpenWeigh} className={cn("shrink-0", isMobile && "h-10")}>
          <Scale aria-hidden />
          Pesar
        </Button>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label={`Curva de tendência do peso, ${period.label}. Use as setas para ver cada pesagem.`}
        aria-valuemin={0}
        aria-valuemax={lastIdx}
        aria-valuenow={activeIdx}
        aria-valuetext={`${active.label}: tendência ${fmt2(active.trend)} kg, balança ${fmt1(active.raw)} kg`}
        onPointerDown={scrub}
        onPointerMove={scrub}
        // No toque o dia escolhido fica; se o gesto virou rolagem, volta para hoje
        onPointerLeave={(e) => e.pointerType === "mouse" && setScrubIdx(null)}
        onPointerCancel={() => setScrubIdx(null)}
        onKeyDown={handleKeyDown}
        className="h-52 cursor-crosshair touch-pan-y select-none rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
      >
        <div aria-hidden className="pointer-events-none size-full">
          <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
            <ComposedChart data={points} accessibilityLayer={false} margin={{ top: 8, right: 0, left: 0, bottom: 0 }}>
              <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
              <XAxis
                dataKey="label"
                scale="point"
                padding={{ left: EDGE, right: EDGE }}
                height={24}
                tick={AXIS_TICK}
                axisLine={false}
                tickLine={false}
                interval="preserveStartEnd"
                minTickGap={16}
              />
              <YAxis width={AXIS_W} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} interval={0} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => fmt1(Number(v))} />
              <ReferenceLine x={active.label} stroke="hsl(var(--foreground))" strokeOpacity={0.35} />
              <Scatter
                dataKey="raw"
                isAnimationActive={false}
                shape={({ cx, cy }: { cx?: number; cy?: number }) => (
                  <circle cx={cx} cy={cy} r={4} fill="hsl(var(--card))" stroke="hsl(var(--muted-foreground))" strokeOpacity={0.7} strokeWidth={1.5} />
                )}
              />
              <Line
                type="monotone"
                dataKey="trend"
                stroke="hsl(var(--chart-1))"
                strokeWidth={3}
                strokeLinecap="round"
                activeDot={false}
                isAnimationActive={false}
                dot={({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) =>
                  index === activeIdx ? (
                    <circle key={index} cx={cx} cy={cy} r={6} fill="hsl(var(--chart-1))" stroke="hsl(var(--card))" strokeWidth={2.5} />
                  ) : (
                    <g key={index} />
                  )
                }
              />
            </ComposedChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs tabular-nums text-muted-foreground">
        <span className="font-medium text-foreground">{scrubIdx === null ? "Hoje" : active.label}</span>
        <span className="inline-flex items-center gap-1.5">
          <span className="h-0.5 w-3 rounded-sm bg-chart-1" aria-hidden />
          Tendência
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="size-2 rounded-full border-2 border-muted-foreground/70" aria-hidden />
          Balança {fmt1(active.raw)} kg
        </span>
      </div>

      <div className="flex items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
        <span>
          Meta {fmt1(goalKg)} kg{missing >= 0.05 && ` · faltam ${fmt1(missing)} kg`}
        </span>
        <Button size="sm" variant="ghost" onClick={onOpenEvolution} className={cn(isMobile && "h-10")}>
          Ver evolução
          <ArrowUpRight aria-hidden />
        </Button>
      </div>
    </article>
  );
}
