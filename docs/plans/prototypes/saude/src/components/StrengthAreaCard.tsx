import { useState } from "react";
import {
  CartesianGrid,
  Line,
  LineChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { Badge } from "@/components/ui/badge";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { kgTicks } from "../data/ticks";
import { EXERCISE_PROGRESS, fmt1, progressDelta } from "../data/healthFixtures";

type ExKey = keyof typeof EXERCISE_PROGRESS;

const SHORT_NAMES: Record<ExKey, string> = {
  "supino-reto": "Supino",
  agachamento: "Agachamento",
  puxada: "Puxada",
  stiff: "Stiff",
};

function StrengthTooltip({
  active,
  payload,
  label,
}: {
  active?: boolean;
  payload?: { value?: number }[];
  label?: string;
}) {
  if (!active || !payload?.length || payload[0]?.value == null) return null;
  return (
    <div className="rounded-lg border border-border bg-popover px-2.5 py-2 text-xs text-popover-foreground shadow-lg">
      <div className="text-2xs text-muted-foreground">{label}</div>
      <div className="mt-0.5 font-semibold tabular-nums text-foreground">
        {fmt1(Number(payload[0].value))} kg{" "}
        <span className="font-normal text-muted-foreground">1RM est.</span>
      </div>
    </div>
  );
}

/** 1RM estimado ao longo do tempo; passar o dedo ou o cursor mostra cada data */
export function StrengthAreaCard({ framed = true }: { framed?: boolean }) {
  const [exKey, setExKey] = useState<ExKey>("supino-reto");
  const [hoverIdx, setHoverIdx] = useState<number | null>(null);

  const exProg = EXERCISE_PROGRESS[exKey];
  const ticks = kgTicks(exProg.data.map((point) => point.rm1));
  const firstPt = exProg.data[0];
  const lastPt = exProg.data[exProg.data.length - 1];
  const focused = hoverIdx !== null && exProg.data[hoverIdx] ? exProg.data[hoverIdx] : lastPt;

  return (
    <section
      aria-label="Progresso por exercício (1RM Epley)"
      className={cn(
        "flex flex-col gap-3",
        framed && "rounded-lg border border-border bg-card p-4",
      )}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">Força por exercício (1RM)</h2>
        <Badge variant="positive" className="tabular-nums">
          {progressDelta(exProg.data)} desde {firstPt.date}
        </Badge>
      </div>

      <ToggleGroup
        type="single"
        value={exKey}
        onValueChange={(key) => {
          if (!key) return;
          setExKey(key as ExKey);
          setHoverIdx(null);
        }}
        aria-label="Escolher exercício"
        className="relative justify-start gap-1.5 overflow-x-auto p-0.5"
      >
        <SlidingIndicator className="rounded-lg bg-secondary" />
        {(Object.keys(EXERCISE_PROGRESS) as ExKey[]).map((key) => (
          <ToggleGroupItem
            key={key}
            value={key}
            className="h-9 shrink-0 text-xs font-normal text-muted-foreground hover:text-foreground data-[state=on]:bg-secondary data-[state=on]:font-medium data-[state=on]:text-foreground data-[state=on]:hover:bg-secondary data-[state=on]:hover:text-foreground"
          >
            {SHORT_NAMES[key]}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>

      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <span className="text-2xl font-semibold tabular-nums tracking-tight text-foreground">
            {fmt1(focused.rm1)} kg
          </span>
          <span className="text-xs text-muted-foreground">
            1RM est. · {focused.date}
          </span>
        </div>
        <span className="text-xs text-muted-foreground">
          PR: <strong className="font-medium tabular-nums text-foreground">{exProg.best}</strong>
        </span>
      </div>

      <div className={cn("w-full", framed ? "min-h-[220px] flex-1 [contain:size]" : "h-[210px]")} aria-hidden>
        <ResponsiveContainer width="100%" height="100%" minWidth={1} minHeight={1}>
          <LineChart
            data={exProg.data}
            accessibilityLayer={false}
            margin={{ top: 10, right: 8, left: 0, bottom: 0 }}
            onMouseMove={(state) => {
              const idx = state?.activeTooltipIndex;
              if (typeof idx === "number") setHoverIdx(idx);
            }}
            onMouseLeave={() => setHoverIdx(null)}
          >
            <CartesianGrid strokeDasharray="3 4" stroke="hsl(var(--border))" vertical={false} />
            <XAxis
              dataKey="date"
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <YAxis
              width={38}
              ticks={ticks}
              domain={[ticks[0], ticks[ticks.length - 1]]}
              interval={0}
              tickFormatter={(v) => Number(v).toLocaleString("pt-BR")}
              tick={{ fill: "hsl(var(--muted-foreground))", fontSize: 11 }}
              axisLine={false}
              tickLine={false}
            />
            <Tooltip content={<StrengthTooltip />} />
            <Line
              type="monotone"
              dataKey="rm1"
              stroke="hsl(var(--chart-1))"
              strokeWidth={2.5}
              dot={{ r: 3.5, fill: "hsl(var(--chart-1))", stroke: "hsl(var(--card))", strokeWidth: 1.5 }}
              activeDot={{ r: 5.5, fill: "hsl(var(--chart-1))", stroke: "hsl(var(--card))", strokeWidth: 2 }}
              isAnimationActive={false}
            />
          </LineChart>
        </ResponsiveContainer>
      </div>

      <div className="grid grid-cols-3 divide-x divide-border/70 border-t border-border/70 pt-3">
        <div className="pr-3">
          <div className="text-xs text-muted-foreground">Início ({firstPt.date})</div>
          <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
            {fmt1(firstPt.rm1)} kg
          </div>
        </div>
        <div className="px-3">
          <div className="text-xs text-muted-foreground">Atual ({lastPt.date})</div>
          <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
            {fmt1(lastPt.rm1)} kg
          </div>
        </div>
        <div className="pl-3">
          <div className="text-xs text-muted-foreground">Ganho líquido</div>
          <div className="mt-0.5 text-sm font-semibold tabular-nums text-positive">
            +{fmt1(lastPt.rm1 - firstPt.rm1)} kg
          </div>
        </div>
      </div>
    </section>
  );
}
