import { useState } from "react";
import { Plus, Search, X } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { ButtonSurface } from "./ButtonSurface";
import { scaleEntry } from "./EditEntryDialog";
import { MealPhoto } from "./MealPhoto";
import { useViewportModal } from "./ResponsiveModal";
import { fmtInt, type FoodCatalogItem, type MealEntry } from "../data/healthFixtures";
import { entryFromFood } from "../data/mealPlans";
import { entryFromMeal, type SavedMeal } from "../data/savedMeals";

const PORTIONS = [0.5, 1, 1.5, 2, 3];

interface FoodItemsEditorProps {
  title: string;
  /** Destino usado nos rótulos acessíveis */
  target: string;
  items: MealEntry[];
  foodCatalog: FoodCatalogItem[];
  savedMeals?: SavedMeal[];
  onChange: (items: MealEntry[]) => void;
}

/** Lista de alimentos com porção e busca embutida, usada nos cardápios e nas refeições salvas */
export function FoodItemsEditor({ title, target, items, foodCatalog, savedMeals = [], onChange }: FoodItemsEditorProps) {
  const { isMobile } = useViewportModal();
  const [picking, setPicking] = useState(false);
  return (
    <>
      <div className="flex min-h-9 items-center justify-between gap-2">
        <h4 className="text-sm font-medium">{title}</h4>
        <Button
          type="button"
          variant="ghost"
          size="sm"
          aria-expanded={picking}
          aria-label={picking ? `Fechar busca de ${target}` : `Adicionar alimento em ${target}`}
          onClick={() => setPicking(!picking)}
          className={cn("-mr-2 px-2", isMobile && "h-10")}
        >
          {picking ? "Pronto" : <><Plus aria-hidden /> Alimento</>}
        </Button>
      </div>
      {items.map((it) => (
        <div key={it.id} className="flex min-h-11 items-center gap-1">
          <div className="min-w-0 flex-1">
            <div className="truncate text-sm">{it.name}</div>
            <div className="truncate text-xs tabular-nums text-muted-foreground">
              {it.qty} · {fmtInt(it.kcal)} kcal
            </div>
          </div>
          <Select
            value={String(it.mult ?? 1)}
            onValueChange={(v) => onChange(items.map((x) => (x.id === it.id ? scaleEntry(x, Number(v)) : x)))}
          >
            <SelectTrigger aria-label={`Porções de ${it.name}`} className={cn("w-auto min-w-16 shrink-0 gap-1 tabular-nums", isMobile && "h-10")}>
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="end" className="min-w-20">
              {PORTIONS.map((m) => (
                <SelectItem key={m} value={String(m)}>
                  {m.toLocaleString("pt-BR")}×
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
          <Button
            type="button"
            variant="ghost"
            size="icon"
            aria-label={`Tirar ${it.name} de ${target}`}
            onClick={() => onChange(items.filter((x) => x.id !== it.id))}
            className={cn("-mr-2 shrink-0", isMobile && "size-10")}
          >
            <X aria-hidden />
          </Button>
        </div>
      ))}
      {picking && (
        <FoodPicker
          foods={foodCatalog}
          savedMeals={savedMeals}
          isMobile={isMobile}
          onPick={(entry) => onChange([...items, entry])}
        />
      )}
    </>
  );
}

function FoodPicker({
  foods,
  savedMeals,
  isMobile,
  onPick,
}: {
  foods: FoodCatalogItem[];
  savedMeals: SavedMeal[];
  isMobile: boolean;
  onPick: (entry: MealEntry) => void;
}) {
  const [query, setQuery] = useState("");
  const q = query.trim().toLowerCase();
  const meals = savedMeals.filter((m) => !q || m.name.toLowerCase().includes(q)).slice(0, 3);
  const options = [
    ...meals.map((meal) => ({ id: meal.id, name: meal.name, detail: "Minha refeição", photo: meal.photo, isMeal: true, entry: () => entryFromMeal(meal) })),
    ...foods
      .filter((f) => (q ? f.name.toLowerCase().includes(q) : f.recent))
      .slice(0, 6)
      .map((f) => ({ id: f.id, name: f.name, detail: f.unitLabel, photo: undefined, isMeal: false, entry: () => entryFromFood(f) })),
  ];
  return (
    <div className="mt-1 rounded-lg bg-muted/40 p-2">
      <div className="relative">
        <Search className="pointer-events-none absolute left-2.5 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden />
        <Input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          onKeyDown={(e) => e.key === "Enter" && e.preventDefault()}
          placeholder="Buscar alimento"
          aria-label="Buscar alimento"
          className={cn("bg-card pl-8", isMobile && "h-10")}
        />
      </div>
      <ul className="mt-1">
        {options.map((o) => (
          <li key={o.id}>
            <ButtonSurface onClick={() => onPick(o.entry())} aria-label={`Incluir ${o.name}`} className="flex min-h-11 w-full items-center gap-3 rounded-md px-1 hover:bg-muted">
              {o.isMeal && <MealPhoto src={o.photo} className="size-9" />}
              <span className="min-w-0 flex-1">
                <span className="block truncate text-sm">{o.name}</span>
                <span className="block truncate text-xs text-muted-foreground">{o.detail}</span>
              </span>
              <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{fmtInt(o.entry().kcal)} kcal</span>
              <Plus className="shrink-0" aria-hidden />
            </ButtonSurface>
          </li>
        ))}
      </ul>
      {options.length === 0 && <p className="px-1 py-3 text-xs text-muted-foreground">Nenhum alimento encontrado.</p>}
    </div>
  );
}
