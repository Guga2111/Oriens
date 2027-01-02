import { useEffect, useMemo, useState } from "react";
import { CircleHelp } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { ExerciseDemoDialog } from "./components/ExerciseDemoDialog";
import { GuidedTour } from "./components/GuidedTour";
import { HealthOnboarding } from "./components/HealthOnboarding";
import { MealReminders } from "./components/MealReminders";
import { OriensShell } from "./components/OriensShell";
import { ViewportModalProvider } from "./components/ResponsiveModal";
import { PrototypeBar, type DataState } from "./components/PrototypeBar";
import { SwitchWorkoutDialog } from "./components/SwitchWorkoutDialog";
import { Toast, type ToastMessage } from "./components/Toast";
import { UnslopReviewDialog } from "./components/UnslopReviewDialog";
import { WeighDialog } from "./components/WeighDialog";
import {
  fmt1,
  fmt2,
  TODAY,
  INITIAL_EXERCISES,
  INITIAL_FOOD_CATALOG,
  INITIAL_WEIGHTS,
  type ExerciseItem,
  type FoodCatalogItem,
  type HealthRoute,
  type MealEntry,
  type MealSlotKey,
  type MuscleId,
  type WeightLog,
} from "./data/healthFixtures";
import { computePlan, DEFAULT_GOALS, useHealthProfile, type HealthProfile } from "./data/healthProfile";
import { eatenEntries, mealReminders, sumEntries } from "./data/mealPlans";
import { useSavedMeals } from "./data/savedMeals";
import { useDiet } from "./data/useDiet";
import { buildPulseDays, INITIAL_WATER } from "./data/dayProgress";
import { useLiveWorkout } from "./data/useLiveWorkout";
import { NEW_EXERCISE } from "./data/slice2";
import { SAMPLE_CARDIO, SAMPLE_MEASURES } from "./data/bodyLog";
import { useRoutines } from "./data/useRoutines";
import { DietaView } from "./views/DietaView";
import { EvolucaoView } from "./views/EvolucaoView";
import { LiveWorkoutView } from "./views/LiveWorkoutView";
import { ResumoView } from "./views/ResumoView";
import { TreinosView } from "./views/TreinosView";

const insertAt = <T,>(list: T[], idx: number, item: T): T[] => [...list.slice(0, idx), item, ...list.slice(idx)];

/** Primeira pesagem: a tendência começa no próprio peso informado */
const firstWeight = (kg: number): WeightLog => ({ id: "w-start", date: TODAY, label: "25 dez (hoje)", raw: kg, trend: kg, note: "Peso inicial" });

export function App() {
  // Controles do protótipo (barra externa)
  const [route, setRoute] = useState<HealthRoute>("resumo");
  const [device, setDevice] = useState<"desktop" | "mobile">(() =>
    window.matchMedia("(max-width: 480px)").matches ? "mobile" : "desktop",
  );
  const [theme, setTheme] = useState<"light" | "dark">(() =>
    // Sem a barra de revisão, o celular real segue o tema do sistema
    device === "mobile" && window.matchMedia("(prefers-color-scheme: dark)").matches ? "dark" : "light",
  );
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
  const [waterByDay, setWaterByDay] = useState(INITIAL_WATER);
  const [foodCatalog, setFoodCatalog] = useState<FoodCatalogItem[]>(INITIAL_FOOD_CATALOG);
  const [foodSheet, setFoodSheet] = useState<{
    open: boolean;
    slot: MealSlotKey;
    tab: "buscar" | "refeicoes" | "quick" | "custom";
    replacing?: MealEntry;
  }>({ open: false, slot: "jantar", tab: "buscar" });

  const [exercises, setExercises] = useState<ExerciseItem[]>(INITIAL_EXERCISES);
  const [demoEx, setDemoEx] = useState<ExerciseItem | null>(null);

  // Fatia 2
  const [cardioLogs, setCardioLogs] = useState(SAMPLE_CARDIO);
  const [measureLogs, setMeasureLogs] = useState(SAMPLE_MEASURES);
  const [dataState, setDataState] = useState<DataState>("ready");
  const showData = (next: DataState) => {
    setDataState(next);
    setCardioLogs(next === "empty" ? [] : SAMPLE_CARDIO);
    setMeasureLogs(next === "empty" ? [] : SAMPLE_MEASURES);
  };
  const logState = { state: dataState === "empty" ? ("ready" as const) : dataState, onRetry: () => showData("ready") };

  const [toast, setToast] = useState<ToastMessage | null>(null);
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

  const diet = useDiet(showToast);
  const savedMeals = useSavedMeals(showToast);
  const todayDiet = useMemo(() => sumEntries(eatenEntries(diet.days[TODAY])), [diet.days]);

  const library = useMemo(() => (showSlices ? [...exercises, NEW_EXERCISE] : exercises), [exercises, showSlices]);
  const live = useLiveWorkout({
    library,
    slice2: showSlices,
    onOpen: () => setRoute("live"),
    onLeave: () => setRoute("treinos"),
    onToast: showToast,
  });
  const { activeSession, today: sessionsToday, muscles } = live;
  const routines = useRoutines(sessionsToday, activeSession);
  const pulseDays = buildPulseDays({ diet: diet.days, water: waterByDay, latest: weights[0], shift: sampleShift, live });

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

  const isMobile = device === "mobile";

  return (
    <div
      className={cn(
        "flex flex-col bg-muted dark:bg-background",
        // Desktop: altura travada, só o conteúdo da tela rola (rail, sidebar e header ficam fixos)
        isMobile ? "min-h-dvh" : "h-dvh overflow-hidden",
      )}
    >
      <PrototypeBar
        route={route}
        device={device}
        theme={theme}
        showSlices={showSlices}
        onRoute={(next) => {
          setRoute(next);
          if (next === "live") live.resetSample();
        }}
        onDevice={setDevice}
        onTheme={setTheme}
        onToggleSlices={() => {
          setShowSlices(!showSlices);
          live.loadSample(!showSlices);
          routines.loadSample(!showSlices);
        }}
        dataState={dataState}
        onDataState={showData}
        onFirstAccess={() => {
          onboarding.reset();
          setWeights(INITIAL_WEIGHTS);
          setRoute("resumo");
          setProfileOpen(true);
        }}
        onReview={() => setReviewOpen(true)}
      />

      {/* Palco do app (Desktop cheio ou moldura 390×844) */}
      <ViewportModalProvider isMobile={isMobile} portalContainer={stageEl}>
      <div className={cn("flex flex-1 justify-center", isMobile ? "py-5 max-[480px]:py-0" : "min-h-0")}>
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
            liveElapsedSec={live.elapsedSec}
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
                liveTotals={live.totals}
                sessionsToday={sessionsToday}
                onStartLiveSession={live.start}
                activeSession={activeSession}
                liveElapsedSec={live.elapsedSec}
              />
            )}

            {route === "treinos" && (
              <TreinosView
                isMobile={isMobile}
                showSlices={showSlices}
                exercises={library}
                routines={routines}
                history={live.history}
                onAddExercise={(ex) => {
                  setExercises((prev) => [ex, ...prev]);
                  showToast(`Exercício "${ex.name}" criado na biblioteca`);
                }}
                onStartLive={live.start}
                activeSession={activeSession}
                liveElapsedSec={live.elapsedSec}
                onOpenDemo={setDemoEx}
                cardio={{ logs: cardioLogs, onLogs: setCardioLogs, onToast: showToast, ...logState }}
              />
            )}

            {route === "live" && (
              <LiveWorkoutView
                live={live}
                allExercises={library}
                isMobile={isMobile}
                showSlices={showSlices}
                onBack={() => setRoute("treinos")}
                onGoSummary={() => setRoute("resumo")}
                onOpenDemo={setDemoEx}
                onToast={showToast}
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
                measures={{ logs: measureLogs, onLogs: setMeasureLogs, onToast: showToast, ...logState }}
              />
            )}
          </OriensShell>

          {toast && <Toast toast={toast} isMobile={isMobile} onClose={() => setToast(null)} />}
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

            <WeighDialog
        open={weighOpen}
        onOpenChange={setWeighOpen}
        history={weights}
        onSave={(raw, trend, note) => {
          // Uma pesagem por dia: pesar de novo corrige a de hoje
          const again = weights[0].date === TODAY;
          const entry: WeightLog = { id: again ? weights[0].id : `w-${Date.now()}`, date: TODAY, label: "25 dez (hoje)", raw, trend, note };
          const previous = weights;
          setWeights(again ? [entry, ...weights.slice(1)] : [entry, ...weights]);
          showToast(`${fmt1(raw)} kg ${again ? "no lugar da pesagem de hoje" : "registrados"} · tendência ${fmt2(trend)} kg`, () => setWeights(previous));
        }}
      />

      {/* Dialog de demonstração visual do exercício (substitui o Sheet lateral) */}
      <ExerciseDemoDialog
        exercise={demoEx}
        onClose={() => setDemoEx(null)}
        activeSession={activeSession}
        inSession={live.exercises.some((ex) => ex.id === demoEx?.id)}
        onTrain={route === "live" ? undefined : live.train}
      />

      <SwitchWorkoutDialog live={live} />
      </ViewportModalProvider>

      <UnslopReviewDialog open={reviewOpen} onOpenChange={setReviewOpen} />
    </div>
  );
}
