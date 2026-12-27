import { useState } from "react";
import { motion } from "framer-motion";
import { ArrowRight, Droplet, Drumstick, Wheat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ButtonSurface } from "./ButtonSurface";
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

/**
 * Cartão "Alimentos de hoje" inspirado no card de Nutrição do Bevel:
 * - Disco circular à esquerda preenchido na cor principal do Oriens (--primary)
 *   exibindo calorias consumidas e meta diária (com postura anti-culpa em --now se passar).
 * - 3 matrizes de pontos à direita (Gordura, Carboidrato e Proteína) preenchidas de baixo
 *   para cima conforme o avanço do dia; tocar ou passar o mouse detalha o macro no rodapé.
 * - Rodapé limpo em kcal (substituindo Glicemia / mmol/L).
 */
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
    icon: typeof Droplet;
  }[] = [
    {
      key: "fat",
      label: "Gordura",
      value: Math.round(fat),
      goal: goalFat,
      color: "hsl(var(--chart-5))",
      icon: Droplet,
    },
    {
      key: "carbs",
      label: "Carboidrato",
      value: Math.round(carbs),
      goal: goalCarbs,
      color: "hsl(var(--chart-4))",
      icon: Wheat,
    },
    {
      key: "protein",
      label: "Proteína",
      value: Math.round(protein),
      goal: goalProtein,
      color: "hsl(var(--chart-3))",
      icon: Drumstick,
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
          variant="ghost" size="icon" className="size-7"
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
              {fmtInt(kcal)}
            </span>
            <span className="mt-1 text-[10px] font-medium leading-none tabular-nums text-muted-foreground">
              / {fmtInt(safeGoal)}
            </span>
            <span className="mt-0.5 text-[9px] font-medium uppercase tracking-wide text-muted-foreground/80">
              kcal
            </span>
          </div>
        </div>

        {/* 3 colunas de matriz de pontos (Gordura · Carboidrato · Proteína) */}
        <div className={cn("grid min-w-0 flex-1 grid-cols-3", isMobile ? "gap-2" : "gap-4")}>
          {macros.map((m) => {
            const Icon = m.icon;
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
                aria-label={`${m.label}: ${m.value} de ${m.goal} gramas (${Math.round(ratio * 100)}%)`}
                className={cn(
                  "group flex min-w-0 flex-col items-start gap-2 rounded-lg p-0.5 text-left transition-opacity duration-150 [&_svg]:size-3.5",
                  isDimmed && "opacity-40",
                )}
              >
                <div className="flex items-center gap-1 whitespace-nowrap">
                  <Icon className="size-3.5 shrink-0" style={{ color: m.color }} aria-hidden />
                  <span className={cn("font-semibold tabular-nums text-foreground", isMobile ? "text-[11px]" : "text-xs")}>
                    {m.value} g
                  </span>
                </div>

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

      {/* Rodapé em kcal (no lugar de Glicemia / mmol/L) */}
      <div className="flex items-center justify-between gap-2 border-t border-border/55 pt-3 text-xs">
        <div className="flex min-w-0 items-center gap-2">
          <span
            aria-hidden
            className="size-2 shrink-0 rounded-full"
            style={{
              backgroundColor: inspected
                ? inspected.color
                : isOver
                  ? "hsl(var(--now))"
                  : "hsl(var(--primary))",
            }}
          />
          <span className="truncate font-medium text-foreground">
            {inspected ? inspected.label : "Calorias"}
          </span>
          {!inspected && (
            <span className="hidden text-muted-foreground sm:inline">
              {isOver
                ? `· +${fmtInt(kcal - safeGoal)} acima`
                : `· ${fmtInt(remaining)} restam`}
            </span>
          )}
        </div>

        <div className="shrink-0 tabular-nums">
          {inspected ? (
            <>
              <span className="font-semibold text-foreground">{inspected.value}</span>
              <span className="text-muted-foreground">
                {" "}
                / {inspected.goal} g · {Math.round((inspected.value / Math.max(1, inspected.goal)) * 100)}%
              </span>
            </>
          ) : (
            <>
              <span className="font-semibold text-foreground">{fmtInt(kcal)}</span>
              <span className="text-muted-foreground"> / {fmtInt(safeGoal)} kcal</span>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
