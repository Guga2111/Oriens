import { useEffect, useMemo, useState } from "react";
import { Check, CircleHelp, Eye, Sparkles, Undo2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ExerciseDemoDialog } from "./components/ExerciseDemoDialog";
import { GuidedTour } from "./components/GuidedTour";
import { HealthOnboarding } from "./components/HealthOnboarding";
import { MealReminders } from "./components/MealReminders";
import { OriensShell } from "./components/OriensShell";
import { ViewportModalProvider } from "./components/ResponsiveModal";
import { UnslopReviewDialog } from "./components/UnslopReviewDialog";
import { WeighDialog } from "./components/WeighDialog";
import {
  fmt1,
  fmt2,
  TODAY,
  INITIAL_EXERCISES,
  INITIAL_FOOD_CATALOG,
  INITIAL_MUSCLES,
  INITIAL_WEIGHTS,
  PULSE_7D,
  type ExerciseItem,
  type FoodCatalogItem,
  type HealthRoute,
  type MealEntry,
  type MealSlotKey,
  type MuscleId,
  SLOT_EXERCISE_IDS,
  shortSessionName,
  type WeightLog,
} from "./data/healthFixtures";
import { computePlan, DEFAULT_GOALS, useHealthProfile, type HealthProfile } from "./data/healthProfile";
import { eatenEntries, mealReminders, sumEntries } from "./data/mealPlans";
import { useSavedMeals } from "./data/savedMeals";
import { useDiet } from "./data/useDiet";
import { buildWorkout, projectWorkout } from "./data/workout";
import { DietaView } from "./views/DietaView";
import { EvolucaoView } from "./views/EvolucaoView";
import { LiveWorkoutView, type LiveExercise } from "./views/LiveWorkoutView";
import { ResumoView } from "./views/ResumoView";
import { TreinosView } from "./views/TreinosView";

const INITIAL_LIVE_EXERCISES: LiveExercise[] = [
  {
    id: "puxada",
    name: "Puxada Frontal Aberta",
    primary: "BACK",
    secondary: ["BICEPS"],
    equip: "Cabo",
    plan: "4 × 8–10",
    lastSummary: "75×10 (RIR 2), 75×9 (RIR 1), 75×8 (RIR 0)",
    progressionCue: "Manteve 10 reps com RIR 2 na última sessão. Tente 77,5 kg nas séries de trabalho hoje.",
    note: "Pegada um palmo além dos ombros · pausa 1s embaixo",
    bestRm1: 100.0,
    sets: [
      { kind: "W", prev: "45×12", kg: 45, reps: 12, rir: "", done: true, pr: false },
      { kind: "T", prev: "75×10", kg: 75, reps: 10, rir: "2", done: true, pr: false },
      { kind: "T", prev: "75×9", kg: 77.5, reps: 10, rir: "1", done: true, pr: true },
      { kind: "F", prev: "75×8", kg: 77.5, reps: 9, rir: "0", done: false, pr: false },
    ],
  },
  {
    id: "remada-curvada",
    name: "Remada Curvada com Barra",
    primary: "BACK",
    secondary: ["BICEPS", "CORE"],
    equip: "Barra",
    plan: "3 × 8",
    lastSummary: "70×8 (RIR 2), 70×8 (RIR 1), 67,5×9 (RIR 1)",
    progressionCue: "Meta de 3×8 com 70 kg hoje para liberar 72,5 kg na próxima semana.",
    note: "Cinto opcional acima de 70 kg",
    bestRm1: 88.7,
    sets: [
      { kind: "T", prev: "70×8", kg: 70, reps: 8, rir: "2", done: false, pr: false },
      { kind: "T", prev: "70×8", kg: 70, reps: 8, rir: "1", done: false, pr: false },
      { kind: "T", prev: "67,5×9", kg: 70, reps: 8, rir: "1", done: false, pr: false },
    ],
  },
  {
    id: "remada-unilateral",
    name: "Remada Unilateral Halter",
    primary: "BACK",
    secondary: ["BICEPS"],
    equip: "Halter",
    plan: "3 × 10",
    lastSummary: "32×10 (RIR 2), 32×10 (RIR 1), 32×9 (RIR 0)",
    progressionCue: "Feche 3×10 com 32 kg de cada lado para liberar 34 kg na próxima semana.",
    note: "Puxe em direção ao quadril sem girar o tronco",
    bestRm1: 42.7,
    sets: [
      { kind: "T", prev: "32×10", kg: 32, reps: 10, rir: "2", done: false, pr: false },
      { kind: "T", prev: "32×10", kg: 32, reps: 10, rir: "1", done: false, pr: false },
      { kind: "T", prev: "32×9", kg: 32, reps: 10, rir: "1", done: false, pr: false },
    ],
  },
  {
    id: "rosca-w",
    name: "Rosca Direta Barra W",
    primary: "BICEPS",
    secondary: [],
    equip: "Barra",
    plan: "3 × 10",
    lastSummary: "34×10 (RIR 2), 34×9 (RIR 1), 32×11 (RIR 0)",
    progressionCue: "Feche 3×10 com 34 kg mantendo a descida em 2s.",
    note: "Descida controlada em 2s",
    bestRm1: 45.3,
    sets: [
      { kind: "T", prev: "34×10", kg: 34, reps: 10, rir: "2", done: false, pr: false },
      { kind: "T", prev: "34×9", kg: 34, reps: 10, rir: "1", done: false, pr: false },
      { kind: "F", prev: "32×11", kg: 34, reps: 9, rir: "0", done: false, pr: false },
    ],
  },
];

const INITIAL_SESSION = "Pull B — Costas e Bíceps";
const INITIAL_ELAPSED_SEC = 1124;

/** Mesma ficha, com todas as séries por fazer */
const freshSession = (list: LiveExercise[]): LiveExercise[] =>
  list.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, done: false, pr: false })) }));

const insertAt = <T,>(list: T[], idx: number, item: T): T[] => [...list.slice(0, idx), item, ...list.slice(idx)];

/** Primeira pesagem: a tendência começa no próprio peso informado */
const firstWeight = (kg: number): WeightLog => ({ id: "w-start", date: TODAY, label: "25 dez (hoje)", raw: kg, trend: kg, note: "Peso inicial" });

export function App() {
  // Controles do protótipo (barra externa)
  const [route, setRoute] = useState<HealthRoute>("resumo");
  const [device, setDevice] = useState<"desktop" | "mobile">(() =>
    window.matchMedia("(max-width: 480px)").matches ? "mobile" : "desktop",
  );
  const [theme, setTheme] = useState<"light" | "dark">("light");
  const [showSlices, setShowSlices] = useState(false);
  const [reviewOpen, setReviewOpen] = useState(false);
  const [mobileNavOpen, setMobileNavOpen] = useState(false);
  const [stageEl, setStageEl] = useState<HTMLDivElement | null>(null);

  // Estado funcional do domínio Saúde
  const [summaryRange, setSummaryRange] = useState<"7d" | "30d" | "90d">("7d");

  const [selectedMuscle, setSelectedMuscle] = useState<MuscleId>("CHEST");
  const [selectedPulse, setSelectedPulse] = useState("25");
  const onboarding = useHealthProfile();
  const { profile } = onboarding;
  const [profileOpen, setProfileOpen] = useState(!onboarding.seen);
  const [tourOpen, setTourOpen] = useState(false);
  const [weights, setWeights] = useState<WeightLog[]>(profile ? [firstWeight(profile.startKg)] : INITIAL_WEIGHTS);
  /** Leva as curvas de exemplo até o peso informado, para o gráfico não dar um salto */
  const sampleShift = profile ? profile.startKg - INITIAL_WEIGHTS[0].trend : 0;
  const [weighOpen, setWeighOpen] = useState(false);

  const [dietDay, setDietDay] = useState(TODAY);
  // As metas saem do peso inicial e só mudam quando a pessoa edita, nunca sozinhas a cada pesagem
  const dietGoals = profile?.goals ?? DEFAULT_GOALS;
  const [waterByDay, setWaterByDay] = useState<Record<string, number>>({
    "2026-12-25": 1750,
    "2026-12-24": 2750,
    "2026-12-23": 1250,
  });
  const [foodCatalog, setFoodCatalog] = useState<FoodCatalogItem[]>(INITIAL_FOOD_CATALOG);
  const [foodSheet, setFoodSheet] = useState<{
    open: boolean;
    slot: MealSlotKey;
    tab: "buscar" | "refeicoes" | "quick" | "custom";
    replacing?: MealEntry;
  }>({ open: false, slot: "jantar", tab: "buscar" });

  const [exercises, setExercises] = useState<ExerciseItem[]>(INITIAL_EXERCISES);
  const [demoEx, setDemoEx] = useState<ExerciseItem | null>(null);
  const [liveExercises, setLiveExercises] = useState<LiveExercise[]>(INITIAL_LIVE_EXERCISES);
  const [liveSessionName, setLiveSessionName] = useState(INITIAL_SESSION);
  const [liveElapsedSec, setLiveElapsedSec] = useState(INITIAL_ELAPSED_SEC);
  const [restSec, setRestSec] = useState(74);
  const [restTotal, setRestTotal] = useState(90);
  const [liveFinished, setLiveFinished] = useState(false);
  const [liveActiveIdx, setLiveActiveIdx] = useState(0);

  // Fatias 2–3
  const [cardioLogs, setCardioLogs] = useState([
    { id: "c1", date: "23 dez", kind: "Caminhada inclinada", dur: "25 min", dist: "2,4 km" },
    { id: "c2", date: "20 dez", kind: "Corrida leve (Zona 2)", dur: "32 min", dist: "5,1 km" },
  ]);

  const [toast, setToast] = useState<{ msg: string; undo?: () => void } | null>(null);
  const showToast = (msg: string, undo?: () => void) => setToast({ msg, undo });
  useEffect(() => {
    if (!toast) return;
    // Com "Desfazer" o aviso fica mais tempo, para dar chance de reagir a um toque acidental
    const t = setTimeout(() => setToast(null), toast.undo ? 8000 : 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Aplica a classe .dark no <html> exatamente como o Oriens faz (para Radix Portals / Dialogs / Sheets herdarem!)
  useEffect(() => {
    document.documentElement.classList.toggle("dark", theme === "dark");
  }, [theme]);

  // Relógio do Modo Treino ao Vivo
  useEffect(() => {
    // Segue contando com o treino minimizado
    if (liveFinished) return;
    const id = setInterval(() => {
      setLiveElapsedSec((s) => s + 1);
      setRestSec((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [liveFinished]);

  const diet = useDiet(showToast);
  const savedMeals = useSavedMeals(showToast);
  const todayDiet = useMemo(() => sumEntries(eatenEntries(diet.days[TODAY])), [diet.days]);

  const pulseDays = useMemo(
    () =>
      PULSE_7D.map((d) =>
        d.today
          ? { ...d, kcal: Math.round(todayDiet.kcal), prot: Math.round(todayDiet.p), trend: weights[0].trend }
          : { ...d, trend: d.trend + sampleShift },
      ),
    [todayDiet, weights, sampleShift],
  );

  const saveProfile = (next: HealthProfile) => {
    const first = !profile;
    onboarding.save({ ...next, goals: computePlan(next, first ? next.startKg : weights[0].trend).goals });
    setProfileOpen(false);
    if (first) {
      setWeights([firstWeight(next.startKg)]);
      setDietDay(TODAY);
      setTourOpen(true);
    } else showToast("Metas atualizadas");
  };

  const closeOnboarding = () => {
    setProfileOpen(false);
    if (onboarding.seen) return;
    onboarding.dismiss();
    showToast("Quando quiser, defina suas metas em Evolução");
  };

  const addWater = (ml: number, targetDay?: string) => {
    const day = targetDay ?? (route === "dieta" ? dietDay : TODAY);
    const nextVal = (waterByDay[day] || 0) + ml;
    setWaterByDay((prev) => ({ ...prev, [day]: nextVal }));
    showToast(`+${ml} ml de água registrados (${nextVal.toLocaleString("pt-BR")} ml)`);
  };

  const deleteWeight = (id: string) => {
    const idx = weights.findIndex((w) => w.id === id);
    if (idx < 0 || weights.length <= 1) return;
    const removed = weights[idx];
    setWeights((prev) => prev.filter((w) => w.id !== id));
    showToast(`Pesagem de ${removed.label} removida`, () => setWeights((prev) => insertAt(prev, idx, removed)));
  };

  /** Continua a sessão aberta; se a anterior já foi concluída, começa outra do zero */
  const startLive = (label?: string, plan?: typeof SLOT_EXERCISE_IDS[string]) => {
    if (liveFinished || (label && label !== liveSessionName)) {
      const selected = plan ?? (label?.startsWith("Push A") ? SLOT_EXERCISE_IDS["push-a"] : undefined);
      const next = selected && buildWorkout(selected, exercises);
      setLiveExercises(next?.length ? next : freshSession);
      setLiveActiveIdx(0);
      setLiveElapsedSec(0);
      setRestSec(0);
      setLiveFinished(false);
    }
    if (label) setLiveSessionName(label);
    setRoute("live");
  };

  const muscles = useMemo(() => {
    if (!liveFinished) return INITIAL_MUSCLES;
    const updated = { ...INITIAL_MUSCLES };
    for (const group of Object.values(projectWorkout(liveExercises, exercises))) {
      if (!group.sessionSets) continue;
      updated[group.id] = {
        ...updated[group.id], rec: group.pct, sets: group.sessionSets,
        elapsedH: 0, windowH: group.recoveryHours,
        last: `Agora · ${shortSessionName(liveSessionName)}`, exercises: group.exercises,
      };
    }
    return updated;
  }, [liveFinished, liveExercises, exercises, liveSessionName]);

  const activeSession = liveFinished ? null : liveSessionName;

  const isMobile = device === "mobile";

  return (
    <div
      className={cn(
        "flex flex-col bg-neutral-200 dark:bg-neutral-950",
        // Desktop: altura travada, só o conteúdo da tela rola (rail, sidebar e header ficam fixos)
        isMobile ? "min-h-dvh" : "h-dvh overflow-hidden",
      )}
    >
      {/* eslint-disable no-restricted-syntax -- shadcn-exception: barra de revisão do protótipo, fora do produto */}
      {/* Barra de controles do protótipo (fora do app Oriens) */}
      <div
        role="toolbar"
        aria-label="Controles do protótipo Oriens Saúde"
        className="sticky top-0 z-50 flex flex-wrap max-[480px]:static items-center gap-x-4 gap-y-2 border-b border-white/10 bg-[hsl(240_3%_10%)] px-3.5 py-2 text-xs text-[hsl(200_6%_90%)]"
      >
        <span className="inline-flex items-center gap-2 font-semibold">
          <span className="size-2 rounded-full bg-[hsl(24_100%_55%)]" />
          Oriens Saúde · #321 (Protótipo React)
        </span>

        <div className="flex items-center gap-1.5">
          <span className="text-white/60">Tela</span>
          <div className="inline-flex rounded-md bg-white/10 p-0.5">
            {(
              [
                ["resumo", "Resumo"],
                ["treinos", "Treinos"],
                ["live", "Ao Vivo"],
                ["dieta", "Dieta"],
                ["evolucao", "Evolução"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                data-proto="route"
                data-val={k}
                aria-pressed={route === k}
                onClick={() => {
                  setRoute(k);
                  // Atalho de revisão: "Ao Vivo" sempre reabre a sessão de exemplo em andamento
                  if (k === "live" && liveFinished) {
                    setLiveExercises(INITIAL_LIVE_EXERCISES);
                    setLiveSessionName(INITIAL_SESSION);
                    setLiveElapsedSec(INITIAL_ELAPSED_SEC);
                    setLiveFinished(false);
                  }
                }}
                className={cn(
                  "rounded px-2 py-1 text-xs font-medium transition-colors",
                  route === k ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80 hover:text-white",
                )}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        <div className="flex items-center gap-1.5">
          <div className="inline-flex rounded-md bg-white/10 p-0.5">
            <button
              type="button"
              data-proto="device"
              data-val="desktop"
              aria-pressed={device === "desktop"}
              onClick={() => setDevice("desktop")}
              className={cn(
                "rounded px-2 py-1 text-xs font-medium",
                device === "desktop" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
              )}
            >
              Desktop 1440
            </button>
            <button
              type="button"
              data-proto="device"
              data-val="mobile"
              aria-pressed={device === "mobile"}
              onClick={() => setDevice("mobile")}
              className={cn(
                "rounded px-2 py-1 text-xs font-medium",
                device === "mobile" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
              )}
            >
              Celular 390
            </button>
          </div>
          <div className="inline-flex rounded-md bg-white/10 p-0.5">
            <button
              type="button"
              data-proto="theme"
              data-val="light"
              aria-pressed={theme === "light"}
              onClick={() => setTheme("light")}
              className={cn(
                "rounded px-2 py-1 text-xs font-medium",
                theme === "light" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
              )}
            >
              Claro
            </button>
            <button
              type="button"
              data-proto="theme"
              data-val="dark"
              aria-pressed={theme === "dark"}
              onClick={() => setTheme("dark")}
              className={cn(
                "rounded px-2 py-1 text-xs font-medium",
                theme === "dark" ? "bg-[hsl(24_100%_55%)] font-semibold text-[hsl(240_3%_6%)]" : "text-white/80",
              )}
            >
              Escuro
            </button>
          </div>
        </div>

        <div className="ml-auto flex items-center gap-2">
          <button
            type="button"
            data-proto="slices"
            aria-pressed={showSlices}
            onClick={() => setShowSlices((v) => !v)}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-md border px-2.5 py-1 text-xs font-medium transition-colors",
              showSlices
                ? "border-[hsl(24_100%_55%)] bg-[hsl(24_100%_55%/0.18)] text-[hsl(24_100%_68%)]"
                : "border-white/20 bg-white/5 text-white/85 hover:bg-white/10",
            )}
          >
            <Sparkles className="size-3.5" />
            {showSlices ? "Fatias 2–3: Ligado" : "+ Preview Fatias 2–3"}
          </button>
          <button
            type="button"
            data-proto="onboarding"
            onClick={() => {
              onboarding.reset();
              setWeights(INITIAL_WEIGHTS);
              setRoute("resumo");
              setProfileOpen(true);
            }}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/90 hover:bg-white/10"
          >
            Primeiro acesso
          </button>
          <button
            type="button"
            data-proto="review"
            onClick={() => setReviewOpen(true)}
            className="inline-flex items-center gap-1.5 rounded-md border border-white/20 bg-white/5 px-2.5 py-1 text-xs font-medium text-white/90 hover:bg-white/10"
          >
            <Eye className="size-3.5" />
            Crítica Unslop
          </button>
        </div>
      </div>

      {/* eslint-enable no-restricted-syntax */}

      {/* Palco do app (Desktop cheio ou moldura 390×844) */}
      <ViewportModalProvider isMobile={isMobile} portalContainer={stageEl}>
      <div className={cn("flex flex-1 justify-center", isMobile ? "py-5" : "min-h-0")}>
        <div className={isMobile ? "proto-mobile-bezel" : "h-full w-full"}>
        <div
          ref={setStageEl}
          className={cn("relative flex flex-col", isMobile ? "proto-mobile-frame" : "h-full w-full overflow-hidden")}
        >
          <OriensShell
            route={route}
            onNavigate={setRoute}
            isMobile={isMobile}
            mobileNavOpen={mobileNavOpen}
            onMobileNavChange={setMobileNavOpen}
            activeSession={activeSession}
            liveElapsedSec={liveElapsedSec}
            headerActions={
              <>
              {route !== "live" && (
                <Button
                  variant="ghost"
                  size="icon"
                  aria-label="Abrir tour guiado"
                  onClick={() => {
                    setDietDay(TODAY);
                    setTourOpen(true);
                  }}
                  className="relative size-7 after:absolute after:-inset-1.5 max-md:min-h-0 max-md:min-w-0"
                >
                  <CircleHelp aria-hidden />
                </Button>
              )}
              <MealReminders
                reminders={mealReminders(diet.days)}
                onOpenDay={(day) => {
                  setDietDay(day);
                  setRoute("dieta");
                }}
              />
              </>
            }
          >
            {route === "resumo" && (
              <ResumoView
                isMobile={isMobile}
                isDark={theme === "dark"}
                summaryRange={summaryRange}
                onSummaryRange={setSummaryRange}
                muscles={muscles}
                selectedMuscle={selectedMuscle}
                onSelectMuscle={setSelectedMuscle}
                pulseDays={pulseDays}
                selectedPulse={selectedPulse}
                onSelectPulse={setSelectedPulse}
                todayDiet={todayDiet}
                dietGoals={dietGoals}
                waterToday={waterByDay[TODAY] || 0}
                onAddWater={(ml) => addWater(ml, TODAY)}
                latestWeight={weights[0]}
                sampleShift={sampleShift}
                goalKg={profile?.targetKg}
                onOpenWeigh={() => setWeighOpen(true)}
                onOpenDiet={() => {
                  setDietDay(TODAY);
                  setRoute("dieta");
                }}
                onNavigate={setRoute}
                onOpenDemo={setDemoEx}
                onStartLiveSession={startLive}
                activeSession={activeSession}
                liveElapsedSec={liveElapsedSec}
              />
            )}

            {route === "treinos" && (
              <TreinosView
                isMobile={isMobile}
                showSlices={showSlices}
                exercises={exercises}
                onAddExercise={(ex) => {
                  setExercises((prev) => [ex, ...prev]);
                  showToast(`Exercício "${ex.name}" criado na biblioteca`);
                }}
                onStartLive={startLive}
                activeSession={activeSession}
                liveElapsedSec={liveElapsedSec}
                onOpenDemo={setDemoEx}
                cardioLogs={cardioLogs}
                onLogCardio={() => {
                  setCardioLogs((prev) => [
                    { id: `c-${Date.now()}`, date: "Hoje", kind: "Bike ergométrica", dur: "20 min", dist: "7,2 km" },
                    ...prev,
                  ]);
                  showToast("Sessão de cardio registrada (Fatia 2)");
                }}
              />
            )}

            {route === "live" && (
              <LiveWorkoutView
                sessionName={liveSessionName}
                elapsedSec={liveElapsedSec}
                restSec={restSec}
                restTotal={restTotal}
                exercises={liveExercises}
                allExercises={exercises}
                isMobile={isMobile}
                showSlices={showSlices}
                finished={liveFinished}
                onUpdateExercises={setLiveExercises}
                onTriggerRest={() => {
                  setRestTotal(90);
                  setRestSec(90);
                }}
                onAdjustRest={(d) => {
                  setRestSec((s) => Math.max(5, s + d));
                  setRestTotal((t) => Math.max(t, restSec + d));
                }}
                onSkipRest={() => setRestSec(0)}
                onFinish={() => {
                  setLiveFinished(true);
                  setRestSec(0);
                }}
                onReopen={() => setLiveFinished(false)}
                onBack={() => setRoute("treinos")}
                onGoSummary={() => setRoute("resumo")}
                onOpenDemo={setDemoEx}
                onToast={showToast}
                activeIdx={liveActiveIdx}
                onActiveIdx={setLiveActiveIdx}
              />
            )}

            {route === "dieta" && (
              <DietaView
                isMobile={isMobile}
                showSlices={showSlices}
                dayKey={dietDay}
                onChangeDay={setDietDay}
                day={diet.days[dietDay]}
                plans={diet.plans}
                replacing={foodSheet.replacing ?? null}
                onSwapEntry={(slot, entry) => setFoodSheet({ open: true, slot, tab: "buscar", replacing: entry })}
                onMealStatus={(slot, status) => diet.setStatus(dietDay, slot, status)}
                onChangePlan={(id) => diet.changePlan(dietDay, id)}
                onSavePlan={diet.savePlan}
                onDeletePlan={diet.deletePlan}
                goals={dietGoals}
                water={waterByDay[dietDay] || 0}
                foodCatalog={foodCatalog}
                savedMeals={savedMeals.meals}
                onSaveMeal={savedMeals.save}
                onDeleteMeal={savedMeals.remove}
                sheetOpen={foodSheet.open}
                sheetSlot={foodSheet.slot}
                sheetInitialTab={foodSheet.tab}
                onOpenSheet={(slot, tab = "buscar") => setFoodSheet({ open: true, slot, tab })}
                onCloseSheet={() => setFoodSheet((prev) => ({ ...prev, open: false }))}
                onAddWater={(ml) => addWater(ml, dietDay)}
                onAddEntry={(slot, entry) => diet.addEntry(dietDay, slot, entry, foodSheet.replacing)}
                onToast={showToast}
                onRegisterCustomFood={(item, slot, entry) => {
                  setFoodCatalog((prev) => [item, ...prev]);
                  diet.addEntry(dietDay, slot, entry, foodSheet.replacing);
                }}
                onUpdateEntry={(slot, entry) => diet.updateEntry(dietDay, slot, entry)}
                onDeleteEntry={(slot, id) => diet.deleteEntry(dietDay, slot, id)}
                onScanBarcode={() =>
                  showToast("Preview Fatia 3: câmera EAN-13 consultará barcode no Open Food Facts BR")
                }
              />
            )}

            {route === "evolucao" && (
              <EvolucaoView
                isMobile={isMobile}
                showSlices={showSlices}
                weights={weights}
                sampleShift={sampleShift}
                profile={profile}
                goalKcal={dietGoals.kcal}
                onEditGoals={() => setProfileOpen(true)}
                onOpenWeigh={() => setWeighOpen(true)}
                onDeleteWeight={deleteWeight}
              />
            )}
          </OriensShell>

          {toast && (
            <div
              role="status"
              aria-live="polite"
              className={cn(
                "absolute z-50 flex items-center gap-2 rounded-lg border border-border bg-popover px-3.5 py-2 text-xs text-popover-foreground shadow-lg",
                // No celular, acima da barra de navegação e do timer de descanso
                isMobile
                  ? "inset-x-4 bottom-[calc(5rem+env(safe-area-inset-bottom))] [&>button]:ml-auto"
                  : "bottom-4 right-4 max-w-[calc(100%-2rem)]",
              )}
            >
              <Check className="size-4 shrink-0 text-positive" aria-hidden />
              <span className="py-1">{toast.msg}</span>
              {toast.undo && (
                <Button
                  type="button"
                  onClick={() => {
                    toast.undo?.();
                    setToast(null);
                  }}
                  variant="ghost" size="sm" className="-mr-1.5 ml-1 h-9 shrink-0 font-semibold text-primary hover:text-primary"
                >
                  <Undo2 aria-hidden />
                  Desfazer
                </Button>
              )}
            </div>
          )}
        </div>
        </div>
      </div>

      <HealthOnboarding open={profileOpen} profile={profile} currentKg={weights[0].trend} onClose={closeOnboarding} onSave={saveProfile} />
      <GuidedTour
        open={tourOpen}
        onRoute={setRoute}
        onClose={() => {
          setTourOpen(false);
          setRoute("resumo");
        }}
      />

      {/* Modal + Pesar (EWMA ao vivo com prévia instantânea) */}
      <WeighDialog
        open={weighOpen}
        onOpenChange={setWeighOpen}
        history={weights}
        onSave={(raw, nextT, note) => {
          setWeights((prev) => [
            {
              id: `w-${Date.now()}`,
              date: TODAY,
              label: "Agora · 25 dez",
              raw,
              trend: nextT,
              note,
            },
            ...prev,
          ]);
          showToast(`Pesagem ${fmt1(raw)} kg salva · nova tendência EWMA: ${fmt2(nextT)} kg`);
        }}
      />

      {/* Dialog de demonstração visual do exercício (substitui o Sheet lateral) */}
      <ExerciseDemoDialog
        exercise={demoEx}
        onClose={() => setDemoEx(null)}
        onStartLive={route === "live" ? undefined : () => startLive()}
      />
      </ViewportModalProvider>

      <UnslopReviewDialog open={reviewOpen} onOpenChange={setReviewOpen} />
    </div>
  );
}
