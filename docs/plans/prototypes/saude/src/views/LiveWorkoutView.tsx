import { useEffect, useRef, useState, type Dispatch, type SetStateAction } from "react";
import {
  ArrowLeftRight,
  Check,
  ChevronDown,
  Maximize2,
  MoreHorizontal,
  Play,
  Smartphone,
  Timer,
} from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../components/ResponsiveModal";
import { ExercisePhoto } from "../components/ExercisePhoto";
import { ButtonSurface } from "../components/ButtonSurface";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { previousBestKg } from "../data/workout";
import { MusclePair } from "../anatomy/MusclePair";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "../components/dialogFocus";
import { EmptyResult } from "../components/EmptyResult";
import { ExerciseMediaPlayer } from "../components/ExerciseMediaPlayer";
import { LiveMuscleFatigueDialog } from "../components/LiveMuscleFatigueDialog";
import { PrCelebration, type PrRecord } from "../components/PrCelebration";
import { WorkoutComplete } from "../components/WorkoutComplete";
import { WorkoutSetTable } from "../components/WorkoutSetTable";
import {
  calc1RM,
  fmt1,
  fmtClock,
  fmtInt,
  INITIAL_MUSCLES,
  shortExerciseName,
  type ExerciseItem,
  type MuscleId,
} from "../data/healthFixtures";

export interface LiveSet {
  kind: "W" | "T" | "F";
  prev: string;
  kg: number;
  reps: number;
  rir: string;
  done: boolean;
  pr: boolean;
}

export interface LiveExercise {
  id: string;
  name: string;
  primary: MuscleId;
  secondary?: MuscleId[];
  equip?: string;
  plan?: string;
  lastSummary?: string;
  progressionCue?: string;
  note: string;
  bestRm1: number;
  sets: LiveSet[];
}

/** Miniatura anatômica clicável de 2 vistas no canto da barra de exercícios */
function MiniMuscleBadge({
  primary,
  secondary = [],
  onClick,
}: {
  primary: MuscleId;
  secondary?: MuscleId[];
  onClick: () => void;
}) {
  return (
    <ButtonSurface
      onClick={onClick}
      aria-label={`Expandir mapa de fadiga muscular (alvo atual: ${INITIAL_MUSCLES[primary].name})`}
      title={`Toque para expandir fadiga muscular · alvo: ${INITIAL_MUSCLES[primary].name}`}
      className="group relative inline-flex shrink-0 cursor-pointer items-center gap-0.5 rounded-lg bg-muted/60 px-2 py-1 transition-all hover:bg-muted active:scale-95"
    >
      <MusclePair
        className="!h-8 !w-4"
        color={(id) => id === primary ? "hsl(var(--primary))" : secondary.includes(id) ? "hsl(var(--now))" : undefined}
      />
      <Maximize2
        aria-hidden
        className="ml-0.5 !size-2.5 text-muted-foreground/75 transition-colors group-hover:text-foreground"
      />
    </ButtonSurface>
  );
}

interface LiveWorkoutViewProps {
  sessionName: string;
  elapsedSec: number;
  restSec: number;
  restTotal: number;
  exercises: LiveExercise[];
  allExercises: ExerciseItem[];
  isMobile: boolean;
  showSlices: boolean;
  finished: boolean;
  onUpdateExercises: Dispatch<SetStateAction<LiveExercise[]>>;
  onTriggerRest: () => void;
  onAdjustRest: (delta: number) => void;
  onSkipRest: () => void;
  onFinish: () => void;
  onReopen: () => void;
  onBack: () => void;
  onGoSummary: () => void;
  onOpenDemo: (ex: ExerciseItem) => void;
  onToast: (msg: string, undo?: () => void) => void;
  /** Fica no App para sobreviver ao minimizar o treino */
  activeIdx: number;
  onActiveIdx: Dispatch<SetStateAction<number>>;
}

export function LiveWorkoutView({
  activeIdx,
  onActiveIdx: setActiveIdx,
  sessionName,
  elapsedSec,
  restSec,
  restTotal,
  exercises,
  allExercises,
  isMobile,
  showSlices,
  finished,
  onUpdateExercises,
  onTriggerRest,
  onAdjustRest,
  onSkipRest,
  onFinish,
  onReopen,
  onBack,
  onGoSummary,
  onOpenDemo,
  onToast,
}: LiveWorkoutViewProps) {
  const [demoOpen, setDemoOpen] = useState(false);
  const tabsRef = useRef<HTMLDivElement>(null);
  const bodyRef = useRef<HTMLDivElement>(null);
  const [showRir, setShowRir] = useState(true);
  const [wakeLockOn, setWakeLockOn] = useState(true);
  const [muscleMapOpen, setMuscleMapOpen] = useState(false);
  const [swapIdx, setSwapIdx] = useState<number | null>(null);
  const [confirmFinish, setConfirmFinish] = useState(false);
  const [prRecord, setPrRecord] = useState<PrRecord | null>(null);

  const allSets = exercises.flatMap((e) => e.sets);
  const doneSets = allSets.filter((s) => s.done);
  const effSets = doneSets.filter((s) => s.kind !== "W");
  const totalVol = effSets.reduce((a, s) => a + (Number(s.kg) || 0) * (Number(s.reps) || 0), 0);
  const pendingCount = allSets.length - doneSets.length;
  const sessionPct = Math.round((doneSets.length / Math.max(1, allSets.length)) * 100);

  const curIdx = Math.min(activeIdx, exercises.length - 1);
  const ex = exercises[curIdx];

  // Trocar de exercício centraliza a aba ativa no trilho e volta o conteúdo ao topo
  useEffect(() => {
    const tabs = tabsRef.current;
    const tab = tabs?.querySelector<HTMLElement>('[data-state="on"]');
    if (tabs && tab) tabs.scrollTo({ left: tab.offsetLeft - tabs.offsetLeft - (tabs.clientWidth - tab.offsetWidth) / 2 });
    bodyRef.current?.scrollTo({ top: 0 });
  }, [curIdx]);

  const fullEx = allExercises.find((x) => x.id === ex.id) ?? allExercises[0];

  const updateSet = (ei: number, si: number, patch: Partial<LiveSet>) => {
    const next = exercises.map((item, i) =>
      i !== ei
        ? item
        : {
            ...item,
            sets: item.sets.map((st, j) => (j !== si ? st : { ...st, ...patch })),
          },
    );
    onUpdateExercises(next);
  };

  const toggleSetDone = (ei: number, si: number) => {
    const item = exercises[ei];
    const st = item.sets[si];
    const willDone = !st.done;
    let isPr = false;
    if (willDone) {
      onTriggerRest();
      if (st.kind !== "W") {
        const rm = calc1RM(st.kg, st.reps);
        const doneRm = item.sets.filter((s, i) => s.done && s.kind !== "W" && i !== si).map((s) => calc1RM(s.kg, s.reps));
        const previousKg = previousBestKg(item.sets, si, allExercises.find((x) => x.id === item.id)?.pr);
        if (previousKg > 0 && st.kg > previousKg && st.reps > 0) {
          isPr = true;
          setPrRecord({ exercise: item.name, kg: st.kg, reps: st.reps, previousKg });
        } else if (rm > Math.max(item.bestRm1, ...doneRm)) {
          isPr = true;
          onToast(`Novo PR em ${item.name}! 1RM estimado: ${fmt1(rm)} kg`);
        }
      }
    }
    updateSet(ei, si, { done: willDone, pr: isPr });
  };

  const cycleKind = (ei: number, si: number) => {
    const k = exercises[ei].sets[si].kind;
    updateSet(ei, si, { kind: k === "W" ? "T" : k === "T" ? "F" : "W" });
  };

  const addSet = (ei: number) => {
    const item = exercises[ei];
    const last = item.sets[item.sets.length - 1] ?? { kg: 50, reps: 10 };
    const next = exercises.map((e, i) =>
      i !== ei
        ? e
        : {
            ...e,
            sets: [
              ...e.sets,
              {
                kind: "T" as const,
                prev: "—",
                kg: last.kg,
                reps: last.reps,
                rir: "1",
                done: false,
                pr: false,
              },
            ],
          },
    );
    onUpdateExercises(next);
  };

  const removeSet = (ei: number, si: number) => {
    const removed = exercises[ei].sets[si];
    if (!removed || exercises[ei].sets.length <= 1) return;
    const patchSets = (change: (sets: LiveSet[]) => LiveSet[]) =>
      onUpdateExercises((prev) => prev.map((e, i) => (i !== ei ? e : { ...e, sets: change(e.sets) })));

    patchSets((sets) => sets.filter((_, idx) => idx !== si));
    onToast(`Série ${si + 1} de ${shortExerciseName(exercises[ei].name)} removida`, () =>
      patchSets((sets) => [...sets.slice(0, si), removed, ...sets.slice(si)]),
    );
  };

  const handleSwap = (alt: ExerciseItem) => {
    if (swapIdx === null) return;
    const next = exercises.map((item, i) =>
      i !== swapIdx
        ? item
        : {
            ...item,
            id: alt.id,
            name: alt.name,
            primary: alt.primary,
            secondary: alt.secondary,
            equip: alt.equip,
            bestRm1: alt.rm1,
            note: alt.cue,
            // O histórico era do exercício trocado
            sets: item.sets.map((st) => ({ ...st, prev: "—" })),
          },
    );
    onUpdateExercises(next);
    setSwapIdx(null);
    onToast(`Exercício substituído por ${alt.name}`);
  };

  if (finished) {
    return (
      <WorkoutComplete
        sessionName={sessionName}
        elapsedSec={elapsedSec}
        exercises={exercises}
        library={allExercises}
        volume={totalVol}
        effectiveSets={effSets.length}
        isMobile={isMobile}
        onReopen={onReopen}
        onGoSummary={onGoSummary}
      />
    );
  }

  const swappingEx = swapIdx !== null ? exercises[swapIdx] : null;
  const swapCandidates = swappingEx ? allExercises.filter((e) => e.id !== swappingEx.id) : [];
  const samePrimary = swapCandidates.filter((e) => e.primary === swappingEx?.primary);
  // Sem outro exercício do mesmo músculo: oferece o que ainda não está no treino, com quem o trabalha como secundário primeiro
  const swapFallback = swapCandidates
    .filter((e) => !exercises.some((item) => item.id === e.id))
    .map((e) => ({ item: e, hitsMuscle: swappingEx ? e.secondary.includes(swappingEx.primary) : false }))
    .sort((a, b) => Number(b.hitsMuscle) - Number(a.hitsMuscle))
    .map(({ item }) => item);
  const isSwapFallback = samePrimary.length === 0;
  const swapAlternatives = isSwapFallback ? swapFallback : samePrimary;
  const swapMuscleName = swappingEx ? INITIAL_MUSCLES[swappingEx.primary].name : "";

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background">
      <h1 className="sr-only">Treino ao vivo</h1>
      {/* Cabeçalho enxuto do treino ao vivo (inspirado em Strong, Hevy e MacroFactor Workouts) */}
      <header className="flex shrink-0 flex-col border-b border-border bg-card">
        {/* Linha 1: Minimizar + Título e telemetria viva (tempo · séries · volume) + Wake Lock + Finalizar */}
        <div className="flex items-center justify-between gap-2.5 px-3 py-2.5 md:px-5">
          <div className="flex min-w-0 flex-1 items-center gap-2.5">
            <Button
              type="button"
              onClick={onBack}
              aria-label="Minimizar treino ao vivo"
              variant="secondary" size="icon" className="size-9 shrink-0"
            >
              <ChevronDown aria-hidden />
            </Button>
            <div className="min-w-0 flex-1">
              <div className="truncate text-sm font-semibold leading-tight text-foreground">
                {sessionName}
              </div>
              <div className="mt-0.5 flex items-center gap-1 overflow-hidden whitespace-nowrap text-xs tabular-nums text-muted-foreground">
                <span className="size-1.5 shrink-0 rounded-full bg-primary" aria-hidden />
                <span className="font-medium text-foreground">{fmtClock(elapsedSec)}</span>
                <span aria-hidden>·</span>
                <span>
                  {doneSets.length}/{allSets.length}
                  {!isMobile && " séries"}
                </span>
                <span aria-hidden>·</span>
                <span className="truncate">{fmtInt(totalVol)} kg</span>
              </div>
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <Button
              type="button"
              aria-pressed={wakeLockOn}
              aria-label="Tela ativa"
              onClick={() => {
                setWakeLockOn((v) => {
                  const next = !v;
                  onToast(next ? "Tela mantida ativa durante o treino" : "Bloqueio automático da tela restaurado");
                  return next;
                });
              }}
              title={wakeLockOn ? "Tela ativa (Screen Wake Lock ligado)" : "Ativar tela sempre ligada"}
              variant={wakeLockOn ? "secondary" : "ghost"} size="icon" className="relative size-9 shrink-0"
            >
              <Smartphone aria-hidden />
              {wakeLockOn && (
                <span
                  aria-hidden
                  className="absolute right-1.5 top-1.5 size-1.5 rounded-full bg-positive"
                />
              )}
            </Button>
            <Button
              size="sm"
              onClick={() => (pendingCount > 0 ? setConfirmFinish(true) : onFinish())}
              className="h-9 px-3.5 text-xs font-semibold"
            >
              Finalizar
            </Button>
          </div>
        </div>

        {/* Trilha fina contínua de progresso da sessão (sem ocupar uma linha inteira extra) */}
        <div
          className="h-[2.5px] w-full bg-muted/80"
          role="progressbar"
          aria-valuenow={sessionPct}
          aria-valuemin={0}
          aria-valuemax={100}
          aria-label="Progresso da sessão"
        >
          <div
            className="h-full bg-primary transition-[width] duration-300 ease-out"
            style={{ width: `${sessionPct}%` }}
          />
        </div>

        {/* Linha 2: Trilho inteligente de exercícios (ativo expandido com nome e progresso) + mapa muscular */}
        <div className="flex items-center justify-between gap-2 px-3 py-2 md:px-5">
          <ToggleGroup
            ref={tabsRef}
            type="single"
            value={String(curIdx)}
            onValueChange={(idx) => idx && setActiveIdx(Number(idx))}
            className="min-w-0 flex-1 justify-start gap-1.5 overflow-x-auto overscroll-x-contain p-0.5"
            aria-label="Exercícios da sessão"
          >
            {exercises.map((item, idx) => {
              const itemDone = item.sets.filter((s) => s.done).length;
              const allDone = itemDone === item.sets.length;
              const isCur = idx === curIdx;
              const shortLabel = shortExerciseName(item.name);

              return (
                <ToggleGroupItem
                  key={`${item.id}-${idx}`}
                  value={String(idx)}
                  title={item.name}
                  className={cn(
                    "h-9 shrink-0 gap-1.5 px-2.5 text-xs tabular-nums data-[state=on]:bg-primary/15 data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:hover:bg-primary/20 data-[state=on]:hover:text-foreground [&_svg]:size-2.5",
                    allDone
                      ? "bg-positive/15 text-positive hover:bg-positive/20 hover:text-positive"
                      : "bg-muted/55 text-muted-foreground hover:text-foreground",
                    isMobile && !isCur && "w-9 px-0",
                  )}
                >
                  <span
                    className={cn(
                      "flex size-4 shrink-0 items-center justify-center rounded-full text-[11px] font-semibold",
                      isCur
                        ? "bg-primary text-primary-foreground"
                        : allDone
                          ? "bg-positive text-background"
                          : "text-muted-foreground",
                    )}
                  >
                    {allDone && !isCur ? <Check className="size-2.5 stroke-[3]" aria-hidden /> : idx + 1}
                  </span>
                  {(isCur || !isMobile) && (
                    <span className="max-w-[118px] truncate">{shortLabel}</span>
                  )}
                  {isCur && (
                    <span className="text-[11px] font-medium">
                      {itemDone}/{item.sets.length}
                    </span>
                  )}
                </ToggleGroupItem>
              );
            })}
          </ToggleGroup>

          <MiniMuscleBadge
            primary={ex.primary}
            secondary={ex.secondary ?? fullEx.secondary}
            onClick={() => setMuscleMapOpen(true)}
          />
        </div>
      </header>

      {/* Corpo focado no exercício ativo (estilo openGym: vídeo no topo → metadados → séries) */}
      <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-32 pt-4 md:px-6">
        <div
          className={cn(
            "mx-auto grid gap-4",
            isMobile ? "max-w-lg grid-cols-1" : "max-w-5xl grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)] items-start",
          )}
        >
          {/* Coluna 1 (ou topo no mobile): Player limpo + ficha editorial concisa do exercício */}
          <div className="flex flex-col gap-3">
            {fullEx.frames.length > 0 && (!isMobile || demoOpen) && <ExerciseMediaPlayer
              onMinimize={isMobile ? () => setDemoOpen(false) : undefined}
              name={ex.name}
              frames={fullEx.frames}
              minimizable
              aspectClass={isMobile ? "aspect-[16/9]" : "aspect-[16/10]"}
            />}

            <div>
              {/* Só o que orienta a próxima série: meta e nota. Recorde, músculos e equipamento ficam no "···"; a última sessão, na coluna Anterior */}
              <div className="flex items-start justify-between gap-2.5">
                {fullEx.frames.length > 0 && isMobile && !demoOpen && (
                  <ButtonSurface
                    onClick={() => setDemoOpen(true)}
                    aria-label={`Mostrar demonstração de ${ex.name}`}
                    className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-muted [&_svg]:size-2.5"
                  >
                    <ExercisePhoto src={fullEx.frames[0]} className="size-full" />
                    <span className="absolute bottom-1 right-1 flex size-5 items-center justify-center rounded-full bg-black/65 text-white">
                      <Play className="size-2.5 fill-current" aria-hidden />
                    </span>
                  </ButtonSurface>
                )}
                <div className="min-w-0 flex-1">
                  <h2 className={cn("font-semibold tracking-tight text-foreground", isMobile ? "text-base leading-snug" : "text-lg")}>
                    {ex.name}
                  </h2>
                  <p className="mt-0.5 text-xs font-medium tabular-nums text-foreground">
                    Meta {ex.plan ?? `${ex.sets.length} × 8–10`}
                  </p>
                  {showSlices && ex.progressionCue ? (
                    <p className="mt-1 text-xs leading-snug text-muted-foreground">
                      <strong className="font-semibold text-foreground">Progressão dupla: </strong>
                      {ex.progressionCue}
                    </p>
                  ) : ex.note ? (
                    <p className="mt-1 text-xs leading-snug text-muted-foreground">{ex.note}</p>
                  ) : null}
                </div>

                <div className="flex shrink-0 items-center gap-1.5">
                  <Button
                    type="button"
                    onClick={() => setSwapIdx(curIdx)}
                    aria-label={`Substituir ${ex.name}`}
                    title="Substituir exercício"
                    variant="secondary" size="icon" className="relative size-9 shrink-0 after:absolute after:-inset-1"
                  >
                    <ArrowLeftRight aria-hidden />
                  </Button>
                  <Button
                    type="button"
                    onClick={() => onOpenDemo(fullEx)}
                    aria-label={`Ver recorde, músculos e execução de ${ex.name}`}
                    title="Recorde, músculos e execução"
                    variant="secondary" size="icon" className="relative size-9 shrink-0 after:absolute after:-inset-1"
                  >
                    <MoreHorizontal aria-hidden />
                  </Button>
                </div>
              </div>
            </div>
          </div>

          {/* Coluna 2 (ou abaixo no mobile): Tabela ergonômica de séries (Strong / Hevy / shadcn.io) */}
          <WorkoutSetTable
            exerciseId={ex.id}
            sets={ex.sets}
            bestRm1={ex.bestRm1}
            showRir={showRir}
            onToggleRir={() => setShowRir((v) => !v)}
            isMobile={isMobile}
            canPrev={curIdx > 0}
            canNext={curIdx < exercises.length - 1}
            nextExerciseName={exercises[curIdx + 1]?.name}
            onUpdateSet={(si, patch) => updateSet(curIdx, si, patch)}
            onToggleDone={(si) => toggleSetDone(curIdx, si)}
            onStartRest={restSec > 0 ? undefined : onTriggerRest}
            onCycleKind={(si) => cycleKind(curIdx, si)}
            onAddSet={() => addSet(curIdx)}
            onRemoveSet={(si) => removeSet(curIdx, si)}
            onPrevExercise={() => setActiveIdx((i) => Math.max(0, i - 1))}
            onNextExercise={() => setActiveIdx((i) => Math.min(exercises.length - 1, i + 1))}
          />
        </div>
      </div>

      {/* Timer flutuante de descanso */}
      {restSec > 0 && (
        <div
          role="timer"
          aria-label="Descanso entre séries"
          className="absolute bottom-[max(0.75rem,env(safe-area-inset-bottom))] left-1/2 z-30 flex w-[min(30rem,calc(100%-1.25rem))] -translate-x-1/2 items-center gap-2.5 overflow-hidden rounded-xl border border-primary/45 bg-[hsl(240_3%_10%)] px-3.5 py-2.5 text-[hsl(200_6%_94%)] shadow-lg"
        >
          <div className="absolute inset-x-0 top-0 h-[3px] bg-white/15">
            <div
              className="h-full bg-primary transition-[width] duration-300"
              style={{ width: `${Math.max(0, (restSec / Math.max(1, restTotal)) * 100)}%` }}
            />
          </div>
          <Timer className="size-4 shrink-0 text-[#ff8a3d]" aria-hidden />
          <span className="min-w-[3.75rem] text-lg font-semibold tabular-nums text-[#ff8a3d]">
            {fmtClock(restSec)}
          </span>
          {!isMobile && <span className="text-xs text-white/65">Descanso automático</span>}
          <div className="ml-auto flex items-center gap-1.5">
            <Button
              type="button"
              onClick={() => onAdjustRest(-15)}
              variant="outline" size="sm" className="h-10 border-white/20 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white"
            >
              -15s
            </Button>
            <Button
              type="button"
              onClick={() => onAdjustRest(15)}
              variant="outline" size="sm" className="h-10 border-white/20 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white"
            >
              +15s
            </Button>
            <Button
              type="button"
              onClick={onSkipRest}
              variant="outline" size="sm" className="h-10 border-white/20 bg-white/10 px-3 text-white hover:bg-white/20 hover:text-white"
            >
              Pular
            </Button>
          </div>
        </div>
      )}

      {/* Mapa de fadiga muscular expandido ao clicar na silhueta do cabeçalho */}
      <LiveMuscleFatigueDialog
        open={muscleMapOpen}
        onOpenChange={setMuscleMapOpen}
        sessionName={sessionName}
        activeExercise={ex}
        allExercises={allExercises}
        exercises={exercises}
      />

      {/* Encerrar com séries pendentes pede confirmação */}
      <Dialog open={confirmFinish} onOpenChange={setConfirmFinish}>
        <DialogContent
          onOpenAutoFocus={focusDialogTitle}
          className="w-[calc(100%-1.5rem)] max-w-sm rounded-2xl"
        >
          <DialogHeader className="pr-6 text-left">
            <DialogTitle {...dialogTitleProps} className={cn("leading-snug", dialogTitleFocusCls)}>
              Encerrar com {pendingCount} {pendingCount === 1 ? "série pendente" : "séries pendentes"}?
            </DialogTitle>
            <DialogDescription>
              {doneSets.length === 1 ? "A série concluída será salva." : `As ${doneSets.length} séries concluídas serão salvas.`}{" "}
              As pendentes ficam fora do volume.
            </DialogDescription>
          </DialogHeader>
          <div className="flex flex-col gap-2">
            <Button className="h-10" onClick={() => setConfirmFinish(false)}>
              Continuar treino
            </Button>
            <Button
              variant="outline"
              className="h-10"
              onClick={() => {
                setConfirmFinish(false);
                onFinish();
              }}
            >
              Encerrar agora
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      {/* Substituição rápida de exercício */}
      <Dialog open={swapIdx !== null} onOpenChange={(o) => !o && setSwapIdx(null)}>
        <DialogContent
          onOpenAutoFocus={focusDialogTitle}
          className="max-w-md overflow-hidden"
        >
          <DialogHeader className="pr-8">
            <DialogTitle {...dialogTitleProps} className={cn("leading-snug", dialogTitleFocusCls)}>
              Substituir {swappingEx?.name}
            </DialogTitle>
            <DialogDescription>
              {isSwapFallback
                ? `Não há outro exercício de ${swapMuscleName} na biblioteca. Estas são outras opções fora do treino de hoje.`
                : `Alternativas com o mesmo músculo primário (${swapMuscleName}) — aparelho ocupado não trava seu treino.`}
            </DialogDescription>
          </DialogHeader>
          <div className="flex max-h-[52vh] flex-col gap-2 overflow-y-auto">
            {swapAlternatives.length === 0 && (
              <EmptyResult
                title="Nenhuma alternativa disponível"
                description="Todos os exercícios da biblioteca já estão neste treino. Crie outro em Treinos → Biblioteca."
              />
            )}
            {swapAlternatives.map((alt) => (
              <ButtonSurface
                key={alt.id}
                onClick={() => handleSwap(alt)}
                className="flex items-center gap-3 rounded-xl border border-border bg-card p-2.5 text-left transition-colors hover:bg-accent"
              >
                <ExercisePhoto src={alt.frames[0]} className="size-12 rounded-lg border border-border" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-medium text-foreground">{alt.name}</div>
                  <div className="text-xs text-muted-foreground">
                    {isSwapFallback && `${INITIAL_MUSCLES[alt.primary].name} · `}
                    {alt.equip} · PR {alt.pr}
                  </div>
                </div>
                <Badge variant="chip" className="border-primary/40 bg-primary/10">
                  Usar
                </Badge>
              </ButtonSurface>
            ))}
          </div>
        </DialogContent>
      </Dialog>
      <PrCelebration record={prRecord} onClose={() => setPrRecord(null)} />
    </div>
  );
}
