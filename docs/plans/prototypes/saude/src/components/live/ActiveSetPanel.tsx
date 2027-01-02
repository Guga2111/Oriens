import { motion } from "framer-motion";
import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SlidingIndicator } from "@/components/ui/sliding-indicator";
import { ToggleGroup, ToggleGroupItem } from "@/components/ui/toggle-group";
import { cn } from "@/lib/utils";
import { fmt1 } from "../../data/healthFixtures";
import { fmtKg } from "../../data/progression";
import { MAX_DROPS } from "../../data/setFlow";
import type { LiveSet } from "../../views/LiveWorkoutView";
import { KG_MAX, REPS_MAX } from "./setLimits";

const RIR_CUE: Record<string, string> = {
  "0": "Até a falha técnica",
  "1": "Faria mais 1 rep",
  "2": "Faria mais 2 reps",
  "3": "Faria 3 reps ou mais",
  "4": "Confortável, sobraram 4",
  "5": "Leve, sobraram 5+",
};

function Stepper({ text, less, more, onLess, onMore }: { text: string; less: string; more: string; onLess: () => void; onMore: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-card">
      <Button type="button" onClick={onLess} aria-label={less} variant="ghost" size="icon" className="size-11">
        <Minus aria-hidden />
      </Button>
      <span className="select-none text-center text-sm font-semibold tabular-nums text-foreground">{text}</span>
      <Button type="button" onClick={onMore} aria-label={more} variant="ghost" size="icon" className="size-11">
        <Plus aria-hidden />
      </Button>
    </div>
  );
}

function RirPicker({ rir, isMobile, onRir }: { rir: string; isMobile: boolean; onRir: (rir: string) => void }) {
  return (
    <div className={cn("flex items-center justify-between gap-2", isMobile && "flex-wrap gap-y-1.5")}>
      <span className="min-w-0 flex-1 text-xs text-muted-foreground">
        <span className="font-semibold text-foreground">RIR</span> · {RIR_CUE[rir] ?? "Quantas sobraram?"}
      </span>
      <div role="group" aria-label="Selecionar RIR da série ativa" className={cn("flex shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5", isMobile && "w-full")}>
        {(["0", "1", "2", "3"] as const).map((val) => {
          const isTop = val === "3";
          // A tabela aceita 4 e 5; aqui os dois caem em "3+"
          const active = isTop ? Number(rir) >= 3 : rir === val;
          return (
            <Button
              key={val}
              type="button"
              aria-pressed={active}
              aria-label={isTop ? "RIR 3+" : `RIR ${val}`}
              onClick={() => onRir(active ? "" : val)}
              variant="ghost"
              size="sm"
              className={cn("font-semibold tabular-nums max-md:min-w-0", isMobile ? "h-10 flex-1" : "h-7 w-8", active ? "bg-card" : "text-muted-foreground")}
            >
              {isTop ? "3+" : val}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

/** Qual etapa os botões grandes ajustam; todas são feitas sem descanso e concluídas em um toque */
function StagePicker({ count, stage, onStage, onAdd }: { count: number; stage: number; onStage: (stage: number) => void; onAdd: () => void }) {
  return (
    <div className="flex items-center gap-1.5">
      <ToggleGroup
        type="single"
        value={String(stage)}
        onValueChange={(value) => value && onStage(Number(value))}
        aria-label="Etapa do drop set"
        className="relative min-w-0 flex-1 gap-0.5 rounded-lg bg-muted p-0.5"
      >
        <SlidingIndicator className="rounded-lg bg-card shadow-sm" />
        {Array.from({ length: count + 1 }, (_, i) => (
          <ToggleGroupItem key={i} value={String(i)} className="h-11 min-w-0 flex-1 px-1 text-xs text-muted-foreground hover:bg-card/60 hover:text-foreground data-[state=on]:bg-card data-[state=on]:font-semibold data-[state=on]:text-foreground data-[state=on]:hover:bg-card data-[state=on]:hover:text-foreground">
            {i === 0 ? "Série" : `Redução ${i}`}
          </ToggleGroupItem>
        ))}
      </ToggleGroup>
      {count < MAX_DROPS && (
        <Button type="button" variant="ghost" size="icon" className="size-11 shrink-0" aria-label="Adicionar redução" title="Adicionar redução" onClick={onAdd}>
          <Plus aria-hidden />
        </Button>
      )}
    </div>
  );
}

interface ActiveSetPanelProps {
  set: LiveSet;
  /** 0 é a série; 1 em diante, as reduções */
  stage: number;
  onStage: (stage: number) => void;
  onAddDrop: () => void;
  /** Como a série aparece no botão de concluir */
  title: string;
  showRir: boolean;
  isMobile: boolean;
  onUpdate: (patch: Partial<LiveSet>) => void;
  onDone: () => void;
}

/** Ajuste rápido da série ativa e o único botão principal da tabela */
export function ActiveSetPanel({ set, stage, onStage, onAddDrop, title, showRir, isMobile, onUpdate, onDone }: ActiveSetPanelProps) {
  const drops = set.drops ?? [];
  const { kg, reps } = drops[stage - 1] ?? set;
  const write = (patch: { kg?: number; reps?: number }) =>
    onUpdate(stage === 0 ? patch : { drops: drops.map((drop, i) => (i === stage - 1 ? { ...drop, ...patch } : drop)) });
  const stepKg = (delta: number) => write({ kg: Math.min(KG_MAX, Math.max(0, +(kg + delta).toFixed(2))) });
  const stepReps = (delta: number) => write({ reps: Math.min(REPS_MAX, Math.max(1, reps + delta)) });
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <div className="flex flex-col gap-2.5 border-t border-border/50 px-3 pb-3 pt-2.5">
        {drops.length > 0 && <StagePicker count={drops.length} stage={stage} onStage={onStage} onAdd={onAddDrop} />}
        <div className="grid grid-cols-2 gap-2">
          <Stepper text={set.noLoad ? "— kg" : `${drops.length ? fmtKg(kg) : fmt1(kg)} kg`} less="Reduzir 2,5 kg" more="Aumentar 2,5 kg" onLess={() => stepKg(-2.5)} onMore={() => stepKg(2.5)} />
          <Stepper text={`${reps} reps`} less="Reduzir 1 repetição" more="Aumentar 1 repetição" onLess={() => stepReps(-1)} onMore={() => stepReps(1)} />
        </div>
        {showRir && stage === 0 && <RirPicker rir={set.rir} isMobile={isMobile} onRir={(rir) => onUpdate({ rir })} />}
        <Button type="button" onClick={onDone} className="h-11 w-full font-semibold">
          <Check className="stroke-[2.5]" aria-hidden />
          {title}
        </Button>
      </div>
    </motion.div>
  );
}
