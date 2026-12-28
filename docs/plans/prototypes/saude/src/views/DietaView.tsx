import { useState } from "react";
import { Barcode, ChevronLeft, ChevronRight, ClipboardList, Plus, Zap } from "lucide-react";
import { HeaderActions } from "@/components/common/HeaderActions";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { AddFoodDialog } from "../components/AddFoodDialog";
import { NutritionSummary } from "../components/NutritionSummary";
import { EditEntryDialog } from "../components/EditEntryDialog";
import { MealPlansDialog } from "../components/MealPlansDialog";
import { MealRow } from "../components/MealRow";
import type { FoodCatalogItem, MealEntry, MealSlotKey } from "../data/healthFixtures";
import {
  DIET_DAYS,
  MEAL_SLOTS,
  eatenEntries,
  isPending,
  sumEntries,
  type DayDiet,
  type MealPlan,
  type MealStatus,
} from "../data/mealPlans";
import type { SavedMeal } from "../data/savedMeals";

const NO_PLAN = "none";

interface DietaViewProps {
  isMobile: boolean;
  showSlices: boolean;
  dayKey: string;
  onChangeDay: (key: string) => void;
  day: DayDiet;
  plans: MealPlan[];
  goals: { kcal: number; p: number; c: number; g: number; fib: number; water: number };
  water: number;
  foodCatalog: FoodCatalogItem[];
  savedMeals: SavedMeal[];
  onSaveMeal: (meal: SavedMeal) => void;
  onDeleteMeal: (id: string) => void;
  sheetOpen: boolean;
  sheetSlot: MealSlotKey;
  sheetInitialTab: "buscar" | "refeicoes" | "quick" | "custom";
  onOpenSheet: (slot: MealSlotKey, tab?: "buscar" | "refeicoes" | "quick" | "custom") => void;
  onCloseSheet: () => void;
  onAddWater: (ml: number) => void;
  replacing: MealEntry | null;
  onSwapEntry: (slot: MealSlotKey, entry: MealEntry) => void;
  onMealStatus: (slot: MealSlotKey, status: MealStatus) => void;
  onChangePlan: (planId: string | null) => void;
  onSavePlan: (plan: MealPlan) => void;
  onDeletePlan: (id: string) => void;
  onAddEntry: (slot: MealSlotKey, entry: MealEntry) => void;
  onRegisterCustomFood: (item: FoodCatalogItem, slot: MealSlotKey, entry: MealEntry) => void;
  onUpdateEntry: (slot: MealSlotKey, entry: MealEntry) => void;
  onDeleteEntry: (slot: MealSlotKey, id: string) => void;
  onScanBarcode: () => void;
  onToast: (msg: string) => void;
}

/** Dia mostrado e o botão de adicionar, publicados no cabeçalho da página */
function DietHeader({
  isMobile,
  showScanner,
  dayKey,
  onChangeDay,
  onScanBarcode,
  onAdd,
}: Pick<DietaViewProps, "isMobile" | "dayKey" | "onChangeDay" | "onScanBarcode"> & { showScanner: boolean; onAdd: () => void }) {
  const curIdx = DIET_DAYS.findIndex((d) => d.key === dayKey);
  return (
    <HeaderActions>
      <div className="inline-flex h-7 items-center rounded-lg bg-muted p-0.5">
        <Button
          size="icon"
          variant="ghost"
          disabled={curIdx <= 0}
          onClick={() => curIdx > 0 && onChangeDay(DIET_DAYS[curIdx - 1].key)}
          aria-label="Dia anterior"
          className="size-6 rounded-md max-md:min-h-0 max-md:min-w-0"
        >
          <ChevronLeft aria-hidden />
        </Button>
        <span className="px-2 text-xs font-normal text-foreground">
          {isMobile ? DIET_DAYS[curIdx]?.shortLabel : DIET_DAYS[curIdx]?.label}
        </span>
        <Button
          size="icon"
          variant="ghost"
          disabled={curIdx >= DIET_DAYS.length - 1}
          onClick={() => curIdx < DIET_DAYS.length - 1 && onChangeDay(DIET_DAYS[curIdx + 1].key)}
          aria-label="Próximo dia"
          className="size-6 rounded-md max-md:min-h-0 max-md:min-w-0"
        >
          <ChevronRight aria-hidden />
        </Button>
      </div>
      {showScanner && (
        <Button
          size="sm"
          variant="outline"
          onClick={onScanBarcode}
          aria-label="Scanner: ler código de barras"
          className={cn(isMobile && "size-7 px-0 max-md:min-h-0 max-md:min-w-0")}
        >
          <Barcode aria-hidden />
          {!isMobile && (
            <>
              Scanner
              <Badge variant="outline" className="ml-0.5 border-dashed border-primary/60 px-1 text-2xs text-primary">
                F3
              </Badge>
            </>
          )}
        </Button>
      )}
      <Button
        size="sm"
        aria-label="Adicionar alimento"
        className={cn(isMobile && "size-7 px-0 max-md:min-h-0 max-md:min-w-0")}
        onClick={onAdd}
      >
        <Plus aria-hidden />
        {!isMobile && <span>Adicionar</span>}
      </Button>
    </HeaderActions>
  );
}

export function DietaView({
  isMobile,
  showSlices,
  dayKey,
  onChangeDay,
  day,
  plans,
  goals,
  water,
  foodCatalog,
  savedMeals,
  onSaveMeal,
  onDeleteMeal,
  sheetOpen,
  sheetSlot,
  sheetInitialTab,
  onOpenSheet,
  onCloseSheet,
  onAddWater,
  replacing,
  onSwapEntry,
  onMealStatus,
  onChangePlan,
  onSavePlan,
  onDeletePlan,
  onAddEntry,
  onRegisterCustomFood,
  onUpdateEntry,
  onDeleteEntry,
  onScanBarcode,
  onToast,
}: DietaViewProps) {
  const [expanded, setExpanded] = useState<MealSlotKey | null>(null);
  const [plansOpen, setPlansOpen] = useState(false);

  const [editing, setEditing] = useState<{ open: boolean; slot: MealSlotKey; entry: MealEntry | null }>({
    open: false,
    slot: "cafe",
    entry: null,
  });

  const eaten = eatenEntries(day);
  const tot = sumEntries(eaten);
  const planned = MEAL_SLOTS.filter((s) => day.meals[s.key].items.length > 0 || day.meals[s.key].status === "skipped");
  const answered = planned.filter((s) => !isPending(day.meals[s.key])).length;
  const pendingSlots = MEAL_SLOTS.filter((s) => isPending(day.meals[s.key])).map((s) => s.key);
  // O que foge do cardápio vai para uma refeição livre, para não alterar uma prevista sem querer
  const freeSlot = MEAL_SLOTS.find((s) => day.meals[s.key].items.length === 0)?.key ?? "ceia";
  const planName = plans.some((p) => p.id === day.planId) ? day.planId! : NO_PLAN;

  const openAddForSlot = (slot: MealSlotKey, initialTab: "buscar" | "refeicoes" | "quick" | "custom" = "buscar") => {
    onOpenSheet(slot, initialTab);
  };

  const quickActions = (
    <div className={cn("shrink-0", isMobile ? "grid grid-cols-2 gap-2" : "flex items-center gap-1")}>
      <Button
        size="sm"
        variant="outline"
        onClick={() => openAddForSlot(freeSlot, "quick")}
        className={cn(isMobile && "h-10")}
      >
        <Zap aria-hidden />
        Rápido
      </Button>
      <Button
        size="sm"
        variant={isMobile ? "outline" : "ghost"}
        onClick={() => setPlansOpen(true)}
        className={cn(isMobile && "h-10")}
      >
        <ClipboardList aria-hidden />
        Cardápios
      </Button>
    </div>
  );

  return (
    <>
      <h1 className="sr-only">Dieta</h1>
      <DietHeader
        isMobile={isMobile}
        showScanner={showSlices}
        dayKey={dayKey}
        onChangeDay={onChangeDay}
        onScanBarcode={onScanBarcode}
        onAdd={() => openAddForSlot(freeSlot, "buscar")}
      />

      <div className={"flex flex-col gap-6"}>
        <section
          data-tour="dieta-metas"
          aria-label="Resumo nutricional do dia"
          className={cn(
            "flex flex-col gap-4",
            !isMobile && "rounded-lg border border-border bg-card p-5",
          )}
        >
          <NutritionSummary
            isMobile={isMobile}
            empty={eaten.length === 0}
            totals={tot}
            goals={goals}
            water={water}
            onAddWater={onAddWater}
            actions={quickActions}
          />
        </section>

        <section data-tour="dieta-check" aria-label="Refeições do dia">
          <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
            <Select value={planName} onValueChange={(id) => onChangePlan(id === NO_PLAN ? null : id)}>
              <SelectTrigger
                aria-label="Cardápio deste dia"
                className={cn("-ml-2 w-auto max-w-56 gap-1.5 border-0 bg-transparent px-2 text-sm font-semibold hover:bg-accent", isMobile && "h-10")}
              >
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {plans.map((p) => (
                  <SelectItem key={p.id} value={p.id}>
                    {p.name}
                  </SelectItem>
                ))}
                <SelectItem value={NO_PLAN}>Sem cardápio</SelectItem>
              </SelectContent>
            </Select>
            {planned.length > 0 && (
              <span role="status" className="shrink-0 text-xs tabular-nums text-muted-foreground">
                {answered} de {planned.length} marcadas
              </span>
            )}
          </div>
          <div className="divide-y divide-border/60">
            {MEAL_SLOTS.map(({ key, name }) => (
              <MealRow
                key={key}
                name={name}
                meal={day.meals[key]}
                expanded={expanded === key}
                isMobile={isMobile}
                onExpand={() => setExpanded(expanded === key ? null : key)}
                onStatus={(status) => onMealStatus(key, status)}
                onAdd={() => openAddForSlot(key)}
                onEdit={(entry) => setEditing({ open: true, slot: key, entry })}
                onDelete={(id) => onDeleteEntry(key, id)}
              />
            ))}
          </div>
        </section>
      </div>

      <MealPlansDialog
        open={plansOpen}
        onClose={() => setPlansOpen(false)}
        plans={plans}
        foodCatalog={foodCatalog}
        savedMeals={savedMeals}
        goalKcal={goals.kcal}
        onSave={onSavePlan}
        onDelete={onDeletePlan}
      />

      <EditEntryDialog
        open={editing.open}
        entry={editing.entry}
        slotName={MEAL_SLOTS.find((s) => s.key === editing.slot)?.name ?? ""}
        onClose={() => setEditing((prev) => ({ ...prev, open: false }))}
        onSave={(entry) => onUpdateEntry(editing.slot, entry)}
        onDelete={(id) => onDeleteEntry(editing.slot, id)}
        onSwap={(entry) => onSwapEntry(editing.slot, entry)}
      />

      <AddFoodDialog
        open={sheetOpen}
        initialSlot={sheetSlot}
        initialTab={sheetInitialTab}
        replacing={replacing}
        pendingSlots={pendingSlots}
        showSlices={showSlices}
        foodCatalog={foodCatalog}
        savedMeals={savedMeals}
        onSaveMeal={onSaveMeal}
        onDeleteMeal={onDeleteMeal}
        onClose={onCloseSheet}
        onAddEntry={onAddEntry}
        onRegisterCustomFood={onRegisterCustomFood}
        onScanBarcode={onScanBarcode}
        onToast={onToast}
      />
    </>
  );
}
