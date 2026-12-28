import { useState } from "react";
import { Barcode, Check, Plus, Search, X, Zap } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { TabsContent } from "@/components/ui/tabs";
import { cn } from "@/lib/utils";
import { fmt1, type FoodCatalogItem } from "../../data/healthFixtures";
import { ButtonSurface } from "../ButtonSurface";
import { EmptyResult } from "../EmptyResult";
import { MacroDistributionBar } from "../NutritionFields";
import { useViewportModal } from "../ResponsiveModal";
import { fieldCls } from "./shared";

/** Colunas de macro alinhadas ao cabeçalho da lista, para comparar alimentos na vertical */
const MACRO_COLS = [
  { key: "p", label: "Prot", name: "proteína", dot: "bg-chart-3" },
  { key: "c", label: "Carb", name: "carboidrato", dot: "bg-chart-4" },
  { key: "g", label: "Gord", name: "gordura", dot: "bg-chart-5" },
] as const;
const macroColCls = "w-10 shrink-0 text-right";
const MULT_MIN = 0.25;
const MULT_PRESETS = [0.5, 1, 1.5, 2] as const;
const SOURCE_RANK: Record<FoodCatalogItem["source"], number> = { MEUS: 0, TACO: 1, TBCA: 1, OFF_BR: 2 };

interface SearchTabProps {
  catalog: FoodCatalogItem[];
  query: string;
  slotLabel: string;
  showScanner: boolean;
  timesAdded: (id: string) => number;
  onQuery: (query: string) => void;
  onAdd: (item: FoodCatalogItem, portions: number) => void;
  /** Sem resultado, o nome buscado segue para a outra aba */
  onQuick: (name: string) => void;
  onCreate: (name: string) => void;
  onScanBarcode: () => void;
}

/** Porção de um alimento antes de lançar */
function PortionPicker({ food, slotLabel, onBack, onAdd }: { food: FoodCatalogItem; slotLabel: string; onBack: () => void; onAdd: (portions: number) => void }) {
  const { isMobile } = useViewportModal();
  const [text, setText] = useState("1");
  const valid = Number(text) >= MULT_MIN;
  const portions = valid ? Number(text) : 0;
  const scale = food.mult * portions;
  return (
    <div className="flex flex-col gap-4 rounded-xl bg-muted/35 p-4">
      <div className="flex items-start justify-between gap-2">
        <div>
          <strong className="text-sm font-semibold text-foreground">{food.name}</strong>
          <div className="mt-0.5 text-xs text-muted-foreground">
            Porção base: {food.unitLabel} · {food.source === "MEUS" ? "Meu alimento" : food.source}
          </div>
        </div>
        <Button type="button" onClick={onBack} variant="ghost" size="sm" className="text-muted-foreground">
          Trocar
        </Button>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-1">
          {MULT_PRESETS.map((m) => (
            <Button
              key={m}
              type="button"
              aria-pressed={portions === m}
              onClick={() => setText(String(m))}
              variant={portions === m ? "secondary" : "ghost"}
              size="sm"
              className={cn("tabular-nums", isMobile ? "h-10" : "h-8", portions !== m && "font-normal text-muted-foreground")}
            >
              {fmt1(m)}×
            </Button>
          ))}
        </div>
        <div className="flex items-center gap-1.5">
          <span className="text-xs text-muted-foreground">Qtd.</span>
          <Input
            type="number"
            inputMode="decimal"
            step="any"
            min={MULT_MIN}
            aria-invalid={!valid}
            aria-label="Quantidade de porções"
            value={text}
            onChange={(e) => setText(e.target.value)}
            className="w-16 bg-card px-2 text-center font-semibold tabular-nums"
          />
        </div>
      </div>
      <MacroDistributionBar p={food.p * scale} c={food.c * scale} g={food.g * scale} />
      <dl className="grid grid-cols-4 gap-2 text-center tabular-nums">
        <div className="rounded-lg bg-card p-2">
          <dt className="text-2xs text-muted-foreground">Calorias</dt>
          <dd className="mt-0.5 text-sm font-semibold text-foreground">{Math.round(food.kcal * scale)}</dd>
        </div>
        {MACRO_COLS.map((m) => (
          <div key={m.key} className="rounded-lg bg-card p-2">
            <dt className="inline-flex items-center gap-1 text-2xs text-muted-foreground">
              <span aria-hidden className={cn("size-1.5 rounded-full", m.dot)} />
              {m.label}
            </dt>
            <dd className="mt-0.5 text-sm font-semibold text-foreground">{fmt1(food[m.key] * scale)} g</dd>
          </div>
        ))}
      </dl>
      <Button onClick={() => onAdd(portions)} disabled={!valid} className="w-full">
        <Check aria-hidden />
        Adicionar em {slotLabel}
      </Button>
    </div>
  );
}

function FoodRow({ food, count, onPick, onAdd }: { food: FoodCatalogItem; count: number; onPick: () => void; onAdd: () => void }) {
  return (
    <li className="flex items-center gap-3">
      <ButtonSurface onClick={onPick} className="min-w-0 flex-1 rounded-md py-3 text-left transition-opacity hover:opacity-80 [&_svg]:size-3.5">
        <span className="flex items-baseline gap-2">
          <span className="min-w-0 truncate text-sm font-medium text-foreground">{food.name}</span>
          <span className="ml-auto shrink-0 text-sm font-semibold tabular-nums text-foreground">
            {Math.round(food.kcal * food.mult)}
            <span className="ml-1 text-xs font-normal text-muted-foreground">kcal</span>
          </span>
        </span>
        <span className="mt-1 flex h-4 items-center text-xs tabular-nums text-muted-foreground">
          <span className="min-w-0 flex-1 truncate">
            {count > 0 ? (
              <span className="inline-flex items-center gap-1 font-medium text-positive">
                <Check className="size-3.5" aria-hidden />
                Adicionado{count > 1 && ` ×${count}`}
              </span>
            ) : (
              <>
                {food.source === "MEUS" && <span className="font-medium text-primary">Meu · </span>}
                {food.unitLabel}
              </>
            )}
          </span>
          {MACRO_COLS.map((m) => (
            <span key={m.key} className={macroColCls}>
              <span className="sr-only">{m.name} </span>
              {Math.round(food[m.key] * food.mult)}g
            </span>
          ))}
        </span>
      </ButtonSurface>
      <Button
        type="button"
        variant="secondary"
        size="icon"
        onClick={onAdd}
        aria-label={`Adicionar 1 porção de ${food.name}`}
        title="Adicionar 1 porção"
        className={cn("relative size-10 shrink-0 after:absolute after:-inset-1", count > 0 && "bg-positive/15 hover:bg-positive/20")}
      >
        <Plus aria-hidden />
      </Button>
    </li>
  );
}

function SearchBar({ query, showScanner, onQuery, onScanBarcode }: Pick<SearchTabProps, "query" | "showScanner" | "onQuery" | "onScanBarcode">) {
  const { isMobile } = useViewportModal();
  return (
    <div className="flex items-center gap-2 px-5 pt-4">
      <div className="relative flex-1">
        <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
        <Input
          type="search"
          enterKeyHint="search"
          placeholder={isMobile ? "Arroz, tapioca, whey..." : "Buscar arroz, tapioca, whey, feijão..."}
          value={query}
          onChange={(e) => onQuery(e.target.value)}
          className={cn(fieldCls(isMobile), "pl-9 pr-10 text-sm [&::-webkit-search-cancel-button]:hidden")}
          aria-label="Buscar alimento brasileiro"
        />
        {query && (
          <Button type="button" onClick={() => onQuery("")} aria-label="Limpar busca" variant="ghost" size="icon" className="absolute inset-y-0 right-0 h-full w-10">
            <X aria-hidden />
          </Button>
        )}
      </div>
      {showScanner && (
        <Button size="icon" variant="outline" onClick={onScanBarcode} aria-label="Ler código de barras" className={cn("shrink-0", isMobile ? "size-11" : "size-9")}>
          <Barcode aria-hidden />
        </Button>
      )}
    </div>
  );
}

export function SearchTab({ catalog, query, slotLabel, showScanner, timesAdded, onQuery, onAdd, onQuick, onCreate, onScanBarcode }: SearchTabProps) {
  const [picked, setPicked] = useState<FoodCatalogItem | null>(null);
  const q = query.trim().toLowerCase();
  const foods = catalog
    .filter((f) => (!q ? f.recent || f.fav : f.name.toLowerCase().includes(q) || f.source.toLowerCase().includes(q)))
    .sort((a, b) => SOURCE_RANK[a.source] - SOURCE_RANK[b.source]);

  return (
    <TabsContent value="buscar" className="mt-0 flex min-h-0 flex-1 flex-col overflow-hidden data-[state=inactive]:hidden">
      <SearchBar
        query={query}
        showScanner={showScanner}
        onScanBarcode={onScanBarcode}
        onQuery={(text) => {
          onQuery(text);
          setPicked(null);
        }}
      />
      {picked ? (
        <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5 pt-3">
          <PortionPicker
            food={picked}
            slotLabel={slotLabel}
            onBack={() => setPicked(null)}
            onAdd={(portions) => {
              onAdd(picked, portions);
              setPicked(null);
            }}
          />
        </div>
      ) : (
        <>
          {/* Fica fora da área que rola e dispensa repetir P/C/G em cada linha */}
          <div className="flex items-center px-5 pb-1.5 pt-3 text-xs text-muted-foreground">
            <span className="min-w-0 flex-1 truncate">{q ? `Resultados (${foods.length})` : "Recentes e favoritos"}</span>
            {foods.length > 0 && (
              <span aria-hidden className="mr-[3.25rem] flex text-2xs">
                {MACRO_COLS.map((m) => (
                  <span key={m.key} className={cn(macroColCls, "inline-flex items-center justify-end gap-1")}>
                    <span className={cn("size-1.5 rounded-full", m.dot)} />
                    {m.label}
                  </span>
                ))}
              </span>
            )}
          </div>
          <div className="min-h-0 flex-1 overflow-y-auto px-5 pb-5">
            {foods.length === 0 ? (
              <EmptyResult title={`Nenhum alimento para “${query.trim()}”`} description="Lance só as calorias agora ou cadastre o alimento para usar de novo.">
                <Button type="button" size="sm" variant="outline" onClick={() => onQuick(query.trim())}>
                  <Zap aria-hidden />
                  Lançar rápido
                </Button>
                <Button type="button" size="sm" variant="outline" onClick={() => onCreate(query.trim())}>
                  <Plus aria-hidden />
                  Cadastrar alimento
                </Button>
              </EmptyResult>
            ) : (
              <ul className="divide-y divide-border/50">
                {foods.map((food) => (
                  <FoodRow key={food.id} food={food} count={timesAdded(food.id)} onPick={() => setPicked(food)} onAdd={() => onAdd(food, 1)} />
                ))}
              </ul>
            )}
          </div>
        </>
      )}
    </TabsContent>
  );
}
