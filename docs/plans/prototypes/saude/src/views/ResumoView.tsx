import { useState } from "react";
import { Check } from "lucide-react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { MuscleBodyMap } from "../anatomy/MuscleBodyMap";
import { ActivityRingsPulse } from "../components/ActivityRingsPulse";
import { LiveWorkoutMorph } from "../components/LiveWorkoutMorph";
import { MobilePulseStrip } from "../components/MobilePulseStrip";
import { NutritionIntakeCard } from "../components/NutritionIntakeCard";
import { TodayWorkoutCard } from "../components/TodayWorkoutCard";
import { WeightTrendCard } from "../components/WeightTrendCard";
import {
  bandOf,
  fmt2,
  fmtInt,
  fmtSigned2,
  summaryWindow,
  type ExerciseItem,
  type HealthRoute,
  type MuscleId,
  type MuscleInfo,
  type PulseDay,
  type SummaryRange,
  type WeightLog,
} from "../data/healthFixtures";

interface ResumoViewProps {
  isMobile: boolean;
  isDark: boolean;
  summaryRange: SummaryRange;
  onSummaryRange: (v: SummaryRange) => void;
  muscles: Record<MuscleId, MuscleInfo>;
  selectedMuscle: MuscleId;
  onSelectMuscle: (id: MuscleId) => void;
  pulseDays: PulseDay[];
  selectedPulse: string;
  onSelectPulse: (key: string) => void;
  todayDiet: { kcal: number; p: number; c: number; g: number; fib: number };
  dietGoals: { kcal: number; p: number; c: number; g: number; water: number };
  waterToday: number;
  onAddWater: (ml: number) => void;
  latestWeight: WeightLog;
  sampleShift: number;
  goalKg?: number;
  onOpenWeigh: () => void;
  onOpenDiet: () => void;
  onNavigate: (r: HealthRoute) => void;
  onOpenDemo?: (ex: ExerciseItem) => void;
  onStartLiveSession: (sessionLabel?: string) => void;
  activeSession: string | null;
  liveElapsedSec: number;
}

type MobileLens = "diet" | "body" | "weight";

export function ResumoView({
  isMobile,
  isDark,
  summaryRange,
  onSummaryRange,
  muscles,
  selectedMuscle,
  onSelectMuscle,
  pulseDays,
  selectedPulse,
  onSelectPulse,
  todayDiet,
  dietGoals,
  waterToday,
  onAddWater,
  latestWeight,
  sampleShift,
  goalKg,
  onOpenWeigh,
  onOpenDiet,
  onNavigate,
  onOpenDemo,
  onStartLiveSession,
  activeSession,
  liveElapsedSec,
}: ResumoViewProps) {
  const [mobileLens, setMobileLens] = useState<MobileLens>("diet");

  const readyMusclesCount = Object.values(muscles).filter((m) => bandOf(m.rec) === "ready").length;

  const period = summaryWindow(summaryRange, latestWeight, pulseDays, sampleShift);

  /** Números do período escolhido no cabeçalho (7d | 30d | 90d) */
  const periodStats = (
    <dl className="grid grid-cols-3 divide-x divide-border text-xs">
      {[
        ["Peso", `${fmtSigned2(period.trendDelta)} kg`],
        ["Média diária", `${fmtInt(period.avgKcal)} kcal`],
        ["Proteína/dia", `${fmtInt(period.avgProt)} g`],
      ].map(([label, value]) => (
        <div key={label} className="px-3 first:pl-0 last:pr-0">
          <dt className="text-muted-foreground">{label}</dt>
          <dd className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">{value}</dd>
        </div>
      ))}
    </dl>
  );

  const nutritionCard = (
    <NutritionIntakeCard
      kcal={todayDiet.kcal}
      goalKcal={dietGoals.kcal}
      protein={todayDiet.p}
      goalProtein={dietGoals.p}
      carbs={todayDiet.c}
      goalCarbs={dietGoals.c}
      fat={todayDiet.g}
      goalFat={dietGoals.g}
      onOpenDiary={() => onNavigate("dieta")}
      isMobile={isMobile}
    />
  );

  const headerActions = (
    <>
      <SegmentedControl
        label="Período"
        value={summaryRange}
        onChange={onSummaryRange}
        className={cn(isMobile && "[&>button]:max-md:min-h-0 [&>button]:max-md:min-w-0 [&>button]:px-1.5")}
        options={[
          { value: "7d", label: "7d" },
          { value: "30d", label: "30d" },
          { value: "90d", label: "90d" },
        ]}
      />
      <Button
        size="sm"
        variant="outline"
        onClick={onOpenDiet}
        aria-label="Marcar refeição"
        className={cn(isMobile && "size-7 px-0 max-md:min-h-0 max-md:min-w-0")}
      >
        <Check aria-hidden />
        {!isMobile && <span>Marcar refeição</span>}
      </Button>
      <LiveWorkoutMorph
        label={isMobile ? "Ao vivo" : "Treino ao vivo"}
        align="right"
        compact={isMobile}
        activeSession={activeSession}
        elapsedSec={liveElapsedSec}
        onStartSession={onStartLiveSession}
      />
    </>
  );

  const pulseSection = (title: string, subtitle: string) => (
    <section
      aria-label={title}
      className="flex flex-col gap-4 border-t border-border pt-6"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <span className="text-xs text-muted-foreground">{subtitle}</span>
      </div>
      {periodStats}
      <ActivityRingsPulse
        days={pulseDays}
        selectedKey={selectedPulse}
        onSelect={onSelectPulse}
        kcalGoal={dietGoals.kcal}
        proteinGoal={dietGoals.p}
        waterGoal={dietGoals.water}
        todayWaterMl={waterToday}
      />
    </section>
  );

  const anatomySection = (title: string, subtitle: string, compact = false) => (
    <section
      aria-label={title}
      className={cn("flex flex-col gap-3", !isMobile && "border-l border-border pl-8")}
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-sm font-semibold text-foreground">{title}</h2>
        <span className="text-xs text-muted-foreground">{subtitle}</span>
      </div>
      <MuscleBodyMap
        muscles={muscles}
        selected={selectedMuscle}
        onSelect={onSelectMuscle}
        isMobile={isMobile}
        isDark={isDark}
        compact={compact}
      />
    </section>
  );

  return (
    <>
      <h1 className="sr-only">Saúde — Resumo</h1>
      <HeaderActions>{headerActions}</HeaderActions>

      {isMobile ? (
        /* VISÃO MOBILE DEDICADA (390px) — inspirada em Bevel / WHOOP / Apple Fitness / 21st.dev:
           1. Pulso compacto de 3 segundos no topo (3 mini-anéis + 7 dias sem duplicação)
           2. Foco único no Treino de hoje
           3. Seletor de métricas com valores ao vivo (Ingestão | Fadiga | Peso EWMA) para
              revelação progressiva em 1 toque sem 2.200px de scroll empilhado */
        <div className="flex flex-col gap-6">
          <div data-tour="resumo">
          <MobilePulseStrip
            days={pulseDays}
            selectedKey={selectedPulse}
            onSelect={onSelectPulse}
            proteinGoal={dietGoals.p}
            waterGoal={dietGoals.water}
            todayWaterMl={waterToday}
            onQuickWater={() => onAddWater(250)}
          />
          </div>

          <section aria-label={`Médias dos ${period.label}`} className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-foreground">Médias dos {period.label}</h2>
            {periodStats}
          </section>

          <TodayWorkoutCard
            muscles={muscles}
            onOpenDemo={onOpenDemo}
          />

          {/* Seletor tátil de foco (3 métricas ao vivo em 1 linha — padrão 21st.dev / shadcn.io) */}
          <section aria-label="Indicadores detalhados de hoje">
            <Tabs value={mobileLens} onValueChange={(v) => setMobileLens(v as typeof mobileLens)} className="flex flex-col gap-4">
            <TabsList
              aria-label="Escolher detalhe do resumo"
              className="grid h-auto grid-cols-3 gap-1 max-md:h-auto"
            >
              {(
                [
                  { id: "diet", label: "Ingestão", value: `${fmtInt(todayDiet.kcal)} kcal` },
                  { id: "body", label: "Fadiga", value: `${readyMusclesCount}/10 prontos` },
                  { id: "weight", label: "Peso", value: `${fmt2(latestWeight.trend)} kg` },
                ] as const
              ).map((tab) => (
                  <TabsTrigger
                    key={tab.id}
                    value={tab.id}
                    className="flex-col items-start px-2.5 py-2 text-left data-[state=active]:bg-card max-md:h-auto max-md:py-2"
                  >
                    <span className="text-[11px] font-medium">{tab.label}</span>
                    <span className="mt-0.5 truncate text-xs font-semibold tabular-nums text-foreground">
                      {tab.value}
                    </span>
                  </TabsTrigger>
              ))}
            </TabsList>

            <TabsContent value="diet" className="mt-0">
              {nutritionCard}
            </TabsContent>

            <TabsContent value="body" className="mt-0">
              {anatomySection("Fadiga muscular", "Toque em um músculo", true)}
            </TabsContent>

            <TabsContent value="weight" className="mt-0">
                <WeightTrendCard
                  key={summaryRange}
                  period={period}
                  goalKg={goalKg}
                  onOpenWeigh={onOpenWeigh}
                  onOpenEvolution={() => onNavigate("evolucao")}
                />
              </TabsContent>
            </Tabs>
          </section>
        </div>
      ) : (
        /* VISÃO DESKTOP (1440px) — Caderno de Campo em 2 colunas: o painel do shell é a única superfície,
           as seções se separam por espaço e linhas finas */
        <div className="grid grid-cols-[minmax(0,1.22fr)_minmax(0,0.98fr)] gap-8">
          <div className="flex flex-col gap-6">
            <section data-tour="resumo" aria-label="Treino e peso hoje" className="grid grid-cols-2 divide-x divide-border [&>*:first-child]:pr-6 [&>*:last-child]:pl-6">
              <TodayWorkoutCard
                muscles={muscles}
                onOpenDemo={onOpenDemo}
              />
              <WeightTrendCard
                key={summaryRange}
                period={period}
                  goalKg={goalKg}
                onOpenWeigh={onOpenWeigh}
                onOpenEvolution={() => onNavigate("evolucao")}
              />
            </section>

            <section aria-label="Ingestão de hoje" className="border-t border-border pt-6">
              {nutritionCard}
            </section>

            {pulseSection(`Pulso dos ${period.label}`, "Anéis: dia selecionado na semana")}
          </div>

          {anatomySection("Fadiga muscular", "Toque em um músculo", true)}
        </div>
      )}
    </>
  );
}
