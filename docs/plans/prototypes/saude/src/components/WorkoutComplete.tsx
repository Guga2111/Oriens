import { useEffect, useRef, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { ArrowRight, ChevronDown, Dumbbell, Pencil, Trophy } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Progress } from "@/components/ui/progress";
import { Button } from "@/components/ui/button";
import { Collapse } from "@/components/ui/collapse";
import { SuccessCheck } from "@/components/ui/success-check";
import { cn } from "@/lib/utils";
import { MusclePair } from "../anatomy/MusclePair";
import { bandLabel, fmtClock, fmtInt, type ExerciseItem } from "../data/healthFixtures";
import { fmtKg } from "../data/progression";
import { groupAt, letterOf, setVolume } from "../data/setFlow";
import { gainOverPrevious, projectWorkout } from "../data/workout";
import type { LiveExercise } from "../views/LiveWorkoutView";
import { EASE_OUT } from "./Celebration";
import { FinishCelebration } from "./FinishCelebration";
import { ButtonSurface } from "./ButtonSurface";

interface WorkoutCompleteProps {
  sessionName: string;
  elapsedSec: number;
  exercises: LiveExercise[];
  library: ExerciseItem[];
  volume: number;
  effectiveSets: number;
  isMobile: boolean;
  celebrating: boolean;
  onCelebrated: () => void;
  onReopen: () => void;
  onGoSummary: () => void;
}

/** Toca a abertura uma vez e entrega o relatório; com movimento reduzido vai direto a ele */
export function WorkoutComplete(props: WorkoutCompleteProps) {
  const { celebrating, onCelebrated, sessionName, exercises, volume } = props;
  const reduced = useReducedMotion();
  // Só anima a entrada do relatório quando ele vem da abertura
  const [entering] = useState(celebrating && !reduced);
  if (celebrating && !reduced) {
    const sets = exercises.flatMap((ex) => ex.sets);
    return (
      <FinishCelebration
        title={sessionName.replace(" — ", " · ")}
        done={sets.filter((set) => set.done).length}
        total={sets.length}
        volume={volume}
        onDone={onCelebrated}
      />
    );
  }
  return <Report {...props} entering={entering} />;
}

/** Um toque na linha mostra cada série */
function CompletedExercise({ exercise, frame, letter }: { exercise: LiveExercise; frame?: string; letter?: string }) {
  const [open, setOpen] = useState(false);
  const sets = exercise.sets.filter((set) => set.kind !== "W");
  const load = sets.reduce((sum, set) => sum + setVolume(set), 0);
  return (
    <div>
      <ButtonSurface aria-expanded={open} onClick={() => setOpen(!open)} className="flex w-full items-center gap-3 rounded-md py-2.5">
        <span className="relative flex size-11 shrink-0 items-center justify-center overflow-hidden rounded-lg bg-muted">
          <Dumbbell className="size-4 text-muted-foreground" aria-hidden />
          {frame && <img src={frame} alt="" className="absolute inset-0 size-full object-cover" onError={(event) => event.currentTarget.style.display = "none"} />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-sm font-medium">
            {letter && <span className="mr-1.5 font-semibold text-muted-foreground">{letter}</span>}
            {exercise.name}
          </span>
          <span className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs tabular-nums text-muted-foreground">
            <span>{sets.length ? `${sets.length} ${sets.length === 1 ? "série" : "séries"} · ${fmtInt(load)} kg` : "Aquecimento"}</span>
            {sets.some((set) => set.drops) && <span>· drop set</span>}
            {sets.some((set) => set.pr) && (
              <span className="inline-flex items-center gap-1 whitespace-nowrap font-medium text-now">
                <Trophy className="size-3.5" aria-hidden />
                PR alcançado
              </span>
            )}
          </span>
        </span>
        <ChevronDown className="t-chevron size-4 shrink-0 text-muted-foreground" aria-hidden />
      </ButtonSurface>
      <Collapse open={open}>
        <ol className="space-y-2 pb-3 pl-14 text-xs tabular-nums">
          {exercise.sets.map((set, i) => (
            <li key={i} className="flex items-center gap-2">
              <span className="text-muted-foreground">{set.kind === "W" ? "Aquecimento" : `Série ${i + 1}`}</span>
              <span>
                {set.kg.toLocaleString("pt-BR")} kg × {set.reps}
                {set.drops?.map((drop, d) => (
                  <span key={d}>
                    <span aria-hidden> → </span>
                    <span className="sr-only">, redução para </span>
                    {fmtKg(drop.kg)} × {drop.reps}
                  </span>
                ))}
              </span>
              {set.drops && <span className="text-muted-foreground">drop set</span>}
              {set.pr && set.kind !== "W" && <span className="font-semibold text-now">PR</span>}
            </li>
          ))}
        </ol>
      </Collapse>
    </div>
  );
}

function Report({
  sessionName, elapsedSec, exercises, library, volume, effectiveSets, isMobile, entering, onReopen, onGoSummary,
}: WorkoutCompleteProps & { entering: boolean }) {
  const titleRef = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    // O botão da abertura saiu da tela com o foco
    if (entering) titleRef.current?.focus({ preventScroll: true });
  }, [entering]);
  const enter = (order: number) =>
    entering
      ? { initial: { opacity: 0, y: 20 }, animate: { opacity: 1, y: 0 }, transition: { delay: 0.12 + order * 0.08, duration: 0.45, ease: EASE_OUT } }
      : {};
  const [title, subtitle] = sessionName.split(" — ");
  const completed = exercises
    .map((ex) => ({ ...ex, sets: ex.sets.filter((set) => set.done) }))
    .filter((ex) => ex.sets.length);
  const projection = projectWorkout(exercises, library);
  const muscles = Object.values(projection).filter((m) => m.sessionSets).sort((a, b) => b.sessionSets - a.sessionSets);
  const volumeGain = gainOverPrevious(completed.flatMap((ex) => ex.sets));
  const plannedSets = exercises.flatMap((ex) => ex.sets).filter((set) => set.kind !== "W").length;

  return (
    <div className="flex h-full min-h-0 flex-col bg-card text-card-foreground">
      <header className="flex h-app-header shrink-0 items-center justify-between border-b border-border px-4">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <SuccessCheck className="size-6 rounded-full bg-positive/15 p-1.5 text-positive" /> Treino concluído
        </div>
        <Button variant="ghost" size="sm" className="h-7 text-muted-foreground" onClick={onReopen}>
          <Pencil aria-hidden /> Editar sessão
        </Button>
      </header>

      <div className="min-h-0 flex-1 overflow-y-auto">
        <div className={cn("mx-auto max-w-4xl", isMobile ? "px-4 py-4" : "px-8 py-10")}>
          <motion.div {...enter(0)} data-summary className={cn(!isMobile && "flex items-end justify-between gap-10")}>
            <div className="min-w-0">
              <h1 ref={titleRef} tabIndex={-1} className="text-base font-semibold focus:outline-none">
                {title}
                {subtitle && <span className="font-normal text-muted-foreground"> · {subtitle}</span>}
              </h1>
              <p className={cn("font-semibold leading-none tabular-nums tracking-tight", isMobile ? "mt-5 text-5xl" : "mt-6 text-6xl")}>
                {fmtInt(volume)}
                <span className="ml-1.5 text-xl font-medium tracking-normal text-muted-foreground">kg</span>
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted-foreground">
                <span>Volume total</span>
                {volumeGain !== null && (
                  <>
                    <Badge variant={volumeGain > 0 ? "positive" : "secondary"} className="tabular-nums">
                      {volumeGain > 0 && "+"}{fmtInt(volumeGain)} kg
                    </Badge>
                    <span className="text-xs">vs. mesmas séries da última vez</span>
                  </>
                )}
              </div>
            </div>
            <dl className={cn("grid shrink-0 grid-cols-2 divide-x divide-border", isMobile && "mt-5 border-t border-border pt-4")}>
              {[
                { label: "Duração", value: fmtClock(elapsedSec) },
                { label: "Séries efetivas", value: effectiveSets, total: plannedSets },
              ].map(({ label, value, total }) => (
                <div key={label} className={cn("first:pl-0", isMobile ? "pl-4" : "px-8 last:pr-0")}>
                  <dt className="whitespace-nowrap text-xs text-muted-foreground">{label}</dt>
                  <dd className="mt-1 text-xl font-semibold tabular-nums tracking-tight">
                    {value}
                    {total !== undefined && <span className="text-sm font-medium text-muted-foreground"> de {total}</span>}
                  </dd>
                </div>
              ))}
            </dl>
          </motion.div>

          <div className={cn("border-t border-border", isMobile ? "mt-4 space-y-3 pt-4" : "mt-6 grid grid-cols-2 gap-10 pt-5")}>
            <motion.section {...enter(1)}>
              <h2 className="text-sm font-semibold">Exercícios realizados</h2>
              {!completed.length && <p className="mt-3 text-sm text-muted-foreground">Nenhuma série concluída.</p>}
              <div className="mt-1 divide-y divide-border">
                {completed.map((ex, index) => {
                  const group = groupAt(completed, index);
                  const row = (i: number, letter?: string) => (
                    <CompletedExercise key={i} exercise={completed[i]} letter={letter} frame={library.find((item) => item.id === completed[i].id)?.frames[0]} />
                  );
                  if (!group.length) return row(index);
                  if (group[0] !== index) return null;
                  return (
                    <section key={index} aria-label="Superset" className="py-2">
                      <h3 className="text-xs font-medium text-muted-foreground">Superset</h3>
                      <div className="mt-1 divide-y divide-border border-l-2 border-border pl-3">{group.map((i, position) => row(i, letterOf(position)))}</div>
                    </section>
                  );
                })}
              </div>
            </motion.section>

            {muscles.length > 0 && (
              <motion.section {...enter(2)} className={cn(isMobile && "border-t border-border pt-4")}>
                <h2 className="text-sm font-semibold">Prontidão após o treino</h2>
                <div className="mt-3 flex items-center gap-5">
                  <div className="flex shrink-0 gap-1">
                    <MusclePair
                      className={isMobile ? "h-32 w-16" : "h-36 w-[72px]"}
                      color={(id) => projection[id].sessionSets ? `var(--muscle-${projection[id].state})` : undefined}
                    />
                  </div>
                  <ul className="min-w-0 flex-1 space-y-2.5">
                    {muscles.map((m) => (
                      <li key={m.id} data-fatigue={m.state}>
                        <div className="flex justify-between gap-1 text-xs font-medium">
                          {m.name}<span className="tabular-nums">{m.pct}%</span>
                        </div>
                        <Progress value={m.pct} aria-label={m.name} className="mt-1 h-1.5 bg-muted" />
                        <div className="mt-1 text-2xs text-muted-foreground">
                          {bandLabel(m.state)}{m.recoveryHours > 0 && ` · ~${m.recoveryHours}h`}
                        </div>
                      </li>
                    ))}
                  </ul>
                </div>
              </motion.section>
            )}
          </div>
          {!isMobile && (
            <div className="mt-6 flex justify-end border-t border-border pt-5">
              <Button onClick={onGoSummary}>Voltar ao Resumo <ArrowRight aria-hidden /></Button>
            </div>
          )}
        </div>
      </div>
      {isMobile && (
        <footer className="shrink-0 border-t border-border px-4 py-3">
          <Button className="h-11 w-full" onClick={onGoSummary}>Voltar ao Resumo <ArrowRight aria-hidden /></Button>
        </footer>
      )}
    </div>
  );
}
