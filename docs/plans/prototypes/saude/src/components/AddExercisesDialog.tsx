import { useState } from "react";
import { Check, Plus, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, type ExerciseItem } from "../data/healthFixtures";
import { ButtonSurface } from "./ButtonSurface";
import { EmptyResult } from "./EmptyResult";
import { ExercisePhoto } from "./ExercisePhoto";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ModalActions, useViewportModal } from "./ResponsiveModal";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";

interface AddExercisesDialogProps {
  open: boolean;
  /** Só o que ainda não está no treino */
  available: ExerciseItem[];
  onOpenChange: (open: boolean) => void;
  onAdd: (ids: string[]) => void;
}

function ExercisePicker({ available, onOpenChange, onAdd }: Omit<AddExercisesDialogProps, "open">) {
  const { isMobile } = useViewportModal();
  const [query, setQuery] = useState("");
  // A ordem do toque vira a ordem no treino
  const [picked, setPicked] = useState<string[]>([]);
  const q = query.trim().toLowerCase();
  const results = available.filter((ex) => [ex.name, ex.equip, INITIAL_MUSCLES[ex.primary].name].some((text) => text.toLowerCase().includes(q)));

  return (
    <>
      <div className="relative mx-5 my-4 shrink-0">
        <Search aria-hidden className="pointer-events-none absolute left-2.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Buscar exercício"
          aria-label="Buscar exercício, músculo ou equipamento"
          className={cn("pl-9", isMobile && "h-10")}
        />
      </div>
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border px-5">
        {results.length === 0 ? (
          <EmptyResult
            title={q ? `Nenhum exercício para “${query.trim()}”` : "Todos já estão no treino"}
            description="Você pode criar outro em Treinos → Biblioteca."
          />
        ) : (
          <ul className="divide-y divide-border">
            {results.map((ex) => {
              const selected = picked.includes(ex.id);
              return (
                <li key={ex.id}>
                  <ButtonSurface
                    aria-pressed={selected}
                    onClick={() => setPicked((ids) => (selected ? ids.filter((id) => id !== ex.id) : [...ids, ex.id]))}
                    className="flex min-h-14 w-full items-center gap-3 py-2 text-left focus-visible:ring-inset"
                  >
                    <ExercisePhoto src={ex.frames[0]} className="size-10 rounded-lg" />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{ex.name}</span>
                      <span className="block text-xs text-muted-foreground">
                        {INITIAL_MUSCLES[ex.primary].name} · {ex.equip}
                      </span>
                    </span>
                    <span
                      aria-hidden
                      className={cn(
                        "flex size-7 shrink-0 items-center justify-center rounded-lg [&_svg]:size-4",
                        selected ? "bg-primary text-primary-foreground" : "bg-muted text-muted-foreground",
                      )}
                    >
                      {selected ? <Check /> : <Plus />}
                    </span>
                  </ButtonSurface>
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <ModalActions onCancel={() => onOpenChange(false)}>
        <Button
          size="sm"
          disabled={!picked.length}
          onClick={() => {
            onAdd(picked);
            onOpenChange(false);
          }}
        >
          {picked.length ? `Adicionar ${picked.length} ${picked.length === 1 ? "exercício" : "exercícios"}` : "Adicionar"}
        </Button>
      </ModalActions>
    </>
  );
}

/** Escolha de um ou mais exercícios no meio do treino */
export function AddExercisesDialog({ open, onOpenChange, ...picker }: AddExercisesDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent onOpenAutoFocus={focusDialogTitle} className="flex max-h-[80dvh] max-w-md flex-col gap-0 overflow-hidden p-0">
        <DialogHeader className="shrink-0 border-b border-border py-4 pl-5 pr-14 text-left">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
            Adicionar exercícios
          </DialogTitle>
          <DialogDescription className="text-xs">Escolha na ordem em que vai fazer.</DialogDescription>
        </DialogHeader>
        <ExercisePicker onOpenChange={onOpenChange} {...picker} />
      </DialogContent>
    </Dialog>
  );
}
