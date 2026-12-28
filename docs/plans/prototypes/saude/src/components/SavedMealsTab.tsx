import { Check, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { EmptyResult } from "./EmptyResult";
import { MealPhoto } from "./MealPhoto";
import { useViewportModal } from "./ResponsiveModal";
import { fmtInt } from "../data/healthFixtures";
import { describeMeal, entryFromMeal, type SavedMeal } from "../data/savedMeals";

interface SavedMealsTabProps {
  meals: SavedMeal[];
  timesAdded: (id: string) => number;
  onAdd: (meal: SavedMeal) => void;
  onEdit: (meal: SavedMeal) => void;
  onCreate: () => void;
}

export function SavedMealsTab({ meals, timesAdded, onAdd, onEdit, onCreate }: SavedMealsTabProps) {
  const { isMobile } = useViewportModal();
  if (meals.length === 0) {
    return (
      <EmptyResult title="Nenhuma refeição salva" description="Monte uma vez, com foto, e lance de novo com um toque.">
        <Button type="button" size="sm" onClick={onCreate}>
          <Plus aria-hidden /> Nova refeição
        </Button>
      </EmptyResult>
    );
  }
  return (
    <>
      <Button
        type="button"
        variant="outline"
        size="sm"
        onClick={onCreate}
        className={cn("w-full shrink-0 border-dashed bg-transparent", isMobile && "h-11")}
      >
        <Plus aria-hidden /> Nova refeição
      </Button>
      <ul className="divide-y divide-border/60">
        {meals.map((meal) => {
          const total = entryFromMeal(meal);
          const count = timesAdded(meal.id);
          return (
            <li key={meal.id} className="flex gap-3 py-3.5">
              <MealPhoto src={meal.photo} className="size-20" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="truncate text-sm font-semibold">{meal.name}</h3>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">
                    {fmtInt(total.kcal)} <span className="text-xs font-normal text-muted-foreground">kcal</span>
                  </span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{describeMeal(meal)}</p>
                <div className="mt-auto flex items-center justify-between gap-1 pt-1.5">
                  <span className="min-w-0 truncate text-xs tabular-nums text-muted-foreground">
                    P {Math.round(total.p)} · C {Math.round(total.c)} · G {Math.round(total.g)} g
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      onClick={() => onEdit(meal)}
                      aria-label={`Editar ${meal.name}`}
                      className={cn("text-muted-foreground", isMobile && "size-10")}
                    >
                      <Pencil aria-hidden />
                    </Button>
                    <Button
                      type="button"
                      variant="secondary"
                      size="sm"
                      onClick={() => onAdd(meal)}
                      aria-label={`${count > 0 ? `Lançada${count > 1 ? ` ×${count}` : ""}, lançar de novo` : "Lançar"} ${meal.name}`}
                      className={cn("tabular-nums", isMobile && (count > 1 ? "h-10 px-3" : "size-10 px-0"), count > 0 && "bg-positive/15 hover:bg-positive/20")}
                    >
                      {count > 0 ? <Check aria-hidden /> : <Plus aria-hidden />}
                      {isMobile ? count > 1 && `×${count}` : count > 0 ? `Lançada${count > 1 ? ` ×${count}` : ""}` : "Lançar"}
                    </Button>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </>
  );
}
