import { useState } from "react";
import { Check } from "lucide-react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { SegmentedControl } from "@/components/common/SegmentedControl";
import { Button } from "@/components/ui/button";
import { CardResize } from "@/components/ui/card-resize";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { MuscleBodyMap } from "../anatomy/MuscleBodyMap";
import { ActivityRingsPulse } from "../components/ActivityRingsPulse";
import { LiveWorkoutMorph } from "../components/LiveWorkoutMorph";
import { MobilePulseStrip } from "../components/MobilePulseStrip";
import { NutritionIntakeCard } from "../components/NutritionIntakeCard";
import { TODAY_SESSION, TodayWorkoutCard } from "../components/TodayWorkoutCard";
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
  type SessionRecord,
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
  liveTotals: { done: number; total: number };
  sessionsToday: SessionRecord[];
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
  liveTotals,
  sessionsToday,
}: ResumoViewProps) {
  const [mobileLens, setMobileLens] = useState<MobileLens>("diet");

  const readyMusclesCount = Object.values(muscles).filter((m) => bandOf(m.rec) === "ready").length;

  const period = summaryWindow(summaryRange, latestWeight, pulseDays, sampleShift);

  /** Números do período escolhido no cabeçalho (7d | 30d | 90d) */
  const periodStats = (
    <dl className={cn("grid divide-x divide-border text-xs", isMobile ? "grid-cols-3" : "grid-cols-2")}>
      {[
        // No computador a variação do peso já está no cartão ao lado
        ...(isMobile ? [["Peso", `${fmtSigned2(period.trendDelta)} kg`]] : []),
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

  const workoutCard = (
    <TodayWorkoutCard
      muscles={muscles}
      progress={activeSession === TODAY_SESSION ? liveTotals : null}
      finished={sessionsToday.find((session) => session.name === TODAY_SESSION)}
      onOpenDemo={onOpenDemo}
    />
  );

  const weightCard = (
    <WeightTrendCard key={summaryRange} period={period} goalKg={goalKg} onOpenWeigh={onOpenWeigh} onOpenEvolution={() => onNavigate("evolucao")} />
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

  const pulseSection = (title: string) => (
    <section
      aria-label={title}
      className="flex flex-col gap-4 border-t border-border pt-6"
    >
      <h2 className="text-sm font-semibold text-foreground">{title}</h2>
      {periodStats}
      <ActivityRingsPulse
        days={pulseDays}
        selectedKey={selectedPulse}
        onSelect={onSelectPulse}
        kcalGoal={dietGoals.kcal}
        proteinGoal={dietGoals.p}
        waterGoal={dietGoals.water}
      />
    </section>
  );

  const anatomySection = (title: string, subtitle: string, compact = false) => (
    <section
      aria-label={title}
      className={cn("flex flex-col gap-3", !isMobile && "border-t border-border pt-6 desktop:border-l desktop:border-t-0 desktop:pl-8 desktop:pt-0")}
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
        <div className="flex flex-col gap-6">
          <div data-tour="resumo">
          <MobilePulseStrip
            days={pulseDays}
            selectedKey={selectedPulse}
            onSelect={onSelectPulse}
            proteinGoal={dietGoals.p}
            waterGoal={dietGoals.water}
                onQuickWater={() => onAddWater(250)}
          />
          </div>

          <section aria-label={`Médias dos ${period.label}`} className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold text-foreground">Médias dos {period.label}</h2>
            {periodStats}
          </section>

          {workoutCard}
          <section aria-label="Indicadores detalhados de hoje">
            <Tabs value={mobileLens} onValueChange={(v) => setMobileLens(v as typeof mobileLens)} className="flex flex-col gap-4">
            <TabsList
              aria-label="Escolher detalhe do resumo" indicatorClassName="bg-card"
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
                    className="flex-col items-start px-2.5 py-2 text-left max-md:h-auto max-md:py-2"
                  >
                    <span className="text-2xs font-medium">{tab.label}</span>
                    <span className="mt-0.5 truncate text-xs font-semibold tabular-nums text-foreground">
                      {tab.value}
                    </span>
                  </TabsTrigger>
              ))}
            </TabsList>

            <CardResize>
            <TabsContent value="diet" className="mt-0">
              {nutritionCard}
            </TabsContent>

            <TabsContent value="body" className="mt-0">
              {anatomySection("Fadiga muscular", "Toque em um músculo", true)}
            </TabsContent>

            <TabsContent value="weight" className="mt-0">
              {weightCard}
            </TabsContent>
            </CardResize>
            </Tabs>
          </section>
        </div>
      ) : (
        /* Computador: o painel do shell é a única superfície; duas colunas só quando há largura */
        <div className="grid grid-cols-1 gap-6 desktop:grid-cols-[minmax(0,1.22fr)_minmax(0,0.98fr)] desktop:gap-8">
          <div className="flex flex-col gap-6">
            <section data-tour="resumo" aria-label="Treino de hoje">
              {workoutCard}
            </section>
            <section aria-label="Peso" className="border-t border-border pt-6">
              {weightCard}
            </section>

            <section aria-label="Ingestão de hoje" className="border-t border-border pt-6">
              {nutritionCard}
            </section>

            {pulseSection(`Metas e médias dos ${period.label}`)}
          </div>

          {anatomySection("Fadiga muscular", "Clique em um músculo", true)}
        </div>
      )}
    </>
  );
}
