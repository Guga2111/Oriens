import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { cn } from "@/lib/utils";
import { fmtInt } from "../data/healthFixtures";
import { useViewportModal } from "./ResponsiveModal";

/** Valores como texto: campo vazio continua vazio, não vira 0 */
export interface NutritionValues {
  kcal: string;
  p: string;
  c: string;
  g: string;
}

export const EMPTY_NUTRITION: NutritionValues = { kcal: "", p: "", c: "", g: "" };

const MACROS = [
  { key: "p", label: "Proteína", dot: "bg-chart-3", kcalPerGram: 4 },
  { key: "c", label: "Carb", dot: "bg-chart-4", kcalPerGram: 4 },
  { key: "g", label: "Gordura", dot: "bg-chart-5", kcalPerGram: 9 },
] as const;

const bareInputCls =
  "h-auto min-w-0 rounded-none border-0 bg-transparent p-0 font-semibold tabular-nums text-foreground [appearance:textfield] placeholder:text-muted-foreground/60 focus-visible:ring-0 focus-visible:ring-offset-0 max-md:h-auto [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none";
const groupCls =
  "rounded-xl border border-border/75 bg-muted/40 transition-colors focus-within:border-ring focus-within:bg-card focus-within:ring-2 focus-within:ring-ring/30";

export function MacroDistributionBar({ p, c, g }: { p: number; c: number; g: number }) {
  const parts = [p * 4, c * 4, g * 9].map((v) => Math.max(0, v));
  const total = Math.max(1, parts[0] + parts[1] + parts[2]);
  return (
    <div aria-hidden className="flex h-2 w-full overflow-hidden rounded-full bg-muted/70">
      {MACROS.map((m, i) => (
        <span key={m.key} className={cn("h-full transition-all", m.dot)} style={{ width: `${(parts[i] / total) * 100}%` }} />
      ))}
    </div>
  );
}

/**
 * Calorias em destaque + macros, com a unidade dentro do campo (Input Group do shadcn/ui).
 * A área inteira de cada bloco é o rótulo, então tocar em qualquer ponto foca o número.
 */
export function NutritionFields({
  values,
  onChange,
  kcalHint,
  presets,
}: {
  values: NutritionValues;
  onChange: (next: NutritionValues) => void;
  kcalHint?: ReactNode;
  presets?: readonly number[];
}) {
  const { isMobile } = useViewportModal();
  const set = (key: keyof NutritionValues, value: string) => onChange({ ...values, [key]: value });
  const macroKcal = Math.round(MACROS.reduce((sum, m) => sum + Number(values[m.key]) * m.kcalPerGram, 0));

  return (
    <div className="flex flex-col gap-4">
      <div className="flex flex-col gap-2">
        <Label className={cn(groupCls, "flex cursor-text font-normal items-center justify-between gap-3 px-4 py-2.5")}>
          <span className="min-w-0">
            <span className="block text-sm font-medium text-foreground">Calorias</span>
            {kcalHint && <span className="block text-xs text-muted-foreground">{kcalHint}</span>}
          </span>
          <span className="flex shrink-0 items-baseline gap-1.5">
            <Input
              type="number"
              inputMode="numeric"
              min="0"
              required
              placeholder="0"
              aria-label="Calorias em kcal"
              value={values.kcal}
              onChange={(e) => set("kcal", e.target.value)}
              className={cn(bareInputCls, "w-28 text-right text-3xl tracking-tight md:text-3xl")}
            />
            <span className="text-sm text-muted-foreground">kcal</span>
          </span>
        </Label>
        {presets && (
          <div role="group" aria-label="Calorias prontas" className="grid select-none grid-cols-4 gap-2">
            {presets.map((val) => {
              const active = Number(values.kcal) === val;
              return (
                <Button
                  key={val}
                  type="button"
                  aria-pressed={active}
                  onClick={() => set("kcal", String(val))}
                  variant="secondary" className={cn("tabular-nums", isMobile && "h-10", active ? "bg-primary/15 hover:bg-primary/20" : "text-muted-foreground")}
                >
                  {val}
                </Button>
              );
            })}
          </div>
        )}
      </div>

      <fieldset className="flex flex-col gap-2.5">
        <legend className="mb-2.5 text-sm font-medium text-foreground">
          Macros <span className="font-normal text-muted-foreground">(opcional)</span>
        </legend>
        <div className="grid grid-cols-3 gap-2">
          {MACROS.map((m) => (
            <Label key={m.key} className={cn(groupCls, "flex cursor-text font-normal flex-col gap-1 px-3 py-2.5")}>
              <span className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span className={cn("size-1.5 rounded-full", m.dot)} aria-hidden />
                {m.label}
              </span>
              <span className="flex items-baseline gap-1">
                <Input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  placeholder="0"
                  aria-label={`${m.label} em gramas`}
                  value={values[m.key]}
                  onChange={(e) => set(m.key, e.target.value)}
                  className={cn(bareInputCls, "w-full flex-1 text-base md:text-base")}
                />
                <span className="text-xs text-muted-foreground">g</span>
              </span>
            </Label>
          ))}
        </div>
        <MacroDistributionBar p={Number(values.p)} c={Number(values.c)} g={Number(values.g)} />
        {/* Altura reservada: o atalho aparece sem empurrar o formulário */}
        <div className="flex h-10 items-center justify-between gap-2 text-xs tabular-nums text-muted-foreground">
          <span>{macroKcal > 0 ? `Os macros somam ${fmtInt(macroKcal)} kcal` : "Preencha os macros para ver a soma"}</span>
          {macroKcal > 0 && macroKcal !== Number(values.kcal) && (
            <Button
              type="button"
              onClick={() => set("kcal", String(macroKcal))}
              variant="secondary" size="sm" className={cn("shrink-0", isMobile ? "h-10" : "h-8")}
            >
              Usar soma
            </Button>
          )}
        </div>
      </fieldset>
    </div>
  );
}
