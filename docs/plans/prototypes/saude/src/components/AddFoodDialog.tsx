import { useEffect, useState } from "react";
import {
  Apple,
  ArrowLeft,
  Barcode,
  Check,
  Coffee,
  Moon,
  Plus,
  Search,
  Sparkles,
  Utensils,
  X,
  Zap,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  ModalActions,
  useViewportModal,
} from "./ResponsiveModal";
import { EmptyResult } from "./EmptyResult";
import { EMPTY_NUTRITION, MacroDistributionBar, NutritionFields, type NutritionValues } from "./NutritionFields";
import { Input } from "@/components/ui/input";
import { ButtonSurface } from "./ButtonSurface";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { dialogTitleFocusCls, dialogTitleProps, focusDialogTitle } from "./dialogFocus";
import { SavedMealForm } from "./SavedMealForm";
import { SavedMealsTab } from "./SavedMealsTab";
import { entryFromMeal, type SavedMeal } from "../data/savedMeals";
import { entryFromFood } from "../data/mealPlans";
import {
  fmt1,
  fmtInt,
  type FoodCatalogItem,
  type MealEntry,
  type MealSlotKey,
} from "../data/healthFixtures";

const SLOT_OPTIONS: { key: MealSlotKey; short: string; name: string; icon: typeof Coffee }[] = [
  { key: "cafe", short: "Café", name: "Café da manhã", icon: Coffee },
  { key: "almoco", short: "Almoço", name: "Almoço", icon: Utensils },
  { key: "lanche", short: "Lanche", name: "Lanche", icon: Apple },
  { key: "jantar", short: "Jantar", name: "Jantar", icon: Moon },
  { key: "ceia", short: "Ceia", name: "Ceia", icon: Sparkles },
];

const QUICK_KCAL_PRESETS = [300, 500, 700, 900] as const;
const MULT_MIN = 0.25;
const MULT_PRESETS = [0.5, 1, 1.5, 2] as const;

type FoodDialogTab = "buscar" | "refeicoes" | "quick" | "custom";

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

/** Confirmação inline do item já lançado nesta abertura */
function AddedMark({ count }: { count: number }) {
  return (
    <span className="inline-flex items-center gap-1 font-medium text-positive">
      <Check className="size-3.5" aria-hidden />
      Adicionado{count > 1 && ` ×${count}`}
    </span>
  );
}

/** Colunas de macro alinhadas ao cabeçalho da lista, para comparar alimentos na vertical */
const MACRO_COLS = [
  { key: "p", label: "Prot", name: "proteína", dot: "bg-chart-3" },
  { key: "c", label: "Carb", name: "carboidrato", dot: "bg-chart-4" },
  { key: "g", label: "Gord", name: "gordura", dot: "bg-chart-5" },
] as const;
const macroColCls = "w-10 shrink-0 text-right";
const fieldLabelCls = "flex flex-col gap-1.5 text-sm font-medium text-foreground";

export function AddFoodDialog({
  open,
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
  const [searchQ, setSearchQ] = useState("");
  const [picked, setPicked] = useState<FoodCatalogItem | null>(null);
  const [mult, setMult] = useState("1");
  /** Itens lançados nesta abertura do modal (id do alimento ou refeição + refeição de destino) */
  const [added, setAdded] = useState<{ itemId: string; slot: MealSlotKey; kcal: number }[]>([]);

  /** Refeição salva em criação ou edição; ocupa o modal no lugar das abas */
  const [mealDraft, setMealDraft] = useState<SavedMeal | null>(null);

  const [quickName, setQuickName] = useState("");
  const [quick, setQuick] = useState<NutritionValues>(EMPTY_NUTRITION);
  const [customName, setCustomName] = useState("");
  const [customQty, setCustomQty] = useState("");
  const [custom, setCustom] = useState<NutritionValues>(EMPTY_NUTRITION);

  useEffect(() => {
    if (!open) return;
    setSlot(initialSlot);
    setTab(initialTab);
    setMealDraft(null);
    setPicked(null);
    setMult("1");
    setSearchQ("");
    setAdded([]);
    setQuickName("");
    setQuick(EMPTY_NUTRITION);
    setCustomName("");
    setCustomQty("");
    setCustom(EMPTY_NUTRITION);
  }, [open, initialSlot, initialTab]);

  const rank: Record<FoodCatalogItem["source"], number> = { MEUS: 0, TACO: 1, TBCA: 1, OFF_BR: 2 };
  const q = searchQ.trim().toLowerCase();
  const catalogList = foodCatalog
    .filter((f) => (!q ? f.recent || f.fav : f.name.toLowerCase().includes(q) || f.source.toLowerCase().includes(q)))
    .sort((a, b) => rank[a.source] - rank[b.source]);

  // O modal continua aberto a cada lançamento, para montar a refeição inteira de uma vez
  const addToMeal = (itemId: string, entry: Omit<MealEntry, "id">) => {
    onAddEntry(slot, { ...entry, id: crypto.randomUUID() });
    if (replacing) onClose();
    else setAdded((prev) => [...prev, { itemId, slot, kcal: entry.kcal }]);
  };
  const addedHere = added.filter((a) => a.slot === slot);
  const addedKcal = addedHere.reduce((sum, a) => sum + a.kcal, 0);
  const timesAdded = (itemId: string) => addedHere.filter((a) => a.itemId === itemId).length;

  const quickAddCatalogItem = (item: FoodCatalogItem, portionMult = 1) => {
    addToMeal(item.id, entryFromFood(item, portionMult));
    setPicked(null);
    setMult("1");
  };

  const isValidMult = Number(mult) >= MULT_MIN;
  const multValue = isValidMult ? Number(mult) : 0;
  const fieldCls = cn("bg-muted/40", isMobile ? "h-11 rounded-xl" : "h-9");
  const isNewMeal = !savedMeals.some((m) => m.id === mealDraft?.id);
  const countNote = pendingSlots.includes(slot) ? " · conta ao marcar" : "";
  const slotLabel = SLOT_OPTIONS.find((s) => s.key === slot)?.name ?? "Refeição";

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        onOpenAutoFocus={focusDialogTitle}
        className={cn(
          "flex max-h-[88dvh] w-[calc(100%-1.5rem)] max-w-lg flex-col gap-0 overflow-hidden rounded-2xl border-border/80 bg-card p-0 shadow-2xl focus:outline-none",
          // Altura fixa no celular: trocar de aba ou filtrar a busca não move os controles sob o dedo
          isMobile && "h-[88%]",
        )}
      >
        {mealDraft ? (
          <>
            <DialogHeader className="flex-row items-center gap-1 space-y-0 border-b border-border/60 py-3 pl-3 pr-14">
              <Button type="button" variant="ghost" size="icon" onClick={() => setMealDraft(null)} aria-label="Voltar para Refeições" className={cn(isMobile && "size-10")}>
                <ArrowLeft aria-hidden />
              </Button>
              <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-5", dialogTitleFocusCls)}>
                {isNewMeal ? "Nova refeição" : "Editar refeição"}
              </DialogTitle>
              <DialogDescription className="sr-only">Foto, nome e alimentos da refeição salva</DialogDescription>
            </DialogHeader>
            <SavedMealForm
              key={mealDraft.id}
              initial={mealDraft}
              foodCatalog={foodCatalog}
              onCancel={() => setMealDraft(null)}
              onSubmit={(meal) => {
                onSaveMeal(meal);
                setMealDraft(null);
              }}
              onDelete={
                isNewMeal
                  ? undefined
                  : () => {
                      onDeleteMeal(mealDraft.id);
                      setMealDraft(null);
                    }
              }
            />
          </>
        ) : (
        <Tabs
          value={tab}
          onValueChange={(v) => {
            setTab(v as FoodDialogTab);
            setPicked(null);
          }}
          className="contents"
        >
        {/* Cabeçalho estruturado com troca rápida de refeição */}
        <DialogHeader className="flex flex-col gap-3 space-y-0 border-b border-border/60 px-5 pb-3.5 pt-4 text-left">
          <div className="min-w-0 pr-7">
            <DialogTitle {...dialogTitleProps} className={cn("text-base font-semibold leading-tight", dialogTitleFocusCls)}>
              {replacing ? `Trocar ${replacing.name}` : `Adicionar em ${slotLabel}`}
            </DialogTitle>
            <DialogDescription className={isMobile ? "sr-only" : "mt-0.5 text-xs"}>
              Base brasileira TACO/TBCA, suas refeições e lançamento rápido
            </DialogDescription>
          </div>

          {/* Pílulas com ícone por período da refeição */}
          {!replacing && <div
            role="group"
            aria-label="Refeição de destino"
            className={cn(
              "select-none",
              isMobile ? "grid grid-cols-5 gap-1.5" : "flex items-center gap-1.5",
            )}
          >
            {SLOT_OPTIONS.map((opt) => {
              const active = opt.key === slot;
              const Icon = opt.icon;
              return (
                <ButtonSurface
                  key={opt.key}
                  aria-pressed={active}
                  onClick={() => setSlot(opt.key)}
                  className={cn(
                    "inline-flex shrink-0 items-center justify-center font-medium transition-colors focus-visible:ring-inset [&_svg]:size-3.5",
                    isMobile
                      ? "h-12 flex-col gap-1 rounded-xl px-1 text-[11px]"
                      : "h-9 gap-1.5 rounded-full px-2.5 text-xs",
                    active
                      ? "bg-primary/15 text-foreground"
                      : "bg-muted/55 text-muted-foreground hover:bg-muted hover:text-foreground",
                  )}
                >
                  <Icon className="size-3.5 shrink-0" aria-hidden />
                  <span>{opt.short}</span>
                </ButtonSurface>
              );
            })}
          </div>}

          {/* Navegação segmentada limpa (sem seleção de texto nem anel laranja de autofocus) */}
          <TabsList
            aria-label="Modo de adição alimentar"
            className="grid h-auto grid-cols-4 gap-1 max-md:h-auto"
          >
            {(
              [
                ["buscar", "Buscar BR"],
                ["refeicoes", "Refeições"],
                ["quick", "Rápido"],
                ["custom", "Custom"],
              ] as const
            ).map(([k, label]) => (
              <TabsTrigger key={k} value={k} className={cn("px-1 text-xs data-[state=active]:bg-card", isMobile ? "h-10" : "h-8")}>
                {label}
              </TabsTrigger>
            ))}
          </TabsList>
        </DialogHeader>

        {/* ABA 1: BUSCAR BR */}
        <TabsContent value="buscar" className="mt-0 flex data-[state=inactive]:hidden min-h-0 flex-1 flex-col overflow-hidden">
            <div className="flex items-center gap-2 px-5 pt-4">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <Input
                  type="search"
                  enterKeyHint="search"
                  placeholder={isMobile ? "Arroz, tapioca, whey..." : "Buscar arroz, tapioca, whey, feijão..."}
                  value={searchQ}
                  onChange={(e) => {
                    setSearchQ(e.target.value);
                    setPicked(null);
                  }}
                  className={cn(fieldCls, "pl-9 pr-10 text-sm [&::-webkit-search-cancel-button]:hidden")}
                  aria-label="Buscar alimento brasileiro"
                />
                {searchQ && (
                  <Button
                    type="button"
                    onClick={() => setSearchQ("")}
                    aria-label="Limpar busca"
                    variant="ghost" size="icon" className="absolute inset-y-0 right-0 h-full w-10"
                  >
                    <X />
                  </Button>
                )}
              </div>
              {showSlices && (
                <Button
                  size="icon"
                  variant="outline"
                  onClick={onScanBarcode}
                  aria-label="Scanner código de barras"
                  className={cn("shrink-0", isMobile ? "size-11 rounded-xl" : "size-9 rounded-lg")}
                >
                  <Barcode className="size-4" />
                </Button>
              )}
            </div>

            {/* Cabeçalho das colunas: fica fora da área que rola e dispensa repetir P/C/G em cada linha */}
            {!picked && (
              <div className="flex items-center px-5 pb-1.5 pt-3 text-xs text-muted-foreground">
                <span className="min-w-0 flex-1 truncate">{q ? `Resultados (${catalogList.length})` : "Recentes e favoritos"}</span>
                {catalogList.length > 0 && (
                  <span aria-hidden className="mr-[3.25rem] flex text-[11px]">
                    {MACRO_COLS.map((m) => (
                      <span key={m.key} className={cn(macroColCls, "inline-flex items-center justify-end gap-1")}>
                        <span className={cn("size-1.5 rounded-full", m.dot)} />
                        {m.label}
                      </span>
                    ))}
                  </span>
                )}
              </div>
            )}
            <div className={cn("min-h-0 flex-1 overflow-y-auto bg-card px-5 pb-5", picked && "pt-3")}>
              {picked ? (
                <div className="flex flex-col gap-4 rounded-xl bg-muted/35 p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <strong className="text-sm font-semibold text-foreground">{picked.name}</strong>
                      <div className="mt-0.5 text-xs text-muted-foreground">
                        Porção base: {picked.unitLabel} · {picked.source === "MEUS" ? "Meu alimento" : picked.source}
                      </div>
                    </div>
                    <Button
                      type="button"
                      onClick={() => setPicked(null)}
                      variant="ghost" size="sm" className="text-muted-foreground"
                    >
                      Trocar
                    </Button>
                  </div>

                  {/* Presets de porção + campo livre */}
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5">
                      {MULT_PRESETS.map((m) => (
                        <Button
                          key={m}
                          type="button"
                          onClick={() => setMult(String(m))}
                          variant={multValue === m ? "default" : "outline"} size="sm" className={cn("tabular-nums", isMobile ? "h-10" : "h-8", multValue !== m && "bg-card")}
                        >
                          {fmt1(m)}×
                        </Button>
                      ))}
                    </div>
                    <div className="flex items-center gap-1.5">
                      <span className="text-xs text-muted-foreground">Qtd.</span>
                      <Input
                        type="number"
                        step="0.5"
                        min={MULT_MIN}
                        aria-invalid={!isValidMult}
                        aria-label="Quantidade de porções"
                        value={mult}
                        onChange={(e) => setMult(e.target.value)}
                        className="w-16 bg-card px-2 text-center font-semibold tabular-nums"
                      />
                    </div>
                  </div>

                  <MacroDistributionBar
                    p={picked.p * picked.mult * multValue}
                    c={picked.c * picked.mult * multValue}
                    g={picked.g * picked.mult * multValue}
                  />

                  <div className="grid grid-cols-4 gap-2 text-center text-xs tabular-nums">
                    <div className="rounded-lg bg-card p-2 shadow-sm">
                      <div className="text-[11px] text-muted-foreground">Calorias</div>
                      <div className="mt-0.5 text-sm font-bold text-foreground">
                        {Math.round(picked.kcal * picked.mult * multValue)}
                      </div>
                    </div>
                    <div className="rounded-lg bg-card p-2 shadow-sm">
                      <div className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span className="size-1.5 rounded-full bg-chart-3" />
                        Prot
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {fmt1(picked.p * picked.mult * multValue)}g
                      </div>
                    </div>
                    <div className="rounded-lg bg-card p-2 shadow-sm">
                      <div className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span className="size-1.5 rounded-full bg-chart-4" />
                        Carb
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {fmt1(picked.c * picked.mult * multValue)}g
                      </div>
                    </div>
                    <div className="rounded-lg bg-card p-2 shadow-sm">
                      <div className="inline-flex items-center gap-1 text-[11px] text-muted-foreground">
                        <span className="size-1.5 rounded-full bg-chart-5" />
                        Gord
                      </div>
                      <div className="mt-0.5 text-sm font-semibold text-foreground">
                        {fmt1(picked.g * picked.mult * multValue)}g
                      </div>
                    </div>
                  </div>

                  <Button onClick={() => quickAddCatalogItem(picked, multValue)} disabled={!isValidMult} className="w-full">
                    <Check aria-hidden />
                    Adicionar em {slotLabel}
                  </Button>
                </div>
              ) : (
                <div className="flex flex-col gap-2">
                  {catalogList.length === 0 && (
                    <EmptyResult
                      title={`Nenhum alimento para “${searchQ.trim()}”`}
                      description="Lance só as calorias agora ou cadastre o alimento para usar de novo."
                    >
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setQuickName(searchQ.trim());
                          setTab("quick");
                        }}
                      >
                        <Zap aria-hidden />
                        Lançar rápido
                      </Button>
                      <Button
                        type="button"
                        size="sm"
                        variant="outline"
                        onClick={() => {
                          setCustomName(searchQ.trim());
                          setTab("custom");
                        }}
                      >
                        <Plus aria-hidden />
                        Cadastrar alimento
                      </Button>
                    </EmptyResult>
                  )}

                  <ul className="divide-y divide-border/50">
                    {catalogList.map((f) => {
                      const count = timesAdded(f.id);
                      return (
                        <li key={f.id} className="flex items-center gap-3">
                          <ButtonSurface
                            onClick={() => {
                              setPicked(f);
                              setMult("1");
                            }}
                            className="min-w-0 flex-1 rounded-md py-3 text-left [&_svg]:size-3.5 transition-opacity hover:opacity-80"
                          >
                            <span className="flex items-baseline gap-2">
                              <span className="min-w-0 truncate text-sm font-medium text-foreground">{f.name}</span>
                              <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-foreground">
                                {Math.round(f.kcal * f.mult)}
                                <span className="ml-1 text-xs font-normal text-muted-foreground">kcal</span>
                              </span>
                            </span>
                            <span className="mt-1 flex h-4 items-center text-xs tabular-nums text-muted-foreground">
                              <span className="min-w-0 flex-1 truncate">
                                {count > 0 ? (
                                  <AddedMark count={count} />
                                ) : (
                                  <>
                                    {f.source === "MEUS" && <span className="font-medium text-primary">Meu · </span>}
                                    {f.unitLabel}
                                  </>
                                )}
                              </span>
                              {MACRO_COLS.map((m) => (
                                <span key={m.key} className={macroColCls}>
                                  <span className="sr-only">{m.name} </span>
                                  {Math.round(f[m.key] * f.mult)}g
                                </span>
                              ))}
                            </span>
                          </ButtonSurface>
                          <ButtonSurface
                            onClick={() => quickAddCatalogItem(f, 1)}
                            aria-label={`Adicionar 1 porção de ${f.name}`}
                            title="Adicionar 1 porção"
                            className={cn(
                              "relative flex size-10 shrink-0 items-center justify-center rounded-full text-foreground transition-colors after:absolute after:-inset-1 [&_svg]:size-4",
                              count > 0 ? "bg-positive/15" : "bg-muted/70 hover:bg-primary hover:text-primary-foreground",
                            )}
                          >
                            <Plus className="size-4" aria-hidden />
                          </ButtonSurface>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
            </div>
        </TabsContent>

        {/* ABA 2: REFEIÇÕES SALVAS */}
        <TabsContent value="refeicoes" className="mt-0 flex data-[state=inactive]:hidden min-h-0 flex-1 flex-col gap-1 overflow-y-auto px-5 py-4">
          <SavedMealsTab
            meals={savedMeals}
            timesAdded={timesAdded}
            onAdd={(meal) => addToMeal(meal.id, entryFromMeal(meal))}
            onEdit={setMealDraft}
            onCreate={() => setMealDraft({ id: crypto.randomUUID(), name: "", items: [] })}
          />
        </TabsContent>

        {/* Rodapé ancorado do lançamento em lote (Buscar BR e Refeições) */}
        {(tab === "buscar" || tab === "refeicoes") && (
          <div className="flex items-center justify-between gap-3 border-t border-border/60 bg-muted/25 px-5 pb-[max(0.75rem,env(safe-area-inset-bottom))] pt-3">
            <div role="status" className="min-w-0 text-xs tabular-nums text-muted-foreground">
              {addedHere.length === 0 ? (
                tab === "buscar" ? "Toque no alimento para ajustar a porção" : "Cada refeição entra como um item só"
              ) : (
                <>
                  <strong className="block text-sm font-semibold text-foreground">
                    {addedHere.length} {addedHere.length === 1 ? "item" : "itens"} · {fmtInt(addedKcal)} kcal
                  </strong>
                  <span className="block truncate">em {slotLabel}{countNote}</span>
                </>
              )}
            </div>
            <Button type="button" className={cn("shrink-0", isMobile ? "h-11 rounded-xl px-6" : "h-9")} onClick={onClose}>
              Concluir
            </Button>
          </div>
        )}

        {/* ABA 3: RÁPIDO (Quick-Add) */}
        <TabsContent value="quick" className="mt-0" asChild>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              onAddEntry(slot, {
                id: crypto.randomUUID(),
                name: quickName.trim() || "Lançamento rápido",
                qty: "lançamento rápido",
                kcal: Number(quick.kcal) || 0,
                p: Number(quick.p) || 0,
                c: Number(quick.c) || 0,
                g: Number(quick.g) || 0,
                fib: 0,
                src: "QUICK",
              });
              if (!replacing) onToast(`${quickName.trim() || "Lançamento rápido"} adicionado em ${slotLabel}${countNote}`);
              onClose();
            }}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              <NutritionFields
                values={quick}
                onChange={setQuick}
                kcalHint="Pode ser uma estimativa"
                presets={QUICK_KCAL_PRESETS}
              />
              <Label className={fieldLabelCls}>
                <span>
                  Descrição <span className="font-normal text-muted-foreground">(opcional)</span>
                </span>
                <Input
                  value={quickName}
                  onChange={(e) => setQuickName(e.target.value)}
                  placeholder="Ex.: Almoço fora de casa"
                  className={fieldCls}
                />
              </Label>
            </div>

            <ModalActions onCancel={onClose}>
              <Button type="submit" size="sm">
                Salvar em {slotLabel}
              </Button>
            </ModalActions>
          </form>
        </TabsContent>

        {/* ABA 4: CUSTOM */}
        <TabsContent value="custom" className="mt-0" asChild>
          <form
            className="flex min-h-0 flex-1 flex-col"
            onSubmit={(e) => {
              e.preventDefault();
              const id = crypto.randomUUID();
              const cleanName = customName.trim();
              if (!cleanName) return;
              onRegisterCustomFood(
                {
                  id,
                  name: cleanName,
                  source: "MEUS",
                  fav: true,
                  recent: true,
                  unitLabel: customQty.trim() || "1 porção",
                  mult: 1,
                  kcal: Number(custom.kcal) || 0,
                  p: Number(custom.p) || 0,
                  c: Number(custom.c) || 0,
                  g: Number(custom.g) || 0,
                  fib: 0,
                },
                slot,
                {
                  id,
                  name: cleanName,
                  qty: customQty.trim() || "1 porção",
                  kcal: Number(custom.kcal) || 0,
                  p: Number(custom.p) || 0,
                  c: Number(custom.c) || 0,
                  g: Number(custom.g) || 0,
                  fib: 0,
                  src: "MEUS",
                },
              );
              if (!replacing) onToast(`${cleanName} cadastrado e adicionado em ${slotLabel}${countNote}`);
              setCustomName("");
              onClose();
            }}
          >
            <div className="flex min-h-0 flex-1 flex-col gap-4 overflow-y-auto px-5 py-4">
              <Label className={fieldLabelCls}>
                Nome do alimento
                <Input
                  value={customName}
                  onChange={(e) => setCustomName(e.target.value)}
                  placeholder="Ex.: Panqueca de banana"
                  className={fieldCls}
                  required
                />
              </Label>
              <Label className={fieldLabelCls}>
                Porção caseira
                <Input
                  value={customQty}
                  onChange={(e) => setCustomQty(e.target.value)}
                  placeholder="Ex.: 1 unidade (120 g)"
                  className={fieldCls}
                  required
                />
              </Label>
              <NutritionFields values={custom} onChange={setCustom} kcalHint="Por porção" />
              <p className="text-xs text-muted-foreground">Fica salvo em “Meus alimentos”, só para você.</p>
            </div>

            <ModalActions onCancel={onClose}>
              <Button type="submit" size="sm">
                Cadastrar e adicionar
              </Button>
            </ModalActions>
          </form>
        </TabsContent>
        </Tabs>
        )}
      </DialogContent>
    </Dialog>
  );
}
