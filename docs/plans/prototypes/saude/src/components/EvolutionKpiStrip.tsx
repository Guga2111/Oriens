import { motion } from "framer-motion";
import { cn } from "@/lib/utils";
import { fmt1, fmt2, fmtInt } from "../data/healthFixtures";
import { EWMA_HELP, HelpTip } from "./HelpTip";

interface EvolutionKpiStripProps {
  periodLabel: string;
  currentTrend: number;
  trendDelta: number;
  avgKcal: number;
  avgProt: number;
  loggedCount: number;
  totalPoints: number;
  avgVol: number;
  volGrowthPct: number;
  startWeight?: number;
  goalWeight?: number;
  isMobile: boolean;
}

/**
 * Faixa de 4 KPIs analíticos inspirada no BoardUI (stat-cards + radial progress)
 * e no MacroFactor / Bevel: leitura imediata do período + progresso da meta física.
 */
export function EvolutionKpiStrip({
  periodLabel,
  currentTrend,
  trendDelta,
  avgKcal,
  avgProt,
  loggedCount,
  totalPoints,
  avgVol,
  volGrowthPct,
  startWeight = 86.2,
  goalWeight = 76.0,
  isMobile,
}: EvolutionKpiStripProps) {
  // Vale para perder, ganhar e manter: o avanço é a parte do caminho já percorrida na direção da meta
  const path = goalWeight - startWeight;
  const moved = currentTrend - startWeight;
  const remainingKg = Math.abs(goalWeight - currentTrend);
  const keeping = Math.abs(path) < 0.1;
  const goalPct = keeping ? 100 : Math.min(100, Math.max(0, Math.round((moved / path) * 100)));

  const r = 16;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.04, goalPct / 100));

  const deltaLabel = `${trendDelta <= 0 ? "" : "+"}${fmt2(trendDelta)} kg`;

  const tileCls = cn(
    "flex flex-col justify-between gap-2 rounded-lg p-3.5",
    isMobile ? "bg-muted/40" : "border border-border bg-card",
  );

  return (
    <section
      data-tour="evolucao"
      aria-label={`Indicadores do período ${periodLabel}`}
      className={cn("grid gap-2.5", isMobile ? "grid-cols-2" : "grid-cols-4 gap-3.5")}
    >
      {/* 1. Tendência EWMA */}
      <div className={tileCls}>
        <div className="flex items-center justify-between gap-1.5">
          <span className="flex min-w-0 items-center gap-0.5 text-xs text-muted-foreground">
            <span className="truncate">{isMobile ? "Tendência" : "Tendência EWMA"}</span>
            <HelpTip term="EWMA">{EWMA_HELP}</HelpTip>
          </span>
          {!isMobile && (
            <span
              className={cn(
                "shrink-0 whitespace-nowrap rounded-full px-1.5 py-0.5 text-[11px] font-medium tabular-nums",
                trendDelta <= 0 ? "bg-positive/15 text-positive" : "bg-now/15 text-foreground",
              )}
            >
              {deltaLabel}
            </span>
          )}
        </div>
        <div>
          <div className="text-xl font-semibold tabular-nums tracking-tight text-foreground">
            {fmt2(currentTrend)}{" "}
            <span className="text-xs font-normal text-muted-foreground">kg</span>
          </div>
          <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            {isMobile ? `${deltaLabel} em ${periodLabel}` : `Janela ${periodLabel}`}
          </div>
        </div>
      </div>

      {/* 2. Média calórica válida */}
      <div className={tileCls}>
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs text-muted-foreground">{isMobile ? "Calorias" : "Média calórica"}</span>
          <span className="shrink-0 whitespace-nowrap text-[11px] tabular-nums text-muted-foreground">
            {loggedCount}/{totalPoints} dias
          </span>
        </div>
        <div>
          <div className="text-xl font-semibold tabular-nums tracking-tight text-foreground">
            {fmtInt(avgKcal)}{" "}
            <span className="text-xs font-normal text-muted-foreground">kcal</span>
          </div>
          <div className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            Proteína {Math.round(avgProt)} g/dia
          </div>
        </div>
      </div>

      {/* 3. Volume semanal */}
      <div className={tileCls}>
        <div className="flex items-center justify-between gap-1.5">
          <span className="truncate text-xs text-muted-foreground">Volume médio</span>
          <span className="shrink-0 whitespace-nowrap rounded-full bg-positive/15 px-1.5 py-0.5 text-[11px] font-medium tabular-nums text-positive">
            {volGrowthPct >= 0 ? "+" : ""}
            {volGrowthPct}%
          </span>
        </div>
        <div>
          <div className="text-xl font-semibold tabular-nums tracking-tight text-foreground">
            {fmt1(avgVol)}{" "}
            <span className="text-xs font-normal text-muted-foreground">t/sem</span>
          </div>
          <div className="mt-0.5 text-xs text-muted-foreground">Progressão de carga</div>
        </div>
      </div>

      {/* 4. Meta física com anel radial (BoardUI Radial / Meter) */}
      <div className={tileCls}>
        <div className="flex items-center justify-between gap-1.5">
          <span className="text-xs text-muted-foreground">Meta física</span>
          <span className="text-[11px] font-medium tabular-nums text-foreground">
            {fmt1(goalWeight)} kg
          </span>
        </div>
        <div className="flex items-center gap-2.5">
          <div className="relative flex size-10 shrink-0 items-center justify-center">
            <svg viewBox="0 0 40 40" className="size-full -rotate-90" role="img" aria-label={`Meta física ${goalPct}% concluída`}>
              <circle cx="20" cy="20" r={r} fill="none" stroke="hsl(var(--primary))" strokeOpacity={0.16} strokeWidth={4} />
              <motion.circle
                cx="20"
                cy="20"
                r={r}
                fill="none"
                stroke="hsl(var(--primary))"
                strokeWidth={4}
                strokeLinecap="round"
                strokeDasharray={circ}
                initial={false}
                animate={{ strokeDashoffset: offset }}
                transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}
              />
            </svg>
            <span className="pointer-events-none absolute text-[11px] font-semibold tabular-nums text-foreground">
              {goalPct}%
            </span>
          </div>
          <div className="min-w-0">
            <div className="truncate text-sm font-semibold tabular-nums text-foreground">
              {moved > 0.05 ? "+" : ""}{fmt1(Math.abs(moved) < 0.05 ? 0 : moved)} kg
            </div>
            <div className="truncate text-xs tabular-nums text-muted-foreground">
              {keeping ? "Manter o peso" : goalPct === 100 ? "Meta alcançada" : `Faltam ${fmt1(remainingKg)} kg`}
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
