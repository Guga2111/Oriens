import { Check } from "lucide-react";
import { Button } from "@/components/ui/button";
import { describeSets, parsePlan, suggest } from "../../data/progression";
import type { LiveExercise } from "../../views/LiveWorkoutView";

interface SuggestionCardProps {
  exercise: LiveExercise;
  isMobile: boolean;
  onUse: (sets: { kg: number; reps: number }[]) => void;
  onIgnore: () => void;
}

const TITLES = { first: "Sem sugestão de carga", up: "Suba para", hold: "Mantenha" };

/** Fica ao lado do que veio preenchido e só entra nas séries quando a pessoa toca em usar */
export function SuggestionCard({ exercise, isMobile, onUse, onIgnore }: SuggestionCardProps) {
  const { progression, plan, last, suggestion } = exercise;
  const work = exercise.sets.filter((s) => s.kind !== "W");
  if (!progression || !plan || suggestion === "ignored" || work.every((s) => s.done)) return null;

  const { outcome, sets, reason } = suggest(progression, parsePlan(plan), last);
  if (suggestion === "used") {
    return (
      <p className="flex items-center gap-1.5 text-xs tabular-nums text-muted-foreground">
        <Check className="size-3.5 shrink-0" aria-hidden />
        Sugestão em uso: {describeSets(sets)}
      </p>
    );
  }
  // Só oferece "Usar" se mudar alguma série por fazer
  const changes = sets.some((s, i) => work[i] && !work[i].done && !work[i].typed && (work[i].kg !== s.kg || work[i].reps !== s.reps));
  // Quem já começou sem usar segue vendo só uma linha
  if (work.some((s) => s.done)) {
    return changes ? (
      <div className="flex items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
        <span>
          Sugestão: {describeSets(sets)}
        </span>
        <Button type="button" variant="ghost" size="sm" className={isMobile ? "h-11" : ""} aria-label="Usar sugestão nas séries por fazer" onClick={() => onUse(sets)}>
          Usar
        </Button>
      </div>
    ) : null;
  }
  const size = isMobile ? "h-11 flex-1" : "";
  return (
    <section aria-label="Sugestão de progressão" className="flex flex-col gap-2.5 rounded-lg border border-border bg-card p-3">
      <div>
        <h3 className="text-sm font-semibold tabular-nums text-foreground">
          {TITLES[outcome]}
          {sets.length > 0 && ` ${describeSets(sets)}`}
        </h3>
        <p className="mt-0.5 text-xs leading-snug tabular-nums text-muted-foreground">{reason}</p>
      </div>
      {outcome !== "first" && (
        <div className="flex gap-2">
          {changes && (
            <Button type="button" variant="outline" size="sm" className={size} onClick={() => onUse(sets)}>
              Usar sugestão
            </Button>
          )}
          <Button type="button" variant="ghost" size="sm" className={size} onClick={onIgnore}>
            {changes ? "Ignorar" : "Fechar"}
          </Button>
        </div>
      )}
    </section>
  );
}
