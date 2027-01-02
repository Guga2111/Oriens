import { motion } from "framer-motion";
import { Check, Minus, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmt1 } from "../../data/healthFixtures";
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

interface ActiveSetPanelProps {
  set: LiveSet;
  /** Como a série aparece no botão de concluir */
  title: string;
  showRir: boolean;
  isMobile: boolean;
  onUpdate: (patch: Partial<LiveSet>) => void;
  onDone: () => void;
}

/** Ajuste rápido da série ativa e o único botão principal da tabela */
export function ActiveSetPanel({ set, title, showRir, isMobile, onUpdate, onDone }: ActiveSetPanelProps) {
  const stepKg = (delta: number) => onUpdate({ kg: Math.min(KG_MAX, Math.max(0, +(set.kg + delta).toFixed(1))) });
  const stepReps = (delta: number) => onUpdate({ reps: Math.min(REPS_MAX, Math.max(1, set.reps + delta)) });
  return (
    <motion.div
      initial={{ opacity: 0, height: 0 }}
      animate={{ opacity: 1, height: "auto" }}
      exit={{ opacity: 0, height: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="overflow-hidden"
    >
      <div className="flex flex-col gap-2.5 border-t border-border/50 px-3 pb-3 pt-2.5">
        <div className="grid grid-cols-2 gap-2">
          <Stepper text={`${fmt1(set.kg)} kg`} less="Reduzir 2,5 kg" more="Aumentar 2,5 kg" onLess={() => stepKg(-2.5)} onMore={() => stepKg(2.5)} />
          <Stepper text={`${set.reps} reps`} less="Reduzir 1 repetição" more="Aumentar 1 repetição" onLess={() => stepReps(-1)} onMore={() => stepReps(1)} />
        </div>
        {showRir && <RirPicker rir={set.rir} isMobile={isMobile} onRir={(rir) => onUpdate({ rir })} />}
        <Button type="button" onClick={onDone} className="h-11 w-full font-semibold">
          <Check className="stroke-[2.5]" aria-hidden />
          {title}
        </Button>
      </div>
    </motion.div>
  );
}
