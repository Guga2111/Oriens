import { useMemo, useState } from "react";
import { Ruler, Scale, X } from "lucide-react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import type { HealthProfile } from "../data/healthProfile";
import { EvolutionKpiStrip } from "../components/EvolutionKpiStrip";
import { MasterCrossChart, type EvoPoint } from "../components/MasterCrossChart";
import { ExerciseLoadCard } from "../components/ExerciseLoadCard";
import { StrengthAreaCard } from "../components/StrengthAreaCard";
import { WorkoutHeatmapCard } from "../components/WorkoutHeatmapCard";
import {
  EVO_SERIES,
  fmt1,
  fmt2,
  type EvoPeriod,
  type WeightLog,
} from "../data/healthFixtures";

interface EvolucaoViewProps {
  isMobile: boolean;
  showSlices: boolean;
  weights: WeightLog[];
  sampleShift: number;
  profile: HealthProfile | null;
  goalKcal: number;
  onEditGoals: () => void;
  onOpenWeigh: () => void;
  onDeleteWeight: (id: string) => void;
}

type MobileLens = "strength" | "load" | "rhythm" | "weights";

const MOBILE_LENSES: { id: MobileLens; label: string }[] = [
  { id: "strength", label: "Força" },
  { id: "load", label: "Carga" },
  { id: "rhythm", label: "Ritmo" },
  { id: "weights", label: "Pesagens" },
];

const PERIOD_LOGGED_DAYS: Record<EvoPeriod, { logged: number; total: number }> = {
  "14d": { logged: 13, total: 14 },
  "30d": { logged: 26, total: 30 },
  "90d": { logged: 78, total: 90 },
  "6m": { logged: 154, total: 180 },
  "1a": { logged: 307, total: 365 },
};

const BODY_MEASURES = [
  ["Cintura", "82,5 cm", "-1,5 cm (30d)"],
  ["Braço direito", "38,4 cm", "+0,3 cm (30d)"],
  ["Peitoral", "103,0 cm", "+0,5 cm (30d)"],
  ["Coxa", "59,2 cm", "+0,4 cm (30d)"],
] as const;

export function EvolucaoView({
  isMobile,
  showSlices,
  weights,
  sampleShift,
  profile,
  goalKcal,
  onEditGoals,
  onOpenWeigh,
  onDeleteWeight,
}: EvolucaoViewProps) {
  const [period, setPeriod] = useState<EvoPeriod>("30d");
  const [mobileLens, setMobileLens] = useState<MobileLens>("strength");

  const data = useMemo(
    () => ({ points: EVO_SERIES[period].points.map((pt) => ({ ...pt, trend: pt.trend + sampleShift, raw: pt.raw + sampleShift })) }),
    [period, sampleShift],
  );
  const goalKg = profile?.targetKg ?? 76;
  const paceText = !profile
    ? " · ritmo -0,25 kg/sem"
    : profile.goal === "keep"
      ? " · manter o peso"
      : ` · ritmo ${profile.goal === "gain" ? "+" : "-"}${profile.weeklyKg.toLocaleString("pt-BR")} kg/sem`;
  const latestWeight = weights[0];

  // Mantém o ponto mais recente sincronizado com "+ Pesar"
  const livePoints = useMemo<EvoPoint[]>(() => {
    if (!latestWeight || data.points.length === 0) return data.points;
    return data.points.map((pt, idx) =>
      idx === data.points.length - 1
        ? { ...pt, trend: latestWeight.trend, raw: latestWeight.raw }
        : pt,
    );
  }, [data.points, latestWeight]);

  const firstPt = livePoints[0];
  const lastPt = livePoints[livePoints.length - 1];
  const trendDelta = lastPt.trend - firstPt.trend;

  const loggedKcalPts = livePoints.filter(
    (p): p is EvoPoint & { kcal: number } => p.kcal !== null,
  );
  const avgKcal = loggedKcalPts.length
    ? loggedKcalPts.reduce((sum, p) => sum + p.kcal, 0) / loggedKcalPts.length
    : 0;

  const loggedProtPts = livePoints.filter(
    (p): p is EvoPoint & { prot: number } => p.prot !== null,
  );
  const avgProt = loggedProtPts.length
    ? loggedProtPts.reduce((sum, p) => sum + p.prot, 0) / loggedProtPts.length
    : 0;

  const avgVol = livePoints.reduce((sum, p) => sum + p.vol, 0) / Math.max(1, livePoints.length);
  const volGrowthPct = Math.round(((lastPt.vol - firstPt.vol) / Math.max(0.1, firstPt.vol)) * 100);

  const renderBodyMeasures = (framed: boolean) => (
    <section
      aria-label="Medidas corporais"
      className={cn(
        "flex flex-col gap-3",
        framed && "rounded-lg border border-border bg-card p-4",
      )}
    >
      <div className="flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 text-sm font-semibold text-foreground">
          <Ruler className="size-4 text-primary" aria-hidden />
          Medidas corporais
          <Badge variant="outline" className="border-dashed border-primary/60 text-xs font-medium text-primary">
            Fatia 2
          </Badge>
        </h2>
        <span className="text-xs text-muted-foreground">22 dez</span>
      </div>
      <div className={cn("grid gap-3", isMobile ? "grid-cols-2" : "grid-cols-4 gap-4")}>
        {BODY_MEASURES.map(([label, value, delta]) => (
          <div key={label} className={cn(isMobile && "rounded-lg bg-muted/40 p-3")}>
            <div className="text-xs text-muted-foreground">{label}</div>
            <div className="mt-0.5 text-lg font-semibold tabular-nums text-foreground">{value}</div>
            <div className="mt-0.5 text-xs tabular-nums text-positive">{delta}</div>
          </div>
        ))}
      </div>
    </section>
  );

  const renderWeightHistory = () => (
    <section aria-label="Histórico de peso e meta física" className="flex flex-col gap-3">
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-foreground">Histórico de peso</h2>
          <p className="mt-0.5 text-xs tabular-nums text-muted-foreground">
            Meta {fmt1(goalKg)} kg{paceText}
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-1">
        <Button size="sm" variant="ghost" className="h-8 px-2.5 text-xs" onClick={onEditGoals}>
          {profile ? "Editar metas" : "Definir metas"}
        </Button>
        <Button
          size="sm"
          variant="outline"
          className="h-8 shrink-0 gap-1.5 px-3 text-xs"
          onClick={onOpenWeigh}
        >
          <Scale className="size-3.5" aria-hidden />
          <span>+ Pesar</span>
        </Button>
        </div>
      </div>
      <ul className="divide-y divide-border/60">
        {weights.map((w) => (
          <li
            key={w.id}
            className="flex items-center justify-between gap-3 py-2.5"
          >
            <div className="min-w-0">
              <div className="truncate text-sm font-medium text-foreground">{w.label}</div>
              {w.note && <div className="truncate text-xs text-muted-foreground">{w.note}</div>}
            </div>
            <div className="flex shrink-0 items-center gap-3 text-xs tabular-nums">
              <div className="text-right">
                <div className="font-semibold text-foreground">{fmt2(w.trend)} kg</div>
                <div className="text-[11px] text-muted-foreground">balança {fmt1(w.raw)} kg</div>
              </div>
              <Button
                type="button"
                disabled={weights.length <= 1}
                onClick={() => onDeleteWeight(w.id)}
                aria-label={`Excluir pesagem de ${w.label}`}
                variant="ghost" size="icon" className="size-9"
              >
                <X aria-hidden />
              </Button>
            </div>
          </li>
        ))}
      </ul>
    </section>
  );

  return (
    <div className={cn("flex flex-col", isMobile ? "gap-6" : "gap-5")}>
      <h1 className="sr-only">Evolução</h1>
      <HeaderActions>
        <SegmentedControl<EvoPeriod>
          label="Período de evolução"
          value={period}
          onChange={setPeriod}
          className={cn(isMobile && "[&>button]:max-md:min-h-0 [&>button]:max-md:min-w-0 [&>button]:max-md:px-2")}
          options={
            isMobile
              ? [
                  { value: "14d", label: "14d" },
                  { value: "30d", label: "30d" },
                  { value: "90d", label: "90d" },
                  { value: "1a", label: "1a" },
                ]
              : [
                  { value: "14d", label: "14d" },
                  { value: "30d", label: "30d" },
                  { value: "90d", label: "90d" },
                  { value: "6m", label: "6m" },
                  { value: "1a", label: "1a" },
                ]
          }
        />
        <Button
          size="sm"
          variant="outline"
          onClick={onOpenWeigh}
          aria-label="Registrar pesagem"
          className={cn(isMobile && "size-7 px-0 max-md:min-h-0 max-md:min-w-0")}
        >
          <Scale aria-hidden />
          {!isMobile && <span>+ Pesar</span>}
        </Button>
      </HeaderActions>

      {/* 1. Faixa de KPIs analíticos (BoardUI Stat Cards + Radial Goal Ring) */}
      <EvolutionKpiStrip
        periodLabel={period}
        currentTrend={lastPt.trend}
        trendDelta={trendDelta}
        avgKcal={avgKcal}
        avgProt={avgProt}
        loggedCount={PERIOD_LOGGED_DAYS[period].logged}
        totalPoints={PERIOD_LOGGED_DAYS[period].total}
        avgVol={avgVol}
        volGrowthPct={volGrowthPct}
        startWeight={profile?.startKg}
        goalWeight={goalKg}
        isMobile={isMobile}
      />

      {/* 2. Gráfico mestre cruzado interativo (BoardUI Combo + shadcn.io Interactive Chart) */}
      <MasterCrossChart
        key={period}
        points={livePoints}
        goalKcal={goalKcal}
        isMobile={isMobile}
      />

      {/* 3. Módulos profundos: 4 lentes no Mobile vs Grade Editorial no Desktop */}
      {isMobile ? (
        <Tabs value={mobileLens} onValueChange={(v) => setMobileLens(v as MobileLens)} className="flex flex-col gap-5">
          <TabsList
            aria-label="Detalhamento da evolução"
            className="grid h-auto grid-cols-4 gap-1 max-md:h-auto"
          >
            {MOBILE_LENSES.map((lens) => (
              <TabsTrigger key={lens.id} value={lens.id} className="h-9 px-1 text-xs data-[state=active]:bg-card">
                {lens.label}
              </TabsTrigger>
            ))}
          </TabsList>

          <TabsContent value="strength" className="mt-0">
            <StrengthAreaCard framed={false} />
          </TabsContent>
          <TabsContent value="load" className="mt-0">
            <ExerciseLoadCard days={PERIOD_LOGGED_DAYS[period].total} framed={false} />
          </TabsContent>
          <TabsContent value="rhythm" className="mt-0 flex data-[state=inactive]:hidden flex-col gap-6">
            <WorkoutHeatmapCard framed={false} />
            {showSlices && renderBodyMeasures(false)}
          </TabsContent>
          <TabsContent value="weights" className="mt-0 flex data-[state=inactive]:hidden flex-col gap-6">
            {renderWeightHistory()}
            {showSlices && renderBodyMeasures(false)}
          </TabsContent>
        </Tabs>
      ) : (
        <>
          <div className="grid grid-cols-[minmax(0,1.02fr)_minmax(0,0.98fr)] items-stretch gap-4">
            <StrengthAreaCard framed />
            <ExerciseLoadCard days={PERIOD_LOGGED_DAYS[period].total} framed />
          </div>

          <WorkoutHeatmapCard framed />

          {showSlices && renderBodyMeasures(true)}

          {renderWeightHistory()}
        </>
      )}
    </div>
  );
}
