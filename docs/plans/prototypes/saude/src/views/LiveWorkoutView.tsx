import { useEffect, useRef, useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyTitle } from "@/components/ui/empty";
import { cn } from "@/lib/utils";
import { AddExercisesDialog } from "../components/AddExercisesDialog";
import { ActiveExercise } from "../components/live/ActiveExercise";
import { FinishDialog } from "../components/live/FinishDialog";
import { LiveHeader } from "../components/live/LiveHeader";
import { RestTimer } from "../components/live/RestTimer";
import { SuggestionCard } from "../components/live/SuggestionCard";
import { SupersetStrip } from "../components/live/SupersetStrip";
import { SwapExerciseDialog } from "../components/live/SwapExerciseDialog";
import { LiveMuscleFatigueDialog } from "../components/LiveMuscleFatigueDialog";
import { PrCelebration, type PrRecord } from "../components/PrCelebration";
import { WorkoutComplete } from "../components/WorkoutComplete";
import { WorkoutSetTable } from "../components/WorkoutSetTable";
import { calc1RM, fmt1, shortExerciseName, type ExerciseItem, type MuscleId } from "../data/healthFixtures";
import type { LiveWorkout } from "../data/useLiveWorkout";
import type { LastSet, Progression } from "../data/progression";
import { afterSet, groupAt, joinGroup, joinTarget, leaveGroup } from "../data/setFlow";
import { buildWorkout, planDrops, previousBestKg } from "../data/workout";

export interface LiveSet {
  kind: "W" | "T" | "F";
  prev: string;
  kg: number;
  reps: number;
  rir: string;
  done: boolean;
  pr: boolean;
  /** Sem histórico, a carga fica em branco até a pessoa informar */
  noLoad?: boolean;
  /** A pessoa mudou o que veio preenchido: a sugestão não mexe nesta série */
  typed?: boolean;
  /** Reduções do drop set, feitas logo depois e sem descanso; a série e elas valem 1 */
  drops?: { kg: number; reps: number; prev: string }[];
}

export interface LiveExercise {
  id: string;
  name: string;
  primary: MuscleId;
  secondary?: MuscleId[];
  equip?: string;
  plan?: string;
  /** Vizinhos com o mesmo grupo formam um superset */
  group?: string;
  progression?: Progression;
  last?: LastSet[];
  suggestion?: "open" | "used" | "ignored";
  note: string;
  bestRm1: number;
  sets: LiveSet[];
}

const NEXT_KIND = { W: "T", T: "F", F: "W" } as const;

interface LiveWorkoutViewProps {
  live: LiveWorkout;
  allExercises: ExerciseItem[];
  isMobile: boolean;
  showSlices: boolean;
  onBack: () => void;
  onGoSummary: () => void;
  onOpenDemo: (ex: ExerciseItem) => void;
  onToast: (msg: string, undo?: () => void) => void;
}

/** Edições da sessão: séries, troca, entrada e saída de exercícios */
function useSessionEdits({ live, allExercises, slice2, onToast, onAdvance }: Pick<LiveWorkoutViewProps, "live" | "allExercises" | "onToast"> & { slice2: boolean; onAdvance: (index: number) => void }) {
  const { exercises, setExercises, setActiveIdx } = live;
  const [prRecord, setPrRecord] = useState<PrRecord | null>(null);

  const patchExercise = (index: number, change: (ex: LiveExercise) => LiveExercise) =>
    setExercises((prev) => prev.map((ex, i) => (i === index ? change(ex) : ex)));
  const patchSets = (index: number, change: (sets: LiveSet[]) => LiveSet[]) => patchExercise(index, (ex) => ({ ...ex, sets: change(ex.sets) }));
  const updateSet = (index: number, setIdx: number, patch: Partial<LiveSet>) =>
    patchSets(index, (sets) => sets.map((s, i) => (i === setIdx ? { ...s, ...patch } : s)));
  /** O que a pessoa digita ou ajusta: a sugestão não mexe mais nesta série */
  const typeSet = (index: number, setIdx: number, patch: Partial<LiveSet>) => {
    const set = exercises[index].sets[setIdx];
    const changed = (patch.kg !== undefined && patch.kg !== set.kg) || (patch.reps !== undefined && patch.reps !== set.reps);
    updateSet(index, setIdx, { ...patch, typed: set.typed || changed, noLoad: patch.kg === undefined && set.noLoad });
  };

  /** Carga maior que a melhor já feita comemora; 1RM estimado maior só avisa */
  const checkRecord = (item: LiveExercise, setIdx: number) => {
    const set = item.sets[setIdx];
    if (set.kind === "W") return false;
    const previousKg = previousBestKg(item.sets, setIdx, allExercises.find((x) => x.id === item.id)?.pr);
    if (previousKg > 0 && set.kg > previousKg && set.reps > 0) {
      setPrRecord({ exercise: item.name, kg: set.kg, reps: set.reps, previousKg });
      return true;
    }
    // A primeira vez em um exercício não comemora
    if (!item.bestRm1) return false;
    const rm = calc1RM(set.kg, set.reps);
    const others = item.sets.filter((s, i) => s.done && s.kind !== "W" && i !== setIdx).map((s) => calc1RM(s.kg, s.reps));
    if (rm <= Math.max(item.bestRm1, ...others)) return false;
    onToast(`Novo PR em ${item.name}! 1RM estimado: ${fmt1(rm)} kg`);
    return true;
  };

  return {
    prRecord,
    closePr: () => setPrRecord(null),
    updateSet: typeSet,
    toggleDone: (index: number, setIdx: number) => {
      const item = exercises[index];
      const done = !item.sets[setIdx].done;
      updateSet(index, setIdx, { done, pr: done && checkRecord(item, setIdx) });
      if (!done) return;
      const after = exercises.map((ex, i) => (i === index ? { ...ex, sets: ex.sets.map((s, j) => (j === setIdx ? { ...s, done } : s)) } : ex));
      // Aquecimento fica fora da volta
      const next = item.sets[setIdx].kind === "W" ? { rest: true, index } : afterSet(after, index);
      if (next.rest) live.rest.start();
      else live.rest.skip();
      if (next.index !== index) onAdvance(next.index);
    },
    cycleKind: (index: number, setIdx: number) => {
      const { kind, drops } = exercises[index].sets[setIdx];
      // Aquecimento não tem redução
      updateSet(index, setIdx, { kind: drops && kind === "F" ? "T" : NEXT_KIND[kind] });
    },
    applySuggestion: (index: number, suggested: { kg: number; reps: number }[]) => {
      const before = exercises[index];
      const work = before.sets.filter((s) => s.kind !== "W");
      patchExercise(index, (ex) => ({
        ...ex,
        suggestion: "used",
        sets: ex.sets.map((s) => {
          const next = suggested[work.indexOf(s)];
          return next && !s.done && !s.typed ? { ...s, ...next } : s;
        }),
      }));
      onToast("Sugestão aplicada às séries por fazer", () => patchExercise(index, () => before));
    },
    ignoreSuggestion: (index: number) => {
      patchExercise(index, (ex) => ({ ...ex, suggestion: "ignored" }));
      onToast("Sugestão ignorada neste treino", () => patchExercise(index, (ex) => ({ ...ex, suggestion: "open" })));
    },
    makeDrop: (index: number) => {
      const setIdx = exercises[index].sets.findIndex((s) => !s.done && s.kind !== "W" && !s.drops);
      if (setIdx < 0) return;
      updateSet(index, setIdx, { drops: planDrops(exercises[index].sets[setIdx], 1) });
      onToast(`A série ${setIdx + 1} virou drop set`, () => updateSet(index, setIdx, { drops: undefined }));
    },
    join: (index: number, target: number) => {
      setExercises((prev) => joinGroup(prev, index, target));
      onToast(`Superset com ${shortExerciseName(exercises[target].name)}, só neste treino`, () => setExercises(exercises));
    },
    leave: (index: number) => {
      const next = leaveGroup(exercises, index);
      setExercises(next);
      setActiveIdx(next.findIndex((ex) => ex.id === exercises[index].id));
      onToast(`${shortExerciseName(exercises[index].name)} saiu do superset`, () => setExercises(exercises));
    },
    addSet: (index: number) =>
      patchSets(index, (sets) => {
        const last = sets[sets.length - 1];
        return [...sets, { kind: "T", prev: "—", kg: last?.kg ?? 0, reps: last?.reps ?? 10, rir: "1", done: false, pr: false }];
      }),
    removeSet: (index: number, setIdx: number) => {
      const { sets, name } = exercises[index];
      const removed = sets[setIdx];
      if (!removed || sets.length <= 1) return;
      patchSets(index, (prev) => prev.filter((_, i) => i !== setIdx));
      onToast(`Série ${setIdx + 1} de ${shortExerciseName(name)} removida`, () =>
        patchSets(index, (prev) => [...prev.slice(0, setIdx), removed, ...prev.slice(setIdx)]),
      );
    },
    swap: (index: number, alt: ExerciseItem) => {
      const original = exercises[index];
      const pending = original.sets.filter((s) => !s.done);
      const keep = pending.length < original.sets.length;
      // Como no app: parte da última vez do exercício novo, com as séries que faltavam ou 3
      const fresh = buildWorkout([{ id: alt.id, sets: `${pending.length || 3}×10` }], allExercises, true)[0].sets;
      const replacement: LiveExercise = {
        ...original,
        id: alt.id,
        name: alt.name,
        primary: alt.primary,
        secondary: alt.secondary,
        equip: alt.equip,
        bestRm1: alt.rm1,
        note: alt.cue,
        // A progressão é do exercício da ficha, e o histórico era do trocado
        progression: undefined,
        last: undefined,
        suggestion: undefined,
        sets: fresh.map((s, i) => ({ ...s, kind: pending[i]?.kind ?? s.kind, drops: pending[i]?.drops && planDrops(s, pending[i].drops.length) })),
      };
      // As séries feitas ficam no original; o novo entra logo depois, no mesmo superset, com as que faltavam
      setExercises((prev) => [...prev.slice(0, index), ...(keep ? [{ ...original, sets: original.sets.filter((s) => s.done) }] : []), replacement, ...prev.slice(index + 1)]);
      if (keep) setActiveIdx(index + 1);
      onToast(`Exercício substituído por ${alt.name}`);
    },
    addExercises: (ids: string[]) => {
      setExercises([...exercises, ...buildWorkout(ids.map((id) => ({ id, sets: "3×10" })), allExercises, slice2)]);
      setActiveIdx(exercises.length);
    },
    removeExercise: (index: number) => {
      const removed = exercises[index];
      setExercises((prev) => prev.filter((_, i) => i !== index));
      setActiveIdx(Math.max(0, index - 1));
      onToast(`${removed.name} saiu do treino`, () => {
        setExercises((prev) => [...prev.slice(0, index), removed, ...prev.slice(index)]);
        setActiveIdx(index);
      });
    },
  };
}

function EmptySession({ isMobile, onAdd }: { isMobile: boolean; onAdd: () => void }) {
  return (
    <Empty className="mx-auto max-w-lg flex-none border border-dashed">
      <EmptyHeader>
        <EmptyTitle className="text-base">Monte o treino na hora</EmptyTitle>
        <EmptyDescription>Escolha o que vai fazer agora. Dá para adicionar mais durante o treino.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent>
        <Button className={cn(isMobile && "h-11")} onClick={onAdd}>
          <Plus aria-hidden />
          Adicionar exercícios
        </Button>
      </EmptyContent>
    </Empty>
  );
}

export function LiveWorkoutView({ live, allExercises, isMobile, showSlices, onBack, onGoSummary, onOpenDemo, onToast }: LiveWorkoutViewProps) {
  const { exercises, totals, rest, setActiveIdx } = live;
  const bodyRef = useRef<HTMLDivElement>(null);
  const [showRir, setShowRir] = useState(true);
  const [dialog, setDialog] = useState<"muscles" | "swap" | "add" | "finish" | null>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  /** Anúncio da passagem automática dentro do superset */
  const [advance, setAdvance] = useState("");
  const edits = useSessionEdits({
    live,
    allExercises,
    slice2: showSlices,
    onToast,
    onAdvance: (index) => {
      setActiveIdx(index);
      setAdvance(`Agora ${exercises[index].name}, série ${exercises[index].sets.filter((s) => s.done).length + 1}`);
    },
  });

  const current = Math.min(live.activeIdx, exercises.length - 1);
  // Treino livre começa sem nenhum exercício
  const exercise: LiveExercise | undefined = exercises[current];
  const pending = totals.total - totals.done;
  const close = () => setDialog(null);
  const joinable = exercise ? joinTarget(exercises, current) : null;

  useEffect(() => {
    bodyRef.current?.scrollTo({ top: 0 });
  }, [current]);
  useEffect(() => {
    // O botão que concluiu a série saiu da tela com o foco
    if (!advance) return;
    titleRef.current?.focus({ preventScroll: true });
    const id = setTimeout(() => setAdvance(""), 1500);
    return () => clearTimeout(id);
  }, [advance]);

  if (live.finished) {
    return (
      <WorkoutComplete
        sessionName={live.name}
        elapsedSec={live.elapsedSec}
        exercises={exercises}
        library={allExercises}
        volume={totals.volume}
        effectiveSets={totals.effective}
        isMobile={isMobile}
        celebrating={live.celebrating}
        onCelebrated={live.endCelebration}
        onReopen={live.reopen}
        onGoSummary={onGoSummary}
      />
    );
  }

  return (
    <div className="relative flex h-full min-h-0 flex-col bg-background">
      <h1 className="sr-only">Treino ao vivo</h1>
      <p role="status" className="sr-only">{advance}</p>
      <LiveHeader
        live={live}
        current={current}
        isMobile={isMobile}
        onBack={onBack}
        onFinish={() => (pending > 0 ? setDialog("finish") : live.finish())}
        onAdd={() => setDialog("add")}
        onOpenMuscles={() => setDialog("muscles")}
        onToast={onToast}
      />

      <div ref={bodyRef} className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-3 pb-32 pt-4 md:px-6">
        {!exercise ? (
          <EmptySession isMobile={isMobile} onAdd={() => setDialog("add")} />
        ) : (
          <div
            className={cn(
              "mx-auto grid max-w-lg grid-cols-1 items-start gap-4",
              !isMobile && "desktop:max-w-5xl desktop:grid-cols-[minmax(0,0.95fr)_minmax(0,1.05fr)]",
            )}
          >
            <ActiveExercise
              exercise={exercise}
              details={allExercises.find((x) => x.id === exercise.id)}
              isMobile={isMobile}
              titleRef={titleRef}
              onSwap={() => setDialog("swap")}
              onOpenDemo={onOpenDemo}
            />
            <div className="flex min-w-0 flex-col gap-3">
              <SupersetStrip exercises={exercises} current={current} isMobile={isMobile} onGo={setActiveIdx} />
              <SuggestionCard
                exercise={exercise}
                isMobile={isMobile}
                onUse={(sets) => edits.applySuggestion(current, sets)}
                onIgnore={() => edits.ignoreSuggestion(current)}
              />
              <WorkoutSetTable
                exerciseId={exercise.id}
                sets={exercise.sets}
                bestRm1={exercise.bestRm1}
                showRir={showRir}
                onToggleRir={() => setShowRir((v) => !v)}
                isMobile={isMobile}
                canPrev={current > 0}
                nextExerciseName={exercises[current + 1]?.name}
                onUpdateSet={(setIdx, patch) => edits.updateSet(current, setIdx, patch)}
                onToggleDone={(setIdx) => edits.toggleDone(current, setIdx)}
                onStartRest={rest.sec > 0 ? undefined : rest.start}
                onCycleKind={(setIdx) => edits.cycleKind(current, setIdx)}
                onAddSet={() => edits.addSet(current)}
                onRemoveSet={(setIdx) => edits.removeSet(current, setIdx)}
                onPrevExercise={() => setActiveIdx(Math.max(0, current - 1))}
                onNextExercise={() => setActiveIdx(Math.min(exercises.length - 1, current + 1))}
                onAddExercise={() => setDialog("add")}
              />
            </div>
          </div>
        )}
      </div>

      <RestTimer rest={rest} isMobile={isMobile} />

      {exercise && (
        <LiveMuscleFatigueDialog
          open={dialog === "muscles"}
          onOpenChange={(open) => setDialog(open ? "muscles" : null)}
          sessionName={live.name}
          activeExercise={exercise}
          allExercises={allExercises}
          exercises={exercises}
        />
      )}
      <AddExercisesDialog
        open={dialog === "add"}
        onOpenChange={(open) => setDialog(open ? "add" : null)}
        available={allExercises.filter((item) => !exercises.some((e) => e.id === item.id))}
        onAdd={edits.addExercises}
      />
      <FinishDialog open={dialog === "finish"} done={totals.done} pending={pending} onOpenChange={(open) => setDialog(open ? "finish" : null)} onFinish={live.finish} />
      <SwapExerciseDialog
        target={dialog === "swap" ? (exercise ?? null) : null}
        session={exercises}
        library={allExercises}
        onClose={close}
        onSwap={(alt) => {
          edits.swap(current, alt);
          close();
        }}
        onRemove={() => {
          edits.removeExercise(current);
          close();
        }}
        setup={
          showSlices && exercise
            ? {
                joinName: joinable === null ? undefined : shortExerciseName(exercises[joinable].name),
                onJoin: () => {
                  if (joinable !== null) edits.join(current, joinable);
                  close();
                },
                onLeave: groupAt(exercises, current).length
                  ? () => {
                      edits.leave(current);
                      close();
                    }
                  : undefined,
                onDrop: exercise.sets.some((s) => !s.done && s.kind !== "W" && !s.drops)
                  ? () => {
                      edits.makeDrop(current);
                      close();
                    }
                  : undefined,
              }
            : undefined
        }
      />
      <PrCelebration record={edits.prRecord} onClose={edits.closePr} />
    </div>
  );
}
