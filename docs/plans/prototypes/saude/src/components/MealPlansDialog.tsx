import { useEffect, useState, type FormEvent } from "react";
import { ChevronRight, Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { ButtonSurface } from "./ButtonSurface";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, ModalActions, useViewportModal } from "./ResponsiveModal";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { FoodItemsEditor } from "./FoodItemsEditor";
import { WEEK_DAYS, fmtInt, type FoodCatalogItem, type MealEntry, type MealSlotKey } from "../data/healthFixtures";
import { MEAL_SLOTS, mapSlots, sortDays, sumEntries, type MealPlan } from "../data/mealPlans";
import type { SavedMeal } from "../data/savedMeals";

const planKcal = (plan: MealPlan) => sumEntries(MEAL_SLOTS.flatMap((s) => plan.meals[s.key])).kcal;

interface MealPlansDialogProps {
  open: boolean;
  onClose: () => void;
  plans: MealPlan[];
  foodCatalog: FoodCatalogItem[];
  savedMeals: SavedMeal[];
  goalKcal: number;
  onSave: (plan: MealPlan) => void;
  onDelete: (id: string) => void;
}

export function MealPlansDialog({ open, onClose, plans, foodCatalog, savedMeals, goalKcal, onSave, onDelete }: MealPlansDialogProps) {
  const { isMobile } = useViewportModal();
  const [draft, setDraft] = useState<MealPlan | null>(null);
  const isNew = draft !== null && !plans.some((p) => p.id === draft.id);

  useEffect(() => {
    if (open) setDraft(null);
  }, [open]);

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className={cn(
          "flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 focus:outline-none",
          isMobile && draft && "h-[88%]",
        )}
      >
        <DialogHeader className="space-y-0 border-b border-border/60 py-4 pl-5 pr-14">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
            {!draft ? "Cardápios" : isNew ? "Novo cardápio" : "Editar cardápio"}
          </DialogTitle>
          <DialogDescription className="sr-only">Refeições fixas e os dias da semana em que valem</DialogDescription>
        </DialogHeader>
        {draft ? (
          <PlanForm
            draft={draft}
            onChange={setDraft}
            plans={plans}
            foodCatalog={foodCatalog}
            savedMeals={savedMeals}
            goalKcal={goalKcal}
            onCancel={() => setDraft(null)}
            onSubmit={(plan) => {
              onSave(plan);
              setDraft(null);
            }}
            onDelete={
              isNew
                ? undefined
                : () => {
                    onDelete(draft.id);
                    setDraft(null);
                  }
            }
          />
        ) : (
          <div className="min-h-0 overflow-y-auto px-5 pb-5">
            <ul className="divide-y divide-border/60">
              {plans.map((plan) => (
                <li key={plan.id}>
                  <ButtonSurface onClick={() => setDraft(plan)} className="flex w-full items-center gap-3 py-3.5">
                    <span className="sr-only">Editar</span>
                    <span className="min-w-0 flex-1">
                      <span className="block truncate text-sm font-medium">{plan.name}</span>
                      <span className="mt-0.5 block text-xs text-muted-foreground">{plan.days.join(" · ") || "Sem dia fixo"}</span>
                    </span>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{fmtInt(planKcal(plan))} kcal</span>
                    <ChevronRight className="shrink-0 text-muted-foreground" aria-hidden />
                  </ButtonSurface>
                </li>
              ))}
            </ul>
            <Button
              variant="outline"
              size="sm"
              className={cn("mt-2 w-full border-dashed bg-transparent", isMobile && "h-10")}
              onClick={() => setDraft({ id: crypto.randomUUID(), name: "", days: [], meals: mapSlots(() => []) })}
            >
              <Plus aria-hidden /> Novo cardápio
            </Button>
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}

interface PlanFormProps extends Pick<MealPlansDialogProps, "plans" | "foodCatalog" | "savedMeals" | "goalKcal"> {
  draft: MealPlan;
  onChange: (plan: MealPlan) => void;
  onCancel: () => void;
  onSubmit: (plan: MealPlan) => void;
  onDelete?: () => void;
}

function PlanForm({ draft, onChange, plans, foodCatalog, savedMeals, goalKcal, onCancel, onSubmit, onDelete }: PlanFormProps) {
  const { isMobile } = useViewportModal();
  const taken = plans.filter((p) => p.id !== draft.id && p.days.some((d) => draft.days.includes(d)));

  const setItems = (slot: MealSlotKey, items: MealEntry[]) => onChange({ ...draft, meals: { ...draft.meals, [slot]: items } });
  const submit = (e: FormEvent) => {
    e.preventDefault();
    onSubmit({ ...draft, name: draft.name.trim() });
  };

  return (
    <form onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-5">
        <Label className="flex flex-col gap-2 text-sm font-medium">
          Nome
          <Input
            value={draft.name}
            onChange={(e) => onChange({ ...draft, name: e.target.value })}
            placeholder="Ex.: Dia de treino"
            className={cn("font-normal", isMobile && "h-10")}
            pattern=".*\S.*"
            required
          />
        </Label>

        <fieldset className="mt-4 min-w-0">
          <legend className="text-sm font-medium">Dias da semana</legend>
          <div className="mt-2 grid grid-cols-7 gap-1">
            {WEEK_DAYS.map((day) => {
              const selected = draft.days.includes(day);
              return (
                <Button
                  key={day}
                  type="button"
                  size="sm"
                  variant={selected ? "secondary" : "ghost"}
                  aria-pressed={selected}
                  className={cn("px-0", !selected && "font-normal text-muted-foreground", isMobile && "h-10")}
                  onClick={() => onChange({ ...draft, days: selected ? draft.days.filter((d) => d !== day) : sortDays([...draft.days, day]) })}
                >
                  {day}
                </Button>
              );
            })}
          </div>
          {taken.length > 0 && (
            <p role="status" className="mt-2 text-xs text-muted-foreground">
              {taken.map((p) => `${p.days.filter((d) => draft.days.includes(d)).join(", ")} sai de “${p.name}”`).join("; ")}.
            </p>
          )}
        </fieldset>

        <div className="mt-5 flex items-baseline justify-between border-t border-border pt-4 text-sm">
          <h3 className="font-semibold">Refeições</h3>
          <span className="text-xs tabular-nums text-muted-foreground">
            <strong className="font-semibold text-foreground">{fmtInt(planKcal(draft))}</strong> de {fmtInt(goalKcal)} kcal
          </span>
        </div>

        <div className="divide-y divide-border/60">
          {MEAL_SLOTS.map(({ key, name }) => (
            <section key={key} aria-label={`${name} do cardápio`} className="py-2">
              <FoodItemsEditor
                title={name}
                target={name}
                items={draft.meals[key]}
                foodCatalog={foodCatalog}
                savedMeals={savedMeals}
                onChange={(items) => setItems(key, items)}
              />
            </section>
          ))}
        </div>
      </div>
      <ModalActions
        onCancel={onCancel}
        secondary={
          onDelete && (
            <Button type="button" variant="ghost" size="sm" onClick={onDelete}>
              <Trash2 aria-hidden /> Excluir
            </Button>
          )
        }
      >
        <Button type="submit" size="sm">
          Salvar cardápio
        </Button>
      </ModalActions>
    </form>
  );
}
