import { useState, type KeyboardEvent, type ReactNode } from "react";
import { Area, Bar, CartesianGrid, Cell, ComposedChart, Line, ReferenceLine, ResponsiveContainer, Scatter, Tooltip, XAxis, YAxis } from "recharts";
import { cn } from "@/lib/utils";
import { fmt1, fmt2, fmtInt } from "../data/healthFixtures";

export interface EvoPoint {
  label: string;
  trend: number;
  raw: number;
  kcal: number | null;
  prot: number | null;
  vol: number;
}

interface MasterCrossChartProps {
  points: EvoPoint[];
  goalKcal: number;
  isMobile: boolean;
}

const AXIS_TICK = { fill: "hsl(var(--muted-foreground))", fontSize: 11 };
const signed = (n: number, format: (v: number) => string) => `${n > 0 ? "+" : n < 0 ? "−" : ""}${format(Math.abs(n))}`;

/** Marcas redondas que cobrem os valores, com no máximo `max` linhas */
function niceTicks(values: number[], steps: number[], max: number) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const range = (step: number) => {
    const from = Math.floor(lo / step);
    const to = Math.max(from + 1, Math.ceil(hi / step));
    return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
  };
  return range(steps.find((s) => range(s).length <= max) ?? steps[steps.length - 1]);
}

interface LaneProps {
  title: string;
  value: ReactNode;
  unit?: string;
  notes: ReactNode;
  points: EvoPoint[];
  focusIdx: number;
  ticks: number[];
  formatTick: (v: number) => string;
  height: number;
  /** Só a última faixa mostra as datas */
  showDates?: boolean;
  isMobile: boolean;
  main?: boolean;
  onHover: (idx: number | null) => void;
  onPin: (idx: number) => void;
  children: ReactNode;
}

/** Uma medida, uma escala: valor à esquerda e desenho à direita, no mesmo eixo de datas das outras faixas */
function Lane({ title, value, unit, notes, points, focusIdx, ticks, formatTick, height, showDates, isMobile, main, onHover, onPin, children }: LaneProps) {
  return (
    <div className={cn("grid border-t border-border first:border-t-0", isMobile ? "gap-2 py-4 first:pt-0 last:pb-0" : "grid-cols-[12rem_minmax(0,1fr)] items-center gap-6 py-4 first:pt-0 last:pb-0")}>
      <div className={cn("tabular-nums", isMobile && "flex flex-wrap items-end justify-between gap-x-3")}>
        <div>
          <h3 className="text-xs font-medium text-muted-foreground">{title}</h3>
          <p className={cn("mt-1 font-semibold leading-none tracking-tight", main ? "text-3xl" : "text-xl")}>
            {value}
            {unit && <span className="ml-1 text-sm font-normal tracking-normal text-muted-foreground">{unit}</span>}
          </p>
        </div>
        <div className={cn("text-xs leading-relaxed text-muted-foreground", isMobile ? "text-right" : "mt-2")}>{notes}</div>
      </div>
      <div style={{ height: height + (showDates ? 24 : 0) }}>
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <ComposedChart
            data={points}
            accessibilityLayer={false}
            margin={{ top: 8, right: 4, left: 0, bottom: showDates ? 0 : 8 }}
            onMouseMove={(state) => typeof state?.activeTooltipIndex === "number" && onHover(state.activeTooltipIndex)}
            onMouseLeave={() => onHover(null)}
            onClick={(state) => typeof state?.activeTooltipIndex === "number" && onPin(state.activeTooltipIndex)}
          >
            <CartesianGrid stroke="hsl(var(--border))" strokeOpacity={0.6} vertical={false} />
            {/* "band" põe as linhas nas mesmas colunas das barras; na faixa das barras o automático já é esse e centraliza as datas */}
            <XAxis dataKey="label" scale={showDates ? "auto" : "band"} hide={!showDates} height={24} tick={AXIS_TICK} axisLine={false} tickLine={false} interval="preserveStartEnd" />
            <YAxis width={44} domain={[ticks[0], ticks[ticks.length - 1]]} ticks={ticks} interval={0} tick={AXIS_TICK} axisLine={false} tickLine={false} tickFormatter={(v) => formatTick(Number(v))} />
            <Tooltip cursor={false} content={() => null} />
            <ReferenceLine x={points[focusIdx].label} stroke="hsl(var(--foreground))" strokeOpacity={0.35} />
            {children}
          </ComposedChart>
        </ResponsiveContainer>
      </div>
    </div>
  );
}

/** Ponto só no dia em foco, para a linha ficar limpa */
const focusDot = (focusIdx: number, color: string) =>
  function FocusDot({ cx, cy, index }: { cx?: number; cy?: number; index?: number }) {
    return index === focusIdx && cx !== undefined && cy != null ? (
      <circle key={index} cx={cx} cy={cy} r={5} fill={color} stroke="hsl(var(--card))" strokeWidth={2} />
    ) : (
      <g key={index} />
    );
  };

/**
 * Peso, calorias e volume em três faixas com o mesmo eixo de datas. São três unidades diferentes: sobrepostas,
 * os cruzamentos entre elas pareciam ter um sentido que não têm. Passar o mouse, tocar ou usar as setas escolhe
 * o mesmo dia nas três.
 */
export function MasterCrossChart({ points, goalKcal, isMobile }: MasterCrossChartProps) {
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);
  const [pinnedIdx, setPinnedIdx] = useState<number | null>(null);
  const lastIdx = points.length - 1;
  const focusIdx = Math.min(lastIdx, hoverIdx ?? pinnedIdx ?? lastIdx);
  const focused = points[focusIdx];
  const first = points[0];
  const last = points[lastIdx];

  const kcals = points.flatMap((p) => (p.kcal === null ? [] : [p.kcal]));
  const weightTicks = niceTicks(points.flatMap((p) => [p.trend, p.raw]), [0.5, 1, 2, 5], 5);
  const kcalTicks = niceTicks([...kcals, goalKcal], [100, 200, 250, 500, 1000], 4);
  const volTicks = niceTicks([0, ...points.map((p) => p.vol)], [5, 10, 20, 50], 4);
  const kcalText = focused.kcal === null ? "sem registro" : `${fmtInt(focused.kcal)} kcal`;

  const handleKeyDown = (e: KeyboardEvent) => {
    const next = { ArrowLeft: focusIdx - 1, ArrowRight: focusIdx + 1, Home: 0, End: lastIdx }[e.key];
    if (next === undefined) return;
    e.preventDefault();
    setHoverIdx(null);
    setPinnedIdx(Math.min(lastIdx, Math.max(0, next)));
  };

  const lane = {
    points,
    focusIdx,
    isMobile,
    onHover: setHoverIdx,
    onPin: (idx: number) => {
      setHoverIdx(null);
      setPinnedIdx(idx === pinnedIdx ? null : idx);
    },
  };

  return (
    <section aria-label="Peso, calorias e treino no período" className={cn("flex flex-col gap-4", !isMobile && "rounded-lg border border-border bg-card p-5")}>
      <div className="flex items-baseline justify-between gap-3">
        <h2 className="text-sm font-semibold">Peso, calorias e treino</h2>
        <span className="text-xs font-medium tabular-nums">{focusIdx === lastIdx ? `Atual · ${focused.label}` : focused.label}</span>
      </div>

      <div
        role="slider"
        tabIndex={0}
        aria-label="Dia mostrado no gráfico. Use as setas para mudar."
        aria-valuemin={0}
        aria-valuemax={lastIdx}
        aria-valuenow={focusIdx}
        aria-valuetext={`${focused.label}: tendência ${fmt2(focused.trend)} kg, balança ${fmt1(focused.raw)} kg, ${kcalText}, volume ${fmt1(focused.vol)} t`}
        onKeyDown={handleKeyDown}
        className="cursor-crosshair rounded-md focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-4 focus-visible:ring-offset-card"
      >
        <Lane
          {...lane}
          main
          title="Peso"
          value={fmt2(focused.trend)}
          unit="kg"
          notes={
            <>
              <span className="block">{signed(last.trend - first.trend, fmt2)} kg desde {first.label}</span>
              <span className={cn("flex items-center gap-3 whitespace-nowrap", isMobile ? "justify-end" : "mt-1")}>
                <span className="inline-flex items-center gap-1.5"><span className="h-0.5 w-3 rounded-full bg-chart-1" aria-hidden />Tendência</span>
                <span className="inline-flex items-center gap-1.5"><span className="size-2 rounded-full border-2 border-muted-foreground/70" aria-hidden />Balança {fmt1(focused.raw)}</span>
              </span>
            </>
          }
          ticks={weightTicks}
          formatTick={fmt1}
          height={isMobile ? 150 : 190}
        >
          <defs>
            <linearGradient id="evo-weight" x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity={0.18} />
              <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity={0} />
            </linearGradient>
          </defs>
          <Area type="monotone" dataKey="trend" baseValue={weightTicks[0]} stroke="none" fill="url(#evo-weight)" activeDot={false} isAnimationActive={false} />
          <Scatter dataKey="raw" isAnimationActive={false} shape={({ cx, cy }: { cx?: number; cy?: number }) => <circle cx={cx} cy={cy} r={3.5} fill="hsl(var(--card))" stroke="hsl(var(--muted-foreground))" strokeOpacity={0.7} strokeWidth={1.5} />} />
          <Line type="monotone" dataKey="trend" stroke="hsl(var(--chart-1))" strokeWidth={2.5} dot={focusDot(focusIdx, "hsl(var(--chart-1))")} activeDot={false} isAnimationActive={false} />
        </Lane>

        <Lane
          {...lane}
          title="Calorias por dia"
          value={focused.kcal === null ? "—" : fmtInt(focused.kcal)}
          unit={focused.kcal === null ? undefined : "kcal"}
          notes={
            <>
              <span className="block">{focused.kcal === null ? "Sem registro" : `${signed(focused.kcal - goalKcal, fmtInt)} kcal da meta`}</span>
              <span className={cn("inline-flex items-center gap-1.5", !isMobile && "mt-1")}><span className="w-4 border-t-2 border-dotted border-muted-foreground" aria-hidden />Meta {fmtInt(goalKcal)}</span>
            </>
          }
          ticks={kcalTicks}
          formatTick={fmtInt}
          height={isMobile ? 84 : 96}
        >
          <ReferenceLine y={goalKcal} stroke="hsl(var(--muted-foreground))" strokeDasharray="4 4" strokeWidth={1.5} />
          <Line type="monotone" dataKey="kcal" stroke="hsl(var(--chart-4))" strokeWidth={2} connectNulls={false} dot={focusDot(focusIdx, "hsl(var(--chart-4))")} activeDot={false} isAnimationActive={false} />
        </Lane>

        <Lane
          {...lane}
          title="Volume de treino"
          value={fmt1(focused.vol)}
          unit="t"
          notes={<span className="block">{signed(last.vol - first.vol, fmt1)} t desde {first.label}</span>}
          ticks={volTicks}
          formatTick={fmtInt}
          height={isMobile ? 84 : 96}
          showDates
        >
          <Bar dataKey="vol" radius={[4, 4, 0, 0]} maxBarSize={24} isAnimationActive={false}>
            {points.map((p, i) => (
              <Cell key={p.label} fill="hsl(var(--chart-3))" fillOpacity={i === focusIdx ? 1 : 0.45} />
            ))}
          </Bar>
        </Lane>
      </div>
    </section>
  );
}
