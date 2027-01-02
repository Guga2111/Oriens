import { AnimatePresence, motion } from "framer-motion";
import { Check, Trash2, Trophy } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { SuccessCheck } from "@/components/ui/success-check";
import { cn } from "@/lib/utils";
import { fmt1 } from "../../data/healthFixtures";
import { parsePrevious } from "../../data/workout";
import type { LiveSet } from "../../views/LiveWorkoutView";
import { ButtonSurface } from "../ButtonSurface";
import { ActiveSetPanel } from "./ActiveSetPanel";
import { KG_MAX, REPS_MAX } from "./setLimits";
import { SetNumberInput } from "./SetNumberInput";

const MotionButton = motion.create(Button);
const RIR_OPTIONS = ["0", "1", "2", "3", "4", "5"] as const;

const KINDS: Record<LiveSet["kind"], { name: string; mark?: string; finish?: string; tone?: string }> = {
  W: { name: "aquecimento", mark: "A", finish: "Concluir aquecimento", tone: "bg-now/15 text-now" },
  T: { name: "trabalho" },
  F: { name: "até a falha", mark: "F", finish: "Concluir série até a falha", tone: "bg-primary/15 text-primary" },
};

export interface SetNotice {
  field: "kg" | "reps";
  text: string;
}

interface SetRowProps {
  set: LiveSet;
  index: number;
  /** Número entre as séries de trabalho */
  workNumber: number;
  focused: boolean;
  removing: boolean;
  canRemove: boolean;
  showRir: boolean;
  isMobile: boolean;
  gridCols: string;
  notice?: SetNotice;
  noticeId: string;
  onFocus: () => void;
  onNotice: (notice: SetNotice) => void;
  onUpdate: (patch: Partial<LiveSet>) => void;
  onToggleDone: () => void;
  onCycleKind: () => void;
  onRemove: () => void;
}

const cellInputCls =
  "h-10 rounded-md border-0 bg-transparent px-1 text-center text-sm font-semibold tabular-nums text-foreground transition-colors placeholder:text-muted-foreground hover:bg-muted/50 focus:bg-card focus-visible:ring-offset-0 aria-[invalid=true]:ring-2 aria-[invalid=true]:ring-now";

function KindButton({ set, index, workNumber, onCycleKind }: Pick<SetRowProps, "set" | "index" | "workNumber" | "onCycleKind">) {
  const kind = KINDS[set.kind];
  const mark = kind.mark ?? String(workNumber);
  return (
    <ButtonSurface
      onClick={onCycleKind}
      aria-label={`${mark}: série ${index + 1}, ${kind.name}. Alternar tipo`}
      title="Alternar entre aquecimento, trabalho e falha"
      className="relative mx-auto flex size-8 items-center justify-center rounded-md transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2 hover:bg-muted"
    >
      <span className={cn("inline-flex size-6 items-center justify-center rounded-md text-xs font-bold tabular-nums", kind.tone ?? (set.done ? "text-muted-foreground" : "text-foreground"))}>
        {mark}
      </span>
    </ButtonSurface>
  );
}

function PreviousButton({ set, onUpdate, onFocus }: Pick<SetRowProps, "set" | "onUpdate" | "onFocus">) {
  const previous = parsePrevious(set.prev);
  const record = set.done && set.pr;
  return (
    <ButtonSurface
      disabled={!previous}
      onClick={() => {
        if (!previous) return;
        onUpdate(previous);
        onFocus();
      }}
      title="Copiar carga e repetições da última vez"
      className="flex min-h-10 flex-col items-center justify-center rounded-md text-center transition-colors hover:bg-muted/60 disabled:opacity-100 [&_svg]:size-3"
    >
      <span className="text-xs tabular-nums text-muted-foreground">{set.prev}</span>
      {record && (
        <span className="inline-flex items-center gap-0.5 text-2xs font-semibold leading-tight text-primary">
          <Trophy className="size-3" aria-hidden />
          PR
        </span>
      )}
      {previous && <span className="sr-only">: copiar da última vez</span>}
    </ButtonSurface>
  );
}

function RirCell({ set, index, onUpdate, onFocus }: Pick<SetRowProps, "set" | "index" | "onUpdate" | "onFocus">) {
  return (
    <Select value={set.rir || "none"} onValueChange={(v) => onUpdate({ rir: v === "none" ? "" : v })}>
      <SelectTrigger
        onFocus={onFocus}
        aria-label={`RIR da série ${index + 1}`}
        className={cn(
          "h-10 justify-center rounded-md border-0 bg-transparent px-0 font-semibold tabular-nums hover:bg-muted/50 focus:ring-offset-0 [&>svg]:hidden",
          set.done ? "text-muted-foreground" : "text-foreground",
        )}
      >
        <SelectValue />
      </SelectTrigger>
      <SelectContent align="end" className="min-w-20">
        <SelectItem value="none">—</SelectItem>
        {RIR_OPTIONS.map((r) => (
          <SelectItem key={r} value={r}>
            {r}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}

function DoneButton({ done, focused, index, onToggleDone }: { done: boolean; focused: boolean; index: number; onToggleDone: () => void }) {
  return (
    <MotionButton
      type="button"
      variant="ghost"
      size="icon"
      whileTap={{ scale: 0.88 }}
      onClick={onToggleDone}
      aria-pressed={done}
      aria-label={`Marcar série ${index + 1}`}
      className={cn(
        "relative size-8 rounded-full transition-colors after:absolute after:-inset-x-0.5 after:-inset-y-2",
        done && "bg-positive text-background hover:bg-positive hover:text-background",
        !done && focused && "border border-primary/45 bg-primary/10 text-primary hover:bg-primary hover:text-primary-foreground",
        !done && !focused && "border border-border text-muted-foreground hover:border-positive hover:text-positive",
      )}
    >
      {done ? <SuccessCheck /> : <Check className="size-4 stroke-[2.5]" aria-hidden />}
    </MotionButton>
  );
}

/** Uma série: valores editáveis na linha e, quando é a da vez, o ajuste rápido logo abaixo */
export function SetRow(props: SetRowProps) {
  const { set, index, workNumber, focused, removing, canRemove, showRir, isMobile, gridCols, notice, noticeId, onFocus, onNotice, onUpdate, onToggleDone, onRemove } = props;
  const inputCls = cn(cellInputCls, set.done && "text-foreground/75", focused && "text-base font-bold");

  return (
    <div className={cn("relative transition-colors", focused && "bg-muted/25")}>
      {focused && <span aria-hidden className="absolute inset-y-0 left-0 w-[3px] bg-primary" />}

      {/* Tocar em qualquer ponto da linha a torna ativa; pelo teclado, focar um campo faz o mesmo */}
      <div
        onClick={(e) => {
          if (!set.done && !(e.target as HTMLElement).closest("button")) onFocus();
        }}
        className={cn("grid items-center gap-1 px-2.5 py-1.5", gridCols, !set.done && "cursor-pointer")}
      >
        <KindButton {...props} />
        <PreviousButton {...props} />
        <SetNumberInput
          min={0}
          max={KG_MAX}
          value={set.kg}
          onFocus={onFocus}
          onCommit={(kg) => onUpdate({ kg })}
          onReject={(kept) => onNotice({ field: "kg", text: `Carga vai de 0 a ${KG_MAX} kg. Mantido: ${fmt1(kept)} kg.` })}
          aria-describedby={notice?.field === "kg" ? noticeId : undefined}
          aria-label={`Carga da série ${index + 1} em kg`}
          className={inputCls}
        />
        <SetNumberInput
          min={1}
          max={REPS_MAX}
          integer
          value={set.reps}
          onFocus={onFocus}
          onCommit={(reps) => onUpdate({ reps })}
          onReject={(kept) => onNotice({ field: "reps", text: `Use de 1 a ${REPS_MAX} reps inteiras. Mantido: ${kept}.` })}
          aria-describedby={notice?.field === "reps" ? noticeId : undefined}
          aria-label={`Repetições da série ${index + 1}`}
          className={inputCls}
        />
        {showRir && <RirCell {...props} />}
        <div className="flex justify-center">
          {removing ? (
            <Button
              type="button"
              disabled={!canRemove}
              onClick={onRemove}
              aria-label={`Remover série ${index + 1}`}
              variant="secondary"
              size="icon"
              className="relative after:absolute after:-inset-x-0.5 after:-inset-y-2"
            >
              <Trash2 aria-hidden />
            </Button>
          ) : (
            <DoneButton done={set.done} focused={focused} index={index} onToggleDone={onToggleDone} />
          )}
        </div>
      </div>

      {notice && (
        <p id={noticeId} role="status" className="px-3 pb-2 text-xs tabular-nums text-foreground">
          {notice.text}
        </p>
      )}

      <AnimatePresence initial={false}>
        {focused && !removing && (
          <ActiveSetPanel
            set={set}
            title={KINDS[set.kind].finish ?? `Concluir série ${workNumber}`}
            showRir={showRir}
            isMobile={isMobile}
            onUpdate={onUpdate}
            onDone={onToggleDone}
          />
        )}
      </AnimatePresence>
    </div>
  );
}
