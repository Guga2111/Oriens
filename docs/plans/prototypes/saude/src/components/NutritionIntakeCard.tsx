import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
import { NumberTicker } from "@/components/ui/number-ticker";
import { cn } from "@/lib/utils";
import { fmtInt } from "../data/healthFixtures";

interface NutritionIntakeCardProps {
  kcal: number;
  goalKcal: number;
  protein: number;
  goalProtein: number;
  carbs: number;
  goalCarbs: number;
  fat: number;
  goalFat: number;
  onOpenDiary: () => void;
  isMobile?: boolean;
}

type MacroKey = "fat" | "carbs" | "protein";

const DOT_COLS = 6;
const DOT_ROWS = 6;
const TOTAL_DOTS = DOT_COLS * DOT_ROWS;

/** Calorias do dia no disco e os três macros em matrizes de pontos, na mesma ordem da Dieta */
export function NutritionIntakeCard({
  kcal,
  goalKcal,
  protein,
  goalProtein,
  carbs,
  goalCarbs,
  fat,
  goalFat,
  onOpenDiary,
  isMobile = false,
}: NutritionIntakeCardProps) {
  const [activeMacro, setActiveMacro] = useState<MacroKey | null>(null);

  const safeGoal = Math.max(1, goalKcal);
  const rawPct = kcal / safeGoal;
  const clampedPct = Math.max(0, Math.min(1, rawPct));
  const isOver = kcal > safeGoal;
  const remaining = Math.max(0, Math.round(safeGoal - kcal));

  // Geometria do disco circular de progresso
  const discSize = isMobile ? 88 : 108;
  const strokeWidth = isMobile ? 8 : 10;
  const radius = (discSize - strokeWidth) / 2;
  const circumference = 2 * Math.PI * radius;
  const dashOffset = circumference * (1 - clampedPct);

  const macros: {
    key: MacroKey;
    label: string;
    value: number;
    goal: number;
    color: string;
    /** Cabe na coluna estreita do celular */
    short: string;
  }[] = [
    {
      key: "protein",
      label: "Proteína",
      short: "Proteína",
      value: Math.round(protein),
      goal: goalProtein,
      color: "hsl(var(--chart-3))",
    },
    {
      key: "carbs",
      label: "Carboidrato",
      short: isMobile ? "Carbo" : "Carboidrato",
      value: Math.round(carbs),
      goal: goalCarbs,
      color: "hsl(var(--chart-4))",
    },
    {
      key: "fat",
      label: "Gordura",
      short: "Gordura",
      value: Math.round(fat),
      goal: goalFat,
      color: "hsl(var(--chart-5))",
    },
  ];

  const inspected = activeMacro ? macros.find((m) => m.key === activeMacro) ?? null : null;

  return (
    <div
      onPointerLeave={() => setActiveMacro(null)}
      className={cn(
        "flex flex-col gap-4 rounded-2xl border border-border/75 bg-muted/35 dark:bg-muted/30",
        isMobile ? "p-4" : "p-5",
      )}
    >
      {/* Cabeçalho limpo: Alimentos de hoje + seta para o diário */}
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-sm font-semibold tracking-tight text-foreground">
          Alimentos de hoje
        </h3>
        <Button
          type="button"
          onClick={onOpenDiary}
          aria-label="Abrir diário alimentar completo"
          title="Abrir diário alimentar"
          variant="ghost" size="icon" className="relative size-7 after:absolute after:-inset-2"
        >
          <ArrowRight aria-hidden />
        </Button>
      </div>

      {/* Corpo: disco de calorias à esquerda + 3 matrizes de macros à direita */}
      <div className={cn("flex items-center", isMobile ? "gap-3" : "gap-6")}>
        {/* Disco de progresso calórico preenchido com --primary */}
        <div
          role="img"
          aria-label={`${fmtInt(kcal)} de ${fmtInt(safeGoal)} kcal consumidas hoje (${Math.round(rawPct * 100)}%)`}
          className="relative shrink-0"
          style={{ width: discSize, height: discSize }}
        >
          <svg
            width={discSize}
            height={discSize}
            viewBox={`0 0 ${discSize} ${discSize}`}
            className="-rotate-90"
            aria-hidden
          >
            {/* Base interna suave do disco */}
            <circle
              cx={discSize / 2}
              cy={discSize / 2}
              r={radius - strokeWidth / 2}
              className="fill-card/90 dark:fill-card/75"
            />
            {/* Trilha circular */}
            <circle
              cx={discSize / 2}
              cy={discSize / 2}
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              className="stroke-foreground/10"
            />
            {/* Preenchimento na cor principal do Oriens (ou âmbar anti-culpa se passar da meta) */}
            <motion.circle
              cx={discSize / 2}
              cy={discSize / 2}
              r={radius}
              fill="none"
              strokeWidth={strokeWidth}
              strokeLinecap="round"
              stroke={isOver ? "hsl(var(--now))" : "hsl(var(--primary))"}
              strokeDasharray={circumference}
              initial={false}
              animate={{ strokeDashoffset: dashOffset }}
              transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            />
          </svg>

          {/* Leitura central: consumido / máximo */}
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span
              className={cn(
                "font-bold leading-none tracking-tight tabular-nums text-foreground",
                isMobile ? "text-base" : "text-lg",
              )}
            >
              <NumberTicker value={kcal} />
            </span>
            <span className="mt-1 text-2xs font-medium leading-none tabular-nums text-muted-foreground">
              de {fmtInt(safeGoal)}
            </span>
          </div>
        </div>

        {/* 3 colunas de matriz de pontos (Gordura · Carboidrato · Proteína) */}
        <div className={cn("grid min-w-0 flex-1 grid-cols-3", isMobile ? "gap-2" : "gap-4")}>
          {macros.map((m) => {
            const ratio = Math.max(0, Math.min(1, m.value / Math.max(1, m.goal)));
            const filledCount = Math.round(ratio * TOTAL_DOTS);
            const isDimmed = activeMacro !== null && activeMacro !== m.key;

            return (
              <ButtonSurface
                key={m.key}
                onPointerEnter={() => setActiveMacro(m.key)}
                onFocus={() => setActiveMacro(m.key)}
                onBlur={() => setActiveMacro(null)}
                onClick={() => setActiveMacro((cur) => (cur === m.key ? null : m.key))}
                aria-pressed={activeMacro === m.key}
                className={cn(
                  "group flex min-w-0 flex-col items-start gap-2 rounded-lg p-0.5 text-left transition-opacity duration-150 [&_svg]:size-3.5",
                  isDimmed && "opacity-40",
                )}
              >
                <span className="block min-w-0 max-w-full leading-tight">
                  <span className="flex items-center gap-1 text-2xs text-muted-foreground">
                    <span aria-hidden className="size-1.5 shrink-0 rounded-full" style={{ backgroundColor: m.color }} />
                    <span className="truncate">{m.short}</span>
                  </span>
                  <span className="mt-0.5 block text-xs font-semibold tabular-nums text-foreground">{m.value} g</span>
                  <span className="sr-only">
                    de {m.goal} g, {Math.round(ratio * 100)}%
                  </span>
                </span>

                {/* Grade 6×6 preenchida de baixo para cima */}
                <div
                  aria-hidden
                  className="grid w-full max-w-[68px] grid-cols-6 gap-[3px]"
                >
                  {Array.from({ length: TOTAL_DOTS }, (_, idx) => {
                    const rowFromTop = Math.floor(idx / DOT_COLS);
                    const col = idx % DOT_COLS;
                    const rowFromBottom = DOT_ROWS - 1 - rowFromTop;
                    const fillOrder = rowFromBottom * DOT_COLS + col;
                    const lit = fillOrder < filledCount;
                    return (
                      <span
                        key={idx}
                        className={cn(
                          "aspect-square w-full rounded-full transition-colors duration-200",
                          !lit && "bg-foreground/10",
                        )}
                        style={lit ? { backgroundColor: m.color } : undefined}
                      />
                    );
                  })}
                </div>
              </ButtonSurface>
            );
          })}
        </div>
      </div>

      {/* O consumido já está no disco: aqui entra só o que falta, ou o macro em foco */}
      <p role="status" className="border-t border-border/55 pt-3 text-xs tabular-nums text-muted-foreground">
        {inspected ? (
          <>
            <strong className="font-semibold text-foreground">{inspected.label}</strong>: {inspected.value} de {inspected.goal} g ·{" "}
            {Math.round((inspected.value / Math.max(1, inspected.goal)) * 100)}%
          </>
        ) : (
          <>
            <strong className="font-semibold text-foreground">{fmtInt(isOver ? kcal - safeGoal : remaining)} kcal</strong>{" "}
            {isOver ? "acima da meta" : "restam hoje"}
          </>
        )}
      </p>
    </div>
  );
}
