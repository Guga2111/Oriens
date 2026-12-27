import { useId, useState } from "react";
import { ArrowUpRight, Scale } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { fmt1, fmt2, fmtSigned2, type SummaryWindow } from "../data/healthFixtures";
import { EWMA_HELP, HelpTip } from "./HelpTip";

interface WeightTrendCardProps {
  /** Período escolhido no cabeçalho do Resumo */
  period: SummaryWindow;
  goalKg?: number;
  onOpenWeigh: () => void;
  onOpenEvolution: () => void;
}

/**
 * Inspirado no "KPI Card" (Ingot UI / 21st.dev) + "KPI Tile" scrubbable sparkline
 * + "Sparkline Stats Block" (shadcn.io), refinado pelo Unslop/Impeccable:
 * - Zero caixas aninhadas (sparkline direto sobre a superfície do card).
 * - Todos os rótulos >= 12px (respeitando piso de legibilidade em alta DPI).
 * - Scrub interativo por ponteiro e teclado (ArrowLeft/ArrowRight) sobre a janela escolhida.
 */
export function WeightTrendCard({
  period,
  goalKg = 76,
  onOpenWeigh,
  onOpenEvolution,
}: WeightTrendCardProps) {
  const gradId = useId();
  const [scrubIdx, setScrubIdx] = useState<number | null>(null);

  const { points, weeklyRate, trendDelta, range } = period;

  const missing = goalKg - points[points.length - 1].trend;
  const towardGoal = Math.abs(missing) < 0.5 || missing * weeklyRate >= 0;

  const activeIdx = scrubIdx ?? points.length - 1;
  const active = points[activeIdx];

  // Geometria SVG determinística (zero-axis sparkline)
  const W = 240;
  const H = 56;
  const padX = 6;
  const padY = 8;
  const allVals = points.flatMap((p) => [p.trend, p.raw]);
  const minV = Math.min(...allVals) - 0.15;
  const maxV = Math.max(...allVals) + 0.15;
  const span = Math.max(0.2, maxV - minV);

  const xOf = (i: number) =>
    padX + (i / Math.max(1, points.length - 1)) * (W - padX * 2);
  const yOf = (v: number) => H - padY - ((v - minV) / span) * (H - padY * 2);

  const coords = points.map((p, i) => ({ x: xOf(i), y: yOf(p.trend), rawY: yOf(p.raw) }));
  const linePath = coords.reduce((acc, pt, i) => {
    if (i === 0) return `M ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
    const prev = coords[i - 1];
    const cx = ((prev.x + pt.x) / 2).toFixed(1);
    return `${acc} C ${cx} ${prev.y.toFixed(1)}, ${cx} ${pt.y.toFixed(1)}, ${pt.x.toFixed(1)} ${pt.y.toFixed(1)}`;
  }, "");
  const areaPath = `${linePath} L ${coords[coords.length - 1].x.toFixed(1)} ${H} L ${coords[0].x.toFixed(1)} ${H} Z`;

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const rel = Math.max(0, Math.min(1, (e.clientX - rect.left) / Math.max(1, rect.width)));
    const idx = Math.round(rel * (points.length - 1));
    setScrubIdx(idx);
  };

  const handleKeyDown = (e: React.KeyboardEvent<SVGSVGElement>) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setScrubIdx((cur) => Math.max(0, (cur ?? points.length - 1) - 1));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setScrubIdx((cur) => Math.min(points.length - 1, (cur ?? points.length - 1) + 1));
    } else if (e.key === "Escape") {
      setScrubIdx(null);
    }
  };

  const activeCoord = coords[activeIdx];
  const rawDiff = active.raw - active.trend;

  return (
    <article className="flex min-w-0 flex-col justify-between gap-3">
      {/* Topo: título compacto + taxa semanal (ou data sob o cursor) */}
      <div className="flex flex-col gap-1">
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-0.5">
            <h2 className="whitespace-nowrap text-sm font-semibold tracking-tight text-foreground">Peso EWMA</h2>
            <HelpTip term="EWMA">{EWMA_HELP}</HelpTip>
          </div>
          <Badge variant={towardGoal ? "positive" : "warning"} className="shrink-0 whitespace-nowrap tabular-nums">
            {scrubIdx !== null
              ? active.label
              : `${fmtSigned2(weeklyRate)} kg/sem`}
          </Badge>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
          <span className="whitespace-nowrap text-2xl font-semibold tabular-nums leading-none tracking-tight text-foreground">
            {fmt2(active.trend)}{" "}
            <span className="text-sm font-normal text-muted-foreground">kg</span>
          </span>
          <span className="whitespace-nowrap text-xs tabular-nums text-muted-foreground">
            balança <strong className="font-medium text-foreground">{fmt1(active.raw)} kg</strong>
          </span>
        </div>
      </div>

      {/* Sparkline interativo direto na superfície do canvas */}
      <div className="flex flex-col gap-1 py-1">
        <div className="flex items-center justify-between gap-2 text-xs text-muted-foreground">
          <span className="whitespace-nowrap tabular-nums">
            {fmtSigned2(trendDelta)} kg em {range}
          </span>
          <span className="whitespace-nowrap tabular-nums">
            {scrubIdx !== null
              ? `Balança ${fmtSigned2(rawDiff)} kg`
              : `Meta ${fmt1(goalKg)} kg`}
          </span>
        </div>

        <svg
          viewBox={`0 0 ${W} ${H}`}
          className="h-12 w-full cursor-crosshair select-none overflow-visible focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          role="slider"
          tabIndex={0}
          aria-label={`Curva de tendência EWMA, ${period.label}. Use setas esquerda e direita para inspecionar.`}
          aria-valuemin={0}
          aria-valuemax={points.length - 1}
          aria-valuenow={activeIdx}
          aria-valuetext={`${active.label}: tendência ${fmt2(active.trend)} kg, balança ${fmt1(active.raw)} kg`}
          onPointerMove={handlePointerMove}
          onPointerLeave={() => setScrubIdx(null)}
          onKeyDown={handleKeyDown}
        >
          <defs>
            <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--chart-1))" stopOpacity="0.22" />
              <stop offset="100%" stopColor="hsl(var(--chart-1))" stopOpacity="0.01" />
            </linearGradient>
          </defs>

          <path d={areaPath} fill={`url(#${gradId})`} />

          {coords.map((pt, i) => (
            <circle
              key={points[i].label}
              cx={pt.x}
              cy={pt.rawY}
              r={i === activeIdx ? 2.8 : 2}
              fill="hsl(var(--muted-foreground))"
              fillOpacity={i === activeIdx ? 0.85 : 0.45}
            />
          ))}

          <line
            x1={activeCoord.x}
            y1={4}
            x2={activeCoord.x}
            y2={H - 2}
            stroke="hsl(var(--border))"
            strokeWidth={1}
            strokeDasharray="2 2"
          />

          <path
            d={linePath}
            fill="none"
            stroke="hsl(var(--chart-1))"
            strokeWidth={2}
            strokeLinecap="round"
          />

          <circle
            cx={activeCoord.x}
            cy={activeCoord.y}
            r={3.5}
            fill="hsl(var(--chart-1))"
            stroke="hsl(var(--card))"
            strokeWidth={1.75}
          />
        </svg>
      </div>

      {/* Rodapé de ação limpa */}
      <div className="flex items-center justify-between gap-2">
        <Button size="sm" variant="outline" onClick={onOpenWeigh}>
          <Scale aria-hidden />+ Pesar
        </Button>
        <Button size="sm" variant="ghost" onClick={onOpenEvolution}>
          Ver curva
          <ArrowUpRight aria-hidden className="size-3.5" />
        </Button>
      </div>
    </article>
  );
}
