import { useState, type FormEvent } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ModalActions } from "./ResponsiveModal";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { KG_MAX, KG_MIN, NoteField, parseKg, TrendChange } from "./weigh/shared";
import { WeightRuler } from "./weigh/WeightRuler";
import { fmt1, TODAY, type WeightLog } from "../data/healthFixtures";

interface WeighDialogProps {
  open: boolean;
  /** Da mais recente para a mais antiga */
  history: WeightLog[];
  onOpenChange: (open: boolean) => void;
  onSave: (rawKg: number, nextTrend: number, note: string) => void;
}

function WeighForm({ history, onOpenChange, onSave }: Omit<WeighDialogProps, "open">) {
  const last = history[0];
  // A tendência parte do dia anterior: pesar de novo hoje não pode empurrá-la duas vezes
  const previous = history.find((w) => w.date !== TODAY);
  const [text, setText] = useState(fmt1(last.raw));
  const [note, setNote] = useState("");
  const [showError, setShowError] = useState(false);
  const kg = parseKg(text);
  const nextTrend = kg === null ? null : previous ? +(previous.trend + 0.1 * (kg - previous.trend)).toFixed(2) : kg;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    if (kg === null || nextTrend === null) {
      setShowError(true);
      return;
    }
    onSave(kg, nextTrend, note.trim());
    onOpenChange(false);
  };

  return (
    <form onSubmit={submit} noValidate className="flex min-h-0 flex-1 flex-col">
      <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto overscroll-contain px-5 pb-4 pt-5">
        <WeightRuler
          text={text}
          kg={kg}
          lastKg={(previous ?? last).raw}
          onText={(next) => {
            setShowError(false);
            setText(next);
          }}
        />
        {showError && (
          <p role="alert" className="text-center text-xs text-now">
            Informe um peso de {KG_MIN} a {KG_MAX} kg.
          </p>
        )}
        <TrendChange from={(previous ?? last).trend} to={nextTrend} />
        <NoteField note={note} onNote={setNote} />
      </div>
      <ModalActions onCancel={() => onOpenChange(false)}>
        <Button type="submit" size="sm">
          Salvar pesagem
        </Button>
      </ModalActions>
    </form>
  );
}

export function WeighDialog({ open, ...form }: WeighDialogProps) {
  return (
    <Dialog open={open} onOpenChange={form.onOpenChange}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className="flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-sm flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 focus:outline-none"
      >
        <DialogHeader className="space-y-0 border-b border-border/60 py-4 pl-5 pr-14">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
            Registrar pesagem
          </DialogTitle>
          <DialogDescription className="mt-1 text-xs">
            {form.history[0].date === TODAY ? "Hoje, 25 dez · corrige a pesagem de hoje" : "Hoje, 25 dez"}
          </DialogDescription>
        </DialogHeader>
        <WeighForm {...form} />
      </DialogContent>
    </Dialog>
  );
}
