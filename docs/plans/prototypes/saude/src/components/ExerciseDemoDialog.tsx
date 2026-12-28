import { Play, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ModalActions,
  useViewportModal,
} from "./ResponsiveModal";
import { cn } from "@/lib/utils";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { bodyBack } from "../anatomy/bodyBack";
import { bodyFront } from "../anatomy/bodyFront";
import type { BodyPart, BodySlug } from "../anatomy/types";
import { ExerciseMediaPlayer } from "./ExerciseMediaPlayer";
import {
  fmt1,
  INITIAL_MUSCLES, shortSessionName,
  type ExerciseItem,
  type MuscleId,
} from "../data/healthFixtures";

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

function ExerciseMusclePreview({
  primary,
  secondary,
}: {
  primary: MuscleId;
  secondary: MuscleId[];
}) {
  const renderSide = (side: "front" | "back", parts: BodyPart[]) => {
    const vb = side === "front" ? "40 70 644 1310" : "764 70 644 1310";
    return (
      <svg
        viewBox={vb}
        className="h-32 w-auto select-none overflow-visible"
        role="img"
        aria-label={side === "front" ? "Músculos ativados — frente" : "Músculos ativados — costas"}
      >
        {parts.map((part, idx) => {
          const mid = part.slug ? SLUG_TO_MUSCLE[part.slug] : undefined;
          const paths = [
            ...(part.path?.common ?? []),
            ...(part.path?.left ?? []),
            ...(part.path?.right ?? []),
          ];
          if (!paths.length) return null;
          const isPrimary = mid === primary;
          const isSecondary = mid ? secondary.includes(mid) : false;
          const fill = isPrimary
            ? "hsl(var(--primary))"
            : isSecondary
              ? "hsl(var(--now) / 0.8)"
              : "hsl(var(--muted-foreground) / 0.22)";
          return (
            <g key={`${part.slug ?? "part"}-${idx}`}>
              {paths.map((d, pi) => (
                <path
                  key={pi}
                  d={d}
                  fill={fill}
                  stroke="hsl(var(--card))"
                  strokeWidth={3.5}
                  strokeLinejoin="round"
                />
              ))}
            </g>
          );
        })}
      </svg>
    );
  };

  return (
    <div className="flex flex-col items-center gap-2.5 rounded-xl bg-muted/40 p-3">
      <div className="flex items-center justify-center gap-4">
        {renderSide("front", bodyFront)}
        {renderSide("back", bodyBack)}
      </div>
      <div className="flex flex-wrap items-center justify-center gap-x-3 gap-y-1 text-xs">
        <span className="inline-flex items-center gap-1.5 font-medium text-foreground">
          <span className="size-2 rounded-full bg-primary" aria-hidden />
          {INITIAL_MUSCLES[primary].name}
          <span className="tabular-nums text-muted-foreground">(1,0×)</span>
        </span>
        {secondary.map((s) => (
          <span key={s} className="inline-flex items-center gap-1.5 text-muted-foreground">
            <span className="size-2 rounded-full bg-now" aria-hidden />
            {INITIAL_MUSCLES[s].name}
            <span className="tabular-nums">(0,5×)</span>
          </span>
        ))}
      </div>
    </div>
  );
}

interface ExerciseDemoDialogProps {
  exercise: ExerciseItem | null;
  onClose: () => void;
  activeSession: string | null;
  /** O exercício já está no treino em andamento */
  inSession: boolean;
  /** Ausente dentro do treino ao vivo: ali o painel é só consulta */
  onTrain?: (exercise: ExerciseItem) => void;
}

export function ExerciseDemoDialog({
  exercise,
  onClose,
  activeSession,
  inSession,
  onTrain,
}: ExerciseDemoDialogProps) {
  const { isMobile } = useViewportModal();
  const trainLabel = !activeSession ? "Treinar agora" : inSession ? "Ir para o exercício" : `Adicionar ao ${shortSessionName(activeSession)}`;
  return (
    <Dialog open={exercise !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-2xl flex-col gap-0 overflow-hidden p-0">
        {exercise && (
          <>
            <DialogHeader className="px-5 pb-3.5 pt-5 pr-12 text-left">
              <DialogTitle {...dialogTitleProps} className={cn("text-lg font-semibold tracking-tight text-foreground", dialogTitleFocusCls)}>
                {exercise.name}
              </DialogTitle>
              <DialogDescription className="text-xs text-muted-foreground">
                {exercise.equip} · Primário: {INITIAL_MUSCLES[exercise.primary].name}
                {exercise.secondary.length > 0 &&
                  ` · Secundário: ${exercise.secondary.map((s) => INITIAL_MUSCLES[s].name).join(", ")}`}
              </DialogDescription>
            </DialogHeader>

            <div className="min-h-0 flex-1 overflow-y-auto">
            {/* Player visual em destaque */}
            {exercise.frames.length > 0 && (
              <div className="px-5">
                <ExerciseMediaPlayer
                  name={exercise.name}
                  frames={exercise.frames}
                  minimizable={false}
                  aspectClass="aspect-[16/9] max-h-[300px]"
                />
              </div>
            )}

            {/* Faixa limpa de métricas do exercício (sem caixas aninhadas) */}
            <div className="mx-5 mt-4 grid grid-cols-3 divide-x divide-border border-y border-border py-3 text-xs">
              <div className="pr-3">
                <div className="inline-flex items-center gap-1 text-muted-foreground">
                  <Trophy className="size-3 text-primary" aria-hidden />
                  Melhor série
                </div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                  {exercise.pr}
                </div>
              </div>
              <div className="px-3">
                <div className="text-muted-foreground">1RM estimado</div>
                <div className="mt-0.5 text-sm font-semibold tabular-nums text-foreground">
                  {exercise.rm1 > 0 ? `${fmt1(exercise.rm1)} kg` : "—"}
                </div>
              </div>
              <div className="pl-3">
                <div className="text-muted-foreground">Equipamento</div>
                <div className="mt-0.5 text-sm font-semibold text-foreground">{exercise.equip}</div>
              </div>
            </div>

            {/* Conteúdo 2 colunas: Execução + Mapa muscular ativado */}
            <div className={cn("grid gap-5 px-5 py-4", !isMobile && "grid-cols-[minmax(0,1.15fr)_minmax(0,0.85fr)] items-start")}>
              <div className="flex flex-col gap-2.5">
                <h3 className="text-xs font-semibold text-foreground">Execução passo a passo</h3>
                <ol className="flex flex-col gap-2.5">
                  {exercise.steps.map((step, i) => (
                    <li key={i} className="flex items-start gap-2.5 text-xs leading-relaxed text-muted-foreground">
                      <span className="mt-0.5 flex size-5 shrink-0 items-center justify-center rounded-full bg-muted text-2xs font-semibold tabular-nums text-foreground">
                        {i + 1}
                      </span>
                      <span>{step}</span>
                    </li>
                  ))}
                </ol>
              </div>

              <div className="flex flex-col gap-2">
                <h3 className="text-xs font-semibold text-foreground">Músculos ativados</h3>
                <ExerciseMusclePreview primary={exercise.primary} secondary={exercise.secondary} />
              </div>
            </div>

            </div>

            {onTrain && (
              <ModalActions onCancel={onClose} cancelLabel="Fechar">
                <Button
                  type="button"
                  size="sm"
                  onClick={() => {
                    onClose();
                    onTrain(exercise);
                  }}
                >
                  <Play aria-hidden />
                  {trainLabel}
                </Button>
              </ModalActions>
            )}
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
