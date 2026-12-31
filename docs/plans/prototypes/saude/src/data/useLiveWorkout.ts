import { useEffect, useMemo, useState } from "react";
import type { LiveExercise } from "../views/LiveWorkoutView";
import {
  fmt1,
  INITIAL_MUSCLES,
  SESSIONS_HISTORY,
  shortExerciseName,
  shortSessionName,
  SLOT_EXERCISE_IDS,
  type ExerciseItem,
  type SessionRecord,
} from "./healthFixtures";
import { INITIAL_LIVE_EXERCISES, SAMPLE_ELAPSED_SEC, SAMPLE_SESSION } from "./liveSample";
import { buildWorkout, FREE_SESSION, projectWorkout } from "./workout";

type SessionPlan = { id: string; sets: string }[];
interface SessionRequest {
  name: string;
  plan?: SessionPlan;
}

const REST_SEC = 90;
const FREE_SETS = "3×10";
/** Hora simulada do protótipo */
const NOW_LABEL = "Hoje · 18:10";

/** A ficha de exemplo sem edição traz cargas e séries da última vez */
const isSamplePlan = ({ name, plan }: SessionRequest) =>
  name === SAMPLE_SESSION && (!plan || plan === SLOT_EXERCISE_IDS["pull-b"]);

function exercisesFor(request: SessionRequest, library: ExerciseItem[]): LiveExercise[] {
  if (isSamplePlan(request)) {
    return INITIAL_LIVE_EXERCISES.map((ex) => ({ ...ex, sets: ex.sets.map((s) => ({ ...s, done: false, pr: false })) }));
  }
  const slot = request.name.startsWith("Push A") ? SLOT_EXERCISE_IDS["push-a"] : [];
  return buildWorkout(request.plan ?? slot, library);
}

export const sessionTotals = (exercises: LiveExercise[]) => {
  const all = exercises.flatMap((ex) => ex.sets);
  const done = all.filter((s) => s.done);
  const effective = done.filter((s) => s.kind !== "W");
  return {
    total: all.length,
    done: done.length,
    effective: effective.length,
    volume: effective.reduce((sum, s) => sum + (Number(s.kg) || 0) * (Number(s.reps) || 0), 0),
  };
};

function toRecord(name: string, elapsedSec: number, exercises: LiveExercise[]): SessionRecord {
  const totals = sessionTotals(exercises);
  const prs = exercises.flatMap((ex) => ex.sets.filter((s) => s.pr && s.done).map((s) => `${shortExerciseName(ex.name)}: ${fmt1(s.kg)} kg × ${s.reps}`));
  return {
    id: crypto.randomUUID(),
    date: NOW_LABEL,
    name,
    dur: `${Math.max(1, Math.round(elapsedSec / 60))} min`,
    vol: totals.volume,
    sets: totals.effective,
    prNote: prs[prs.length - 1] ?? null,
    exercises,
  };
}

/** Sessão em andamento, descanso e histórico: a fonte única do que Resumo e Treinos mostram sobre o treino de hoje */
export function useLiveWorkout({
  library,
  onOpen,
  onLeave,
  onToast,
}: {
  library: ExerciseItem[];
  onOpen: () => void;
  onLeave: () => void;
  onToast: (msg: string) => void;
}) {
  /** A abertura da conclusão toca uma vez por treino terminado */
  const [celebrating, setCelebrating] = useState(false);
  const [status, setStatus] = useState<"active" | "finished" | "none">("active");
  const [name, setName] = useState(SAMPLE_SESSION);
  const [exercises, setExercises] = useState<LiveExercise[]>(INITIAL_LIVE_EXERCISES);
  const [elapsedSec, setElapsedSec] = useState(SAMPLE_ELAPSED_SEC);
  const [activeIdx, setActiveIdx] = useState(0);
  const [rest, setRest] = useState({ sec: 74, total: REST_SEC });
  const [history, setHistory] = useState<SessionRecord[]>(SESSIONS_HISTORY);
  /** Sessão pedida enquanto outra está em andamento: espera a confirmação */
  const [pending, setPending] = useState<SessionRequest | null>(null);

  const active = status === "active";
  const totals = sessionTotals(exercises);

  useEffect(() => {
    // Segue contando com o treino minimizado
    if (!active) return;
    const id = setInterval(() => {
      setElapsedSec((s) => s + 1);
      setRest((r) => (r.sec > 0 ? { ...r, sec: r.sec - 1 } : r));
    }, 1000);
    return () => clearInterval(id);
  }, [active]);

  const stopRest = () => setRest({ sec: 0, total: REST_SEC });

  const begin = (request: SessionRequest) => {
    setExercises(exercisesFor(request, library));
    setName(request.name);
    setActiveIdx(0);
    setElapsedSec(0);
    stopRest();
    setStatus("active");
    onOpen();
  };

  /** Continua a sessão aberta ou começa outra; com treino em andamento, pergunta antes */
  const start = (label: string = active ? name : SAMPLE_SESSION, plan?: SessionPlan) => {
    if (active && label === name) onOpen();
    else if (active && exercises.length > 0) setPending({ name: label, plan });
    else begin({ name: label, plan });
  };

  const save = () => setHistory((prev) => [toRecord(name, elapsedSec, exercises), ...prev]);

  const confirmSwitch = () => {
    if (!pending) return;
    if (totals.done > 0) {
      save();
      onToast(`${shortSessionName(name)} salvo no histórico`);
    }
    begin(pending);
    setPending(null);
  };

  const discard = () => {
    setStatus("none");
    stopRest();
    onLeave();
  };

  const finish = () => {
    if (totals.done === 0) return discard();
    save();
    setStatus("finished");
    setCelebrating(true);
    stopRest();
  };

  const reopen = () => {
    // Só a tela de conclusão reabre, então o registro a refazer é sempre o último
    setHistory((prev) => prev.slice(1));
    setStatus("active");
  };

  /** Leva a um exercício: no treino em andamento, entrando nele se faltar, ou num treino livre novo */
  const train = (ex: ExerciseItem) => {
    const plan = [{ id: ex.id, sets: FREE_SETS }];
    if (!active) return begin({ name: FREE_SESSION, plan });
    const index = exercises.findIndex((item) => item.id === ex.id);
    if (index < 0) {
      setExercises([...exercises, ...buildWorkout(plan, library)]);
      onToast(`${ex.name} entrou no treino`);
    }
    setActiveIdx(index < 0 ? exercises.length : index);
    onOpen();
  };

  /** Atalho de revisão da barra do protótipo: reabre a sessão de exemplo */
  const resetSample = () => {
    if (active) return;
    setExercises(INITIAL_LIVE_EXERCISES);
    setName(SAMPLE_SESSION);
    setElapsedSec(SAMPLE_ELAPSED_SEC);
    setActiveIdx(0);
    setStatus("active");
  };

  const today = useMemo(() => history.filter((s) => s.exercises), [history]);
  const muscles = useMemo(() => {
    const updated = { ...INITIAL_MUSCLES };
    if (!today.length) return updated;
    for (const group of Object.values(projectWorkout(today.flatMap((s) => s.exercises ?? []), library))) {
      if (!group.sessionSets) continue;
      updated[group.id] = {
        ...updated[group.id],
        rec: group.pct,
        sets: group.sessionSets,
        elapsedH: 0,
        windowH: group.recoveryHours,
        last: `Agora · ${shortSessionName(today[0].name)}`,
        exercises: group.exercises,
      };
    }
    return updated;
  }, [today, library]);

  return {
    finished: status === "finished",
    celebrating,
    endCelebration: () => setCelebrating(false),
    activeSession: active ? name : null,
    name,
    exercises,
    setExercises,
    elapsedSec,
    activeIdx,
    setActiveIdx,
    totals,
    history,
    today,
    muscles,
    rest: {
      ...rest,
      start: () => setRest({ sec: REST_SEC, total: REST_SEC }),
      adjust: (delta: number) => setRest((r) => ({ sec: Math.max(5, r.sec + delta), total: Math.max(r.total, r.sec + delta) })),
      skip: () => setRest((r) => ({ ...r, sec: 0 })),
    },
    pending,
    cancelSwitch: () => setPending(null),
    confirmSwitch,
    start,
    finish,
    reopen,
    discard,
    train,
    resetSample,
  };
}

export type LiveWorkout = ReturnType<typeof useLiveWorkout>;
