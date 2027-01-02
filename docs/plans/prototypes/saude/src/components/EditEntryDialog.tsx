import { useEffect, useState } from "react";
import { ArrowLeftRight, Minus, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { fmt1, fmtInt, type MealEntry } from "../data/healthFixtures";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ModalActions,
} from "./ResponsiveModal";

const PRESETS = [0.5, 1, 1.5, 2] as const;
const MIN = 0.25;
const MAX = 20;

/** Valores de 1 porção, para reescalar sem acumular arredondamento do multiplicador anterior */
export function scaleEntry(entry: MealEntry, mult: number): MealEntry {
  const factor = mult / (entry.mult ?? 1);
  const baseQty = entry.qty.replace(/^[\d.,]+× /, "");
  const scale = (v: number) => +(v * factor).toFixed(1);
  return {
    ...entry,
    mult,
    qty: mult === 1 ? baseQty : `${mult.toLocaleString("pt-BR")}× ${baseQty}`,
    kcal: Math.round(entry.kcal * factor),
    p: scale(entry.p),
    c: scale(entry.c),
    g: scale(entry.g),
    fib: scale(entry.fib),
  };
}

interface EditEntryDialogProps {
  open: boolean;
  entry: MealEntry | null;
  slotName: string;
  onClose: () => void;
  onSave: (entry: MealEntry) => void;
  onDelete: (id: string) => void;
  onSwap: (entry: MealEntry) => void;
}

/** Ajuste de porção de um alimento já lançado, sem apagar e lançar de novo */
export function EditEntryDialog({ open, entry, slotName, onClose, onSave, onDelete, onSwap }: EditEntryDialogProps) {
  const [mult, setMult] = useState(1);
  useEffect(() => {
    if (open && entry) setMult(entry.mult ?? 1);
  }, [open, entry]);

  if (!entry) return null;
  const next = scaleEntry(entry, mult);
  const step = (delta: number) => setMult((m) => Math.min(MAX, Math.max(MIN, m + delta)));
  const stepCls =
    "flex size-11 items-center justify-center rounded-xl bg-card text-foreground shadow-sm transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-40";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className="flex w-[calc(100%-1.5rem)] max-w-sm flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0"
      >
        <DialogHeader className="space-y-0 px-5 pb-3 pr-14 pt-4">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-tight", dialogTitleFocusCls)}>
            {entry.name}
          </DialogTitle>
          <DialogDescription className="mt-0.5 text-xs">
            {slotName} · {next.qty}
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col gap-4 px-5 pb-4">
          <div className="flex flex-col items-center gap-3 rounded-xl bg-muted/40 p-4">
            <div className="flex items-center gap-4">
              <Button type="button" onClick={() => step(-0.25)} disabled={mult <= MIN} aria-label="Reduzir porção" variant="outline" size="icon" className="size-11 shrink-0 bg-card">
                <Minus aria-hidden />
              </Button>
              <output className="w-24 select-none text-center text-3xl font-semibold tabular-nums tracking-tight text-foreground">
                {mult.toLocaleString("pt-BR")}×
              </output>
              <Button type="button" onClick={() => step(0.25)} disabled={mult >= MAX} aria-label="Aumentar porção" variant="outline" size="icon" className="size-11 shrink-0 bg-card">
                <Plus aria-hidden />
              </Button>
            </div>
            <div className="grid w-full grid-cols-4 gap-1.5" role="group" aria-label="Porções rápidas">
              {PRESETS.map((m) => (
                <Button
                  key={m}
                  type="button"
                  aria-pressed={mult === m}
                  onClick={() => setMult(m)}
                  variant="outline" size="sm" className={cn("h-10 tabular-nums", mult === m ? "border-primary/40 bg-primary/15 hover:bg-primary/20" : "bg-card text-muted-foreground")}
                >
                  {m.toLocaleString("pt-BR")}×
                </Button>
              ))}
            </div>
          </div>

          <dl className="grid grid-cols-4 divide-x divide-border text-center text-xs tabular-nums">
            {[
              ["Calorias", `${fmtInt(next.kcal)}`],
              ["Proteína", `${fmt1(next.p)} g`],
              ["Carbo", `${fmt1(next.c)} g`],
              ["Gordura", `${fmt1(next.g)} g`],
            ].map(([label, value]) => (
              <div key={label}>
                <dt className="text-muted-foreground">{label}</dt>
                <dd className="mt-0.5 text-sm font-semibold text-foreground">{value}</dd>
              </div>
            ))}
          </dl>
        </div>

        <ModalActions
          secondary={
            <>
            <Button
              type="button"
              variant="ghost"
              size="sm"
              onClick={() => {
                onDelete(entry.id);
                onClose();
              }}
            >
              <Trash2 aria-hidden />
              Remover
            </Button>
            <Button
              type="button"
              variant="secondary"
              size="sm"
              onClick={() => {
                onClose();
                onSwap(entry);
              }}
            >
              <ArrowLeftRight aria-hidden />
              Trocar
            </Button>
            </>
          }
        >
          <Button
            type="button"
            size="sm"
            onClick={() => {
              onSave(next);
              onClose();
            }}
          >
            Salvar porção
          </Button>
        </ModalActions>
      </DialogContent>
    </Dialog>
  );
}
