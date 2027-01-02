import { useState } from "react";
import { Apple, ArrowLeft, Coffee, Moon, Sparkles, Utensils } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { fmtInt, type FoodCatalogItem, type MealEntry, type MealSlotKey } from "../data/healthFixtures";
import { entryFromFood } from "../data/mealPlans";
import { entryFromMeal, type SavedMeal } from "../data/savedMeals";
import { ButtonSurface } from "./ButtonSurface";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { CreateFoodTab, QuickTab, type FoodDraft, type QuickDraft } from "./food/FoodForms";
import { SearchTab } from "./food/SearchTab";
import { EMPTY_NUTRITION } from "./NutritionFields";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, useViewportModal } from "./ResponsiveModal";
import { SavedMealForm } from "./SavedMealForm";
import { SavedMealsTab } from "./SavedMealsTab";

const SLOT_OPTIONS: { key: MealSlotKey; short: string; name: string; icon: typeof Coffee }[] = [
  { key: "cafe", short: "Café", name: "Café da manhã", icon: Coffee },
  { key: "almoco", short: "Almoço", name: "Almoço", icon: Utensils },
  { key: "lanche", short: "Lanche", name: "Lanche", icon: Apple },
  { key: "jantar", short: "Jantar", name: "Jantar", icon: Moon },
  { key: "ceia", short: "Ceia", name: "Ceia", icon: Sparkles },
];

const TABS = [
  ["buscar", "Buscar"],
  ["refeicoes", "Refeições"],
  ["quick", "Rápido"],
  ["custom", "Criar"],
] as const;

type FoodDialogTab = (typeof TABS)[number][0];

interface AddFoodDialogProps {
  open: boolean;
  initialSlot: MealSlotKey;
  initialTab: FoodDialogTab;
  /** Alimento que sai para o escolhido entrar no lugar */
  replacing: MealEntry | null;
  /** Refeições previstas ainda sem check: o que entrar nelas só conta depois de marcar */
  pendingSlots: MealSlotKey[];
  showSlices: boolean;
  foodCatalog: FoodCatalogItem[];
  savedMeals: SavedMeal[];
  onSaveMeal: (meal: SavedMeal) => void;
  onDeleteMeal: (id: string) => void;
  onClose: () => void;
  onAddEntry: (slot: MealSlotKey, entry: MealEntry) => void;
  onRegisterCustomFood: (item: FoodCatalogItem, slot: MealSlotKey, entry: MealEntry) => void;
  onScanBarcode: () => void;
  onToast: (msg: string) => void;
}

/** O conteúdo monta a cada abertura, então os rascunhos começam vazios */
export function AddFoodDialog(props: AddFoodDialogProps) {
  const { isMobile } = useViewportModal();
  return (
    <Dialog open={props.open} onOpenChange={(open) => !open && props.onClose()}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className={cn(
          "flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl focus:outline-none",
          // Altura fixa no celular: trocar de aba ou filtrar a busca não move os controles sob o dedo
          isMobile && "h-[88%]",
        )}
      >
        <AddFoodContent {...props} />
      </DialogContent>
    </Dialog>
  );
}

function SlotPicker({ slot, onSlot }: { slot: MealSlotKey; onSlot: (slot: MealSlotKey) => void }) {
  const { isMobile } = useViewportModal();
  return (
    <div role="group" aria-label="Refeição de destino" className={cn("select-none", isMobile ? "grid grid-cols-5 gap-1" : "flex items-center gap-1")}>
      {SLOT_OPTIONS.map(({ key, short, icon: Icon }) => (
        <ButtonSurface
          key={key}
          aria-pressed={key === slot}
          onClick={() => onSlot(key)}
          className={cn(
            "inline-flex shrink-0 items-center justify-center rounded-lg transition-colors focus-visible:ring-inset [&_svg]:size-3.5",
            isMobile ? "h-12 flex-col gap-1 px-1 text-2xs" : "h-9 gap-1.5 px-2.5 text-xs",
            key === slot ? "bg-secondary font-medium text-foreground" : "text-muted-foreground hover:bg-muted/60 hover:text-foreground",
          )}
        >
          <Icon aria-hidden />
          <span>{short}</span>
        </ButtonSurface>
      ))}
    </div>
  );
}

/** Refeição salva em criação ou edição; ocupa o modal no lugar das abas */
function MealDraftForm({ draft, isNew, foodCatalog, onBack, onSave, onDelete }: { draft: SavedMeal; isNew: boolean; foodCatalog: FoodCatalogItem[]; onBack: () => void; onSave: (meal: SavedMeal) => void; onDelete: (id: string) => void }) {
  const { isMobile } = useViewportModal();
  return (
    <>
      <DialogHeader className="flex-row items-center gap-1 space-y-0 border-b border-border/60 py-3 pl-3 pr-14">
        <Button type="button" variant="ghost" size="icon" onClick={onBack} aria-label="Voltar para Refeições" className={cn(isMobile && "size-10")}>
          <ArrowLeft aria-hidden />
        </Button>
        <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
          {isNew ? "Nova refeição" : "Editar refeição"}
        </DialogTitle>
        <DialogDescription className="sr-only">Foto, nome e alimentos da refeição salva</DialogDescription>
      </DialogHeader>
      <SavedMealForm
        key={draft.id}
        initial={draft}
        foodCatalog={foodCatalog}
        onCancel={onBack}
        onSubmit={(meal) => {
          onSave(meal);
          onBack();
        }}
        onDelete={
          isNew
            ? undefined
            : () => {
                onDelete(draft.id);
                onBack();
              }
        }
      />
    </>
  );
}

function AddFoodContent({
  initialSlot,
  initialTab,
  replacing,
  pendingSlots,
  showSlices,
  foodCatalog,
  savedMeals,
  onSaveMeal,
  onDeleteMeal,
  onClose,
  onAddEntry,
  onRegisterCustomFood,
  onScanBarcode,
  onToast,
}: AddFoodDialogProps) {
  const { isMobile } = useViewportModal();
  const [slot, setSlot] = useState<MealSlotKey>(initialSlot);
  const [tab, setTab] = useState<FoodDialogTab>(initialTab);
  const [query, setQuery] = useState("");
  /** Itens lançados nesta abertura (id do alimento ou refeição + refeição de destino) */
  const [added, setAdded] = useState<{ itemId: string; slot: MealSlotKey; kcal: number }[]>([]);
  const [mealDraft, setMealDraft] = useState<SavedMeal | null>(null);
  const [quick, setQuick] = useState<QuickDraft>({ name: "", values: EMPTY_NUTRITION });
  const [food, setFood] = useState<FoodDraft>({ name: "", qty: "", values: EMPTY_NUTRITION });

  const slotLabel = SLOT_OPTIONS.find((s) => s.key === slot)?.name ?? "Refeição";
  const countNote = pendingSlots.includes(slot) ? " · conta ao marcar" : "";
  const addedHere = added.filter((a) => a.slot === slot);
  const timesAdded = (itemId: string) => addedHere.filter((a) => a.itemId === itemId).length;

  // O modal continua aberto a cada lançamento, para montar a refeição inteira de uma vez
  const addToMeal = (itemId: string, entry: Omit<MealEntry, "id">) => {
    onAddEntry(slot, { ...entry, id: crypto.randomUUID() });
    if (replacing) onClose();
    else setAdded((prev) => [...prev, { itemId, slot, kcal: entry.kcal }]);
  };
  const finish = (message: string) => {
    if (!replacing) onToast(`${message} em ${slotLabel}${countNote}`);
    onClose();
  };

  if (mealDraft) {
    return (
      <MealDraftForm
        draft={mealDraft}
        isNew={!savedMeals.some((m) => m.id === mealDraft.id)}
        foodCatalog={foodCatalog}
        onBack={() => setMealDraft(null)}
        onSave={onSaveMeal}
        onDelete={onDeleteMeal}
      />
    );
  }

  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as FoodDialogTab)} className="contents">
      <DialogHeader className="flex flex-col gap-3 space-y-0 border-b border-border/60 px-5 pb-3.5 pt-4 text-left">
        <div className="min-w-0 pr-7">
          <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-tight", dialogTitleFocusCls)}>
            {replacing ? `Trocar ${replacing.name}` : `Adicionar em ${slotLabel}`}
          </DialogTitle>
          <DialogDescription className={isMobile ? "sr-only" : "mt-0.5 text-xs"}>
            Alimentos brasileiros (TACO e TBCA), suas refeições e lançamento rápido
          </DialogDescription>
        </div>
        {!replacing && <SlotPicker slot={slot} onSlot={setSlot} />}
        <TabsList aria-label="Modo de adição alimentar" indicatorClassName="bg-card" className="grid h-auto grid-cols-4 gap-1 max-md:h-auto">
          {TABS.map(([key, label]) => (
            <TabsTrigger key={key} value={key} className={cn("px-1 text-xs", isMobile ? "h-10" : "h-8")}>
              {label}
            </TabsTrigger>
          ))}
        </TabsList>
      </DialogHeader>

      <SearchTab
        catalog={foodCatalog}
        query={query}
        slotLabel={slotLabel}
        showScanner={showSlices}
        timesAdded={timesAdded}
        onQuery={setQuery}
        onAdd={(item, portions) => addToMeal(item.id, entryFromFood(item, portions))}
        onQuick={(name) => {
          setQuick({ ...quick, name });
          setTab("quick");
        }}
        onCreate={(name) => {
          setFood({ ...food, name });
          setTab("custom");
        }}
        onScanBarcode={onScanBarcode}
      />
      <TabsContent value="refeicoes" className="mt-0 flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-5 py-4 data-[state=inactive]:hidden">
        <SavedMealsTab
          meals={savedMeals}
          timesAdded={timesAdded}
          onAdd={(meal) => addToMeal(meal.id, entryFromMeal(meal))}
          onEdit={setMealDraft}
          onCreate={() => setMealDraft({ id: crypto.randomUUID(), name: "", items: [] })}
        />
      </TabsContent>
      <QuickTab
        draft={quick}
        slotLabel={slotLabel}
        onDraft={setQuick}
        onCancel={onClose}
        onAdd={(entry) => {
          onAddEntry(slot, entry);
          finish(`${entry.name} adicionado`);
        }}
      />
      <CreateFoodTab
        draft={food}
        onDraft={setFood}
        onCancel={onClose}
        onCreate={(item, entry) => {
          onRegisterCustomFood(item, slot, entry);
          finish(`${entry.name} cadastrado e adicionado`);
        }}
      />

      {(tab === "buscar" || tab === "refeicoes") && (
        <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-muted/25 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
          <div role="status" className="min-w-0 text-xs tabular-nums text-muted-foreground">
            {addedHere.length === 0 ? (
              tab === "buscar" ? "Toque no alimento para ajustar a porção" : "Cada refeição entra como um item só"
            ) : (
              <>
                <strong className="block text-sm font-semibold text-foreground">
                  {addedHere.length} {addedHere.length === 1 ? "item" : "itens"} · {fmtInt(addedHere.reduce((sum, a) => sum + a.kcal, 0))} kcal
                </strong>
                <span className="block truncate">
                  em {slotLabel}
                  {countNote}
                </span>
              </>
            )}
          </div>
          <Button type="button" className={cn("shrink-0", isMobile ? "h-11 px-6" : "h-9")} onClick={onClose}>
            Concluir
          </Button>
        </div>
      )}
    </Tabs>
  );
}
