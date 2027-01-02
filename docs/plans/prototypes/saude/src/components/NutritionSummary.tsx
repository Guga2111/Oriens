import type { ReactNode } from "react";
import { Droplet } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/utils";
import { NumberTicker } from "@/components/ui/number-ticker";
import { fmtInt } from "../data/healthFixtures";

interface NutritionSummaryProps {
  isMobile: boolean;
  empty: boolean;
  totals: { kcal: number; p: number; c: number; g: number; fib: number };
  goals: { kcal: number; p: number; c: number; g: number; fib: number; water: number };
  water: number;
  onAddWater: (ml: number) => void;
  actions: ReactNode;
}

const MACROS = [
  { key: "p", label: "Proteína", stroke: "stroke-chart-3" },
  { key: "c", label: "Carboidrato", stroke: "stroke-chart-4" },
  { key: "g", label: "Gordura", stroke: "stroke-chart-5" },
] as const;

const GLASS_ML = 250;
const fmtLiters = (ml: number) => (ml / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
const pctOf = (value: number, goal: number) => Math.min(100, (value / Math.max(1, goal)) * 100);

function WaterButtons({ onAddWater, isMobile }: Pick<NutritionSummaryProps, "onAddWater" | "isMobile">) {
  return (
    <div className="flex shrink-0 gap-1.5">
      {[250, 500].map((ml) => (
        <Button
          key={ml}
          size="sm"
          variant="secondary"
          onClick={() => onAddWater(ml)}
          aria-label={`+${ml} ml de água`}
          className={cn("px-3 tabular-nums", isMobile && "h-10")}
        >
          +{ml} ml
        </Button>
      ))}
    </div>
  );
}

function WaterLabel({ water, goal }: { water: number; goal: number }) {
  return (
    <div className="flex items-baseline justify-between gap-2 text-xs">
      <span className="inline-flex items-center gap-1 text-muted-foreground">
        <Droplet className="size-3 self-center text-chart-4" aria-hidden />
        Água
      </span>
      <span className="tabular-nums text-muted-foreground">
        <strong className="font-semibold text-foreground">{fmtLiters(water)}</strong>/{fmtLiters(goal)} L
      </span>
    </div>
  );
}

function Headline({ totals, goals, empty, isMobile }: Pick<NutritionSummaryProps, "totals" | "goals" | "empty" | "isMobile">) {
  const delta = Math.round(totals.kcal - goals.kcal);
  const over = delta > 0;
  return (
    <div>
      <p className={cn("font-semibold leading-none tabular-nums tracking-tight", isMobile ? "text-4xl" : "text-5xl")}>
        {empty ? "—" : <NumberTicker value={delta} from={-goals.kcal} format={(n) => `${n > 0 ? "+" : ""}${fmtInt(Math.abs(n))}`} />}
        <span className={cn("ml-1.5 text-sm font-medium tracking-normal", over ? "text-now" : "text-muted-foreground")}>
          {empty ? "sem registro" : over ? "kcal acima" : "kcal restam"}
        </span>
      </p>
      <p className="mt-2 text-xs tabular-nums text-muted-foreground">
        {fmtInt(totals.kcal)} de {fmtInt(goals.kcal)} kcal · Fibras {Math.round(totals.fib)}/{goals.fib} g
      </p>
    </div>
  );
}

function MacroRing({ macro, value, goal, empty, isMobile }: { macro: (typeof MACROS)[number]; value: number; goal: number; empty: boolean; isMobile: boolean }) {
  const left = Math.round(goal) - Math.round(value);
  return (
    <div className="flex flex-col items-center gap-2 text-center">
      <div className={cn("relative", isMobile ? "size-20" : "size-[88px]")}>
        <svg viewBox="0 0 80 80" className="size-full -rotate-90" aria-hidden>
          <circle cx="40" cy="40" r="35" fill="none" strokeWidth="6" className="stroke-muted" />
          <circle
            cx="40"
            cy="40"
            r="35"
            fill="none"
            strokeWidth="6"
            strokeLinecap="round"
            pathLength={100}
            strokeDasharray="100 100"
            strokeDashoffset={100 - pctOf(value, goal)}
            className={cn("transition-[stroke-dashoffset] duration-300", left < 0 && macro.key !== "p" ? "stroke-now" : macro.stroke, !value && "opacity-0")}
          />
        </svg>
        <div className="absolute inset-0 flex flex-col items-center justify-center">
          <span className="text-lg font-semibold leading-none tabular-nums">
            {empty ? "—" : `${left < 0 ? "+" : ""}${Math.abs(left)}`}
            {!empty && <span className="text-xs font-medium text-muted-foreground">g</span>}
          </span>
          {!empty && <span className="mt-1 text-2xs leading-none text-muted-foreground">{left < 0 ? "acima" : "faltam"}</span>}
        </div>
      </div>
      <div>
        <div className="text-xs font-medium">{macro.label}</div>
        <div className="text-2xs tabular-nums text-muted-foreground">{Math.round(value)} de {goal} g</div>
      </div>
    </div>
  );
}

/** Topo da Dieta: cada macro responde "quanto falta"; a água é contada em copos */
export function NutritionSummary({ isMobile, empty, totals, goals, water, onAddWater, actions }: NutritionSummaryProps) {
  const glasses = Math.ceil(goals.water / GLASS_ML);
  return (
    <>
      <div className={cn("flex", isMobile ? "flex-col gap-5" : "items-center justify-between gap-10")}>
        <div className={cn(!isMobile && "w-72")}>
          <Headline totals={totals} goals={goals} empty={empty} isMobile={isMobile} />
          <Progress
            value={pctOf(totals.kcal, goals.kcal)}
            aria-label="Calorias do dia"
            className={cn("mt-3 h-1.5", totals.kcal > goals.kcal && "[&>div]:bg-now")}
          />
        </div>
        <div className={cn("grid grid-cols-3", isMobile ? "gap-2" : "gap-8")}>
          {MACROS.map((m) => (
            <MacroRing key={m.key} macro={m} value={totals[m.key]} goal={goals[m.key]} empty={empty} isMobile={isMobile} />
          ))}
        </div>
      </div>
      <div className={cn("flex justify-between", isMobile ? "flex-col gap-4" : "items-center gap-6 border-t border-border/70 pt-4")}>
        <div className={cn("flex items-center gap-3", !isMobile && "w-full max-w-md")}>
          <div className="flex min-w-0 flex-1 flex-col gap-1.5">
            <WaterLabel water={water} goal={goals.water} />
            <div className="flex gap-1" aria-hidden>
              {Array.from({ length: glasses }, (_, i) => (
                <span
                  key={i}
                  className={cn("h-3 flex-1 rounded-sm transition-colors", water >= (i + 1) * GLASS_ML ? "bg-chart-4" : "bg-muted")}
                />
              ))}
            </div>
          </div>
          <WaterButtons onAddWater={onAddWater} isMobile={isMobile} />
        </div>
        {actions}
      </div>
    </>
  );
}
