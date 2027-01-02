import { useState } from "react";
import { Check, ChevronsUpDown, Dumbbell, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { INITIAL_MUSCLES, LOAD_HISTORY, type LoadHistory, type MuscleId } from "../data/healthFixtures";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
  useViewportModal,
} from "./ResponsiveModal";
import { dialogTitleProps, focusDialogTitle } from "./dialogFocus";

function normalize(text: string) {
  return text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
}

export function LoadExercisePicker({
  exercise,
  onSelect,
}: {
  exercise: LoadHistory;
  onSelect: (exercise: LoadHistory) => void;
}) {
  const { isMobile } = useViewportModal();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const terms = normalize(query.trim()).split(/\s+/);
  const groups = new Map<MuscleId, LoadHistory[]>();
  const ordered = [exercise, ...LOAD_HISTORY.filter((entry) => entry !== exercise)];
  for (const entry of ordered) {
    const text = normalize(`${entry.name} ${INITIAL_MUSCLES[entry.muscle].name}`);
    if (!terms.every((term) => text.includes(term))) continue;
    const group = groups.get(entry.muscle);
    if (group) group.push(entry);
    else groups.set(entry.muscle, [entry]);
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (next) setQuery("");
        setOpen(next);
      }}
    >
      <DialogTrigger asChild>
        <Button
          type="button"
          variant="outline"
          aria-label={`Escolher exercício: ${exercise.name}`}
          className={cn(
            "h-auto min-h-8 w-full justify-between whitespace-normal text-left font-normal",
            isMobile && "min-h-10",
          )}
        >
          {exercise.name}
          <ChevronsUpDown aria-hidden className="text-muted-foreground" />
        </Button>
      </DialogTrigger>
      <DialogContent
        className={cn(
          "flex max-w-md flex-col gap-0 overflow-hidden p-0",
          isMobile ? "h-[72%] [&>button]:top-5" : "h-[min(500px,85dvh)]",
        )}
        onOpenAutoFocus={isMobile ? focusDialogTitle : undefined}
      >
        <DialogTitle {...dialogTitleProps} className={cn("pl-5 pr-14 text-base", isMobile ? "pt-2" : "pt-5")}>
          Escolher exercício
        </DialogTitle>
        <DialogDescription className="sr-only">
          Busque um exercício para consultar o histórico de cargas.
        </DialogDescription>
        <div className="relative mx-5 my-3">
          <Search
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground"
            aria-hidden
          />
          <Input
            type="search"
            placeholder="Buscar exercício ou músculo"
            aria-label="Buscar exercício ou músculo"
            value={query}
            className={cn("pl-9", isMobile && "h-10")}
            onChange={(event) => setQuery(event.target.value)}
          />
        </div>
        <div
          key={query}
          className="min-h-0 flex-1 overflow-y-auto overscroll-contain border-t border-border/60 px-3 pb-5"
        >
          {!groups.size && (
            <p role="status" className="py-6 text-center text-sm text-muted-foreground">
              Nenhum exercício encontrado.
            </p>
          )}
          {Array.from(groups, ([muscle, entries]) => (
            <section key={muscle} aria-label={INITIAL_MUSCLES[muscle].name} className="pt-3">
              <h3 className="mb-1 px-2 text-xs font-medium text-muted-foreground">
                {INITIAL_MUSCLES[muscle].name}
              </h3>
              {entries.map((entry) => (
                <Button
                  key={entry.name}
                  type="button"
                  variant="ghost"
                  aria-pressed={exercise === entry}
                  className="h-auto w-full justify-start gap-3 whitespace-normal px-2 py-1.5 text-left font-normal hover:bg-accent hover:no-underline focus-visible:ring-inset aria-pressed:bg-primary/10 aria-pressed:font-medium"
                  onClick={() => {
                    onSelect(entry);
                    setOpen(false);
                  }}
                >
                  <span className="relative grid size-9 shrink-0 place-items-center overflow-hidden rounded-lg bg-muted text-muted-foreground">
                    <Dumbbell aria-hidden />
                    <img
                      className="absolute inset-0 size-full object-cover"
                      src={entry.thumbnail}
                      alt=""
                      loading="lazy"
                      onError={(e) => {
                        e.currentTarget.hidden = true;
                      }}
                    />
                  </span>
                  <span className="min-w-0 flex-1">{entry.name}</span>
                  {exercise === entry && <Check aria-hidden className="text-primary" />}
                </Button>
              ))}
            </section>
          ))}
        </div>
      </DialogContent>
    </Dialog>
  );
}
