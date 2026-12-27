import { useMemo, useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./ResponsiveModal";
import { ButtonSurface } from "./ButtonSurface";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { bodyBack } from "../anatomy/bodyBack";
import { bodyFront } from "../anatomy/bodyFront";
import type { BodyPart, BodySlug } from "../anatomy/types";
import {
  bandLabel,
  fmt1,
  INITIAL_MUSCLES,
  type ExerciseItem,
  type MuscleId,
} from "../data/healthFixtures";
import { projectWorkout } from "../data/workout";
import type { LiveExercise } from "../views/LiveWorkoutView";

const segmentCls =
  "h-10 rounded-lg text-xs text-muted-foreground hover:text-foreground data-[state=on]:bg-card data-[state=on]:text-foreground data-[state=on]:shadow-sm data-[state=on]:hover:bg-card data-[state=on]:hover:text-foreground";

const SLUG_TO_MUSCLE: Partial<Record<BodySlug, MuscleId>> = {
  chest: "CHEST",
  deltoids: "SHOULDERS",
  biceps: "BICEPS",
  triceps: "TRICEPS",
  abs: "CORE",
  obliques: "CORE",
  trapezius: "BACK",
  "upper-back": "BACK",
  "lower-back": "BACK",
  gluteal: "GLUTES",
  quadriceps: "QUADS",
  adductors: "QUADS",
  hamstring: "HAMSTRINGS",
  calves: "CALVES",
  tibialis: "CALVES",
};

interface LiveMuscleFatigueDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sessionName: string;
  activeExercise: LiveExercise;
  allExercises: ExerciseItem[];
  exercises: LiveExercise[];
}

type MapMode = "fatigue" | "exercise";

/**
 * Dialog expansível do mapa anatômico de fadiga durante o Treino ao Vivo:
 * - Modo "Fadiga + sessão": combina a prontidão atual dos 10 grupos musculares com
 *   o impacto em tempo real das séries efetivas já concluídas na sessão.
 * - Modo "Exercício": destaca primário (1,0×) e secundários (0,5×) do exercício em foco.
 * - Toque em qualquer músculo do corpo (frente ou costas) para inspecionar detalhes.
 */
export function LiveMuscleFatigueDialog({
  open,
  onOpenChange,
  sessionName,
  activeExercise,
  allExercises,
  exercises,
}: LiveMuscleFatigueDialogProps) {
  const [mode, setMode] = useState<MapMode>("fatigue");
  const [selected, setSelected] = useState<MuscleId>(activeExercise.primary);

  const activeFull = allExercises.find((e) => e.id === activeExercise.id);
  const activeSecondary = activeExercise.secondary ?? activeFull?.secondary ?? [];

  const projected = useMemo(() => projectWorkout(exercises, allExercises), [exercises, allExercises]);

  const workedMuscles = useMemo(
    () =>
      (Object.values(projected) as Array<(typeof projected)[MuscleId]>)
        .filter((m) => m.sessionSets > 0 || m.id === activeExercise.primary)
        .sort((a, b) => b.sessionSets - a.sessionSets || a.pct - b.pct),
    [projected, activeExercise.primary],
  );

  const selectedInfo = projected[selected];

  const getFill = (mid?: MuscleId) => {
    if (!mid) return "hsl(var(--muted-foreground) / 0.2)";
    if (mode === "exercise") {
      if (mid === activeExercise.primary) return "hsl(var(--primary))";
      if (activeSecondary.includes(mid)) return "hsl(var(--now) / 0.85)";
      return "hsl(var(--muted-foreground) / 0.2)";
    }
    return `var(--muscle-${projected[mid].state})`;
  };

  const renderSide = (side: "front" | "back", parts: BodyPart[]) => {
    const vb = side === "front" ? "40 70 644 1310" : "764 70 644 1310";
    return (
      <div className="flex flex-col items-center gap-1.5">
        <svg
          viewBox={vb}
          className="h-44 w-auto select-none overflow-visible sm:h-52"
          role="group"
          aria-label={side === "front" ? "Corpo anatômico — frente" : "Corpo anatômico — costas"}
        >
          {parts.map((part, idx) => {
            const mid = part.slug ? SLUG_TO_MUSCLE[part.slug] : undefined;
            const paths = [
              ...(part.path?.common ?? []),
              ...(part.path?.left ?? []),
              ...(part.path?.right ?? []),
            ];
            if (!paths.length) return null;
            const isSelected = Boolean(mid && mid === selected);
            const interactive = Boolean(mid);

            return (
              <g
                key={`${part.slug ?? "part"}-${idx}`}
                onClick={mid ? () => setSelected(mid) : undefined}
                className={cn(interactive && "muscle-target cursor-pointer transition-opacity hover:opacity-85")}
                role={interactive ? "button" : undefined}
                tabIndex={interactive ? 0 : undefined}
                aria-label={mid ? `${INITIAL_MUSCLES[mid].name}: ${projected[mid].pct}% pronto` : undefined}
                onKeyDown={
                  mid
                    ? (e) => {
                        if (e.key === "Enter" || e.key === " ") {
                          e.preventDefault();
                          setSelected(mid);
                        }
                      }
                    : undefined
                }
              >
                {paths.map((d, pi) => (
                  <path
                    key={pi}
                    d={d}
                    fill={getFill(mid)}
                    stroke={isSelected ? "hsl(var(--foreground))" : "hsl(var(--card))"}
                    strokeWidth={isSelected ? 7 : 3.5}
                    strokeLinejoin="round"
                  />
                ))}
              </g>
            );
          })}
        </svg>
        <span className="text-[11px] font-medium text-muted-foreground">
          {side === "front" ? "Frente" : "Costas"}
        </span>
      </div>
    );
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className="flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-4 overflow-y-auto rounded-2xl border-border/80 bg-card shadow-2xl focus:outline-none"
      >
        <DialogHeader className="text-left">
          <DialogTitle {...dialogTitleProps} className={dialogTitleFocusCls}>Mapa de fadiga muscular</DialogTitle>
          <DialogDescription>
            {sessionName} · toque em qualquer músculo para inspecionar o impacto ao vivo
          </DialogDescription>
        </DialogHeader>

        {/* Alternador de visão */}
        <ToggleGroup
          type="single"
          value={mode}
          onValueChange={(next) => {
            if (!next) return;
            setMode(next as typeof mode);
            if (next === "exercise") setSelected(activeExercise.primary);
          }}
          aria-label="Modo de visualização muscular"
          className="grid grid-cols-2 rounded-xl bg-muted/70 p-1"
        >
          <ToggleGroupItem value="fatigue" className={segmentCls}>
            Fadiga + sessão
          </ToggleGroupItem>
          <ToggleGroupItem value="exercise" className={segmentCls}>
            Exercício atual
          </ToggleGroupItem>
        </ToggleGroup>

        {/* Palco anatômico interativo frente & costas */}
        <div className="flex flex-col items-center gap-3 rounded-xl bg-muted/40 px-4 py-4">
          <div className="flex items-center justify-center gap-6 sm:gap-10">
            {renderSide("front", bodyFront)}
            {renderSide("back", bodyBack)}
          </div>

          {/* Legenda coerente com o modo ativo */}
          {mode === "fatigue" ? (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span data-fatigue="fatigued" className="size-2.5 rounded-full bg-primary" />
                Fatigado
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span data-fatigue="recovering" className="size-2.5 rounded-full bg-primary" />
                Em recuperação
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span data-fatigue="ready" className="size-2.5 rounded-full bg-primary" />
                Pronto
              </span>
            </div>
          ) : (
            <div className="flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
              <span className="inline-flex items-center gap-1.5">
                <span className="size-2.5 rounded-full bg-primary" />
                Primário (1,0×): <strong className="text-foreground">{INITIAL_MUSCLES[activeExercise.primary].name}</strong>
              </span>
              {activeSecondary.length > 0 && (
                <span className="inline-flex items-center gap-1.5">
                  <span className="size-2.5 rounded-full bg-now" />
                  Secundário (0,5×):{" "}
                  <strong className="text-foreground">
                    {activeSecondary.map((m) => INITIAL_MUSCLES[m].name).join(", ")}
                  </strong>
                </span>
              )}
            </div>
          )}
        </div>

        {/* Detalhe do músculo selecionado */}
        <div className="flex items-center justify-between gap-3 rounded-xl bg-muted/45 px-3.5 py-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <strong className="text-sm font-semibold text-foreground">{selectedInfo.name}</strong>
              <span data-fatigue={selectedInfo.state} className="rounded-full bg-primary px-2 py-0.5 text-[11px] font-medium text-primary-foreground">
                {bandLabel(selectedInfo.state)}
              </span>
            </div>
            <p className="mt-1 text-xs tabular-nums text-muted-foreground">
              {selectedInfo.sessionSets > 0
                ? `+${fmt1(selectedInfo.sessionSets)} séries efetivas nesta sessão`
                : "Sem séries concluídas nesta sessão"}
              {selectedInfo.recoveryHours > 0 ? ` · recupera em ~${selectedInfo.recoveryHours}h` : " · pronto para treino"}
            </p>
          </div>
          <div className="shrink-0 text-right tabular-nums">
            <div className="text-lg font-semibold leading-none text-foreground">{selectedInfo.pct}%</div>
            <div className="mt-0.5 text-[11px] text-muted-foreground">prontidão</div>
          </div>
        </div>

        {/* Lista dos grupos impactados nesta sessão */}
        {workedMuscles.length > 0 && (
          <div className="flex flex-col gap-1.5">
            <span className="text-xs font-medium text-muted-foreground">
              Grupos acionados nesta sessão
            </span>
            <div className="flex flex-col gap-1">
              {workedMuscles.map((m) => {
                const isSel = m.id === selected;
                return (
                  <ButtonSurface
                    key={m.id}
                    onClick={() => setSelected(m.id)}
                    className={cn(
                      "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-xs transition-colors",
                      isSel ? "bg-muted/80" : "hover:bg-muted/45",
                    )}
                  >
                    <span className="flex items-center gap-2 font-medium text-foreground">
                      <span>{m.name}</span>
                      <span data-fatigue={m.state} className="rounded-full bg-primary px-1.5 py-0.5 text-[11px] text-primary-foreground">
                        {bandLabel(m.state)}
                      </span>
                    </span>
                    <span className="tabular-nums text-muted-foreground">
                      <strong className="font-semibold text-foreground">
                        {m.sessionSets > 0 ? `+${fmt1(m.sessionSets)} sér.` : "Alvo"}
                      </strong>{" "}
                      · {m.pct}%
                    </span>
                  </ButtonSurface>
                );
              })}
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
