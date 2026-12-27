import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { type PulseDay } from "../data/healthFixtures";

interface MobilePulseStripProps {
  days: PulseDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
  proteinGoal: number;
  waterGoal: number;
  todayWaterMl: number;
  onQuickWater: () => void;
}

const WATER_BY_DAY: Record<string, number> = {
  "19": 2500,
  "20": 1800,
  "21": 2900,
  "22": 2650,
  "23": 3100,
  "24": 2750,
  "25": 1750,
};

function MiniRing({
  pct,
  color,
  label,
}: {
  pct: number;
  color: string;
  label: string;
}) {
  const r = 14;
  const circ = 2 * Math.PI * r;
  const offset = circ * (1 - Math.max(0.03, Math.min(1, pct / 100)));

  return (
    <svg viewBox="0 0 36 36" className="size-9 shrink-0 -rotate-90" role="img" aria-label={label}>
      <circle cx="18" cy="18" r={r} fill="none" stroke={color} strokeOpacity={0.18} strokeWidth={3.5} />
      <motion.circle
        cx="18"
        cy="18"
        r={r}
        fill="none"
        stroke={color}
        strokeWidth={3.5}
        strokeLinecap="round"
        strokeDasharray={circ}
        initial={false}
        animate={{ strokeDashoffset: pct === 0 ? circ : offset }}
        transition={{ duration: 0.45, ease: [0.22, 1, 0.36, 1] }}
      />
    </svg>
  );
}

/**
 * Faixa de pulso mobile inspirada em Bevel / WHOOP / Apple Fitness:
 * - Leitura de 3 segundos no topo: 3 mini-anéis (Treino, Proteína, Água) em 1 linha.
 * - Faixa horizontal compacta dos 7 dias clicáveis (sem duplicar calorias ou EWMA).
 */
export function MobilePulseStrip({
  days,
  selectedKey,
  onSelect,
  proteinGoal,
  waterGoal,
  todayWaterMl,
  onQuickWater,
}: MobilePulseStripProps) {
  const active = days.find((d) => d.key === selectedKey) ?? days[days.length - 1];
  const dayWater = active.today ? todayWaterMl : (WATER_BY_DAY[active.key] ?? 2200);

  const trainPct = active.trained ? 100 : active.today ? 35 : 0;
  const protPct = active.logged ? Math.min(100, Math.round((active.prot / proteinGoal) * 100)) : 0;
  const waterPct = Math.min(100, Math.round((dayWater / waterGoal) * 100));

  return (
    <section aria-label="Resumo rápido do dia e da semana" className="flex flex-col gap-3">
      {/* 3 mini-anéis em 1 linha compacta */}
      <div className="grid grid-cols-3 gap-2">
        <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2 py-2">
          <MiniRing pct={trainPct} color="hsl(var(--primary))" label={`Treino ${trainPct}%`} />
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground">Treino</div>
            <div className="truncate text-xs font-semibold text-foreground">
              {active.trained ? "Feito" : active.today ? "Pull B" : "Pausa"}
            </div>
          </div>
        </div>

        <div className="flex items-center gap-2 rounded-lg bg-muted/40 px-2 py-2">
          <MiniRing pct={protPct} color="hsl(var(--chart-3))" label={`Proteína ${protPct}%`} />
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground">Proteína</div>
            <div className="truncate text-xs font-semibold tabular-nums text-foreground">
              {active.logged ? `${protPct}%` : "—"}
            </div>
          </div>
        </div>

        <ButtonSurface
          onClick={onQuickWater}
          aria-label="Adicionar 250 ml de água"
          className="flex items-center gap-2 rounded-lg bg-muted/40 px-2 py-2 text-left transition-colors hover:bg-accent/60 [&_svg]:size-9"
        >
          <MiniRing pct={waterPct} color="hsl(var(--chart-4))" label={`Água ${waterPct}%`} />
          <div className="min-w-0">
            <div className="text-[11px] text-muted-foreground">Água +</div>
            <div className="truncate text-xs font-semibold tabular-nums text-foreground">
              {(dayWater / 1000).toFixed(2).replace(".", ",")} L
            </div>
          </div>
        </ButtonSurface>
      </div>

      {/* Faixa compacta de 7 dias (estilo Apple Fitness / WHOOP) */}
      <div className="grid grid-cols-7 gap-1" role="group" aria-label="Dias da semana">
        {days.map((d) => {
          const isSel = selectedKey === d.key;
          return (
            <ButtonSurface
              key={d.key}
              onClick={() => onSelect(d.key)}
              aria-pressed={isSel}
              aria-label={`${d.dow}, ${d.date}${d.trained ? ` — ${d.workout}` : ""}`}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg py-1.5 transition-colors [&_svg]:size-3",
                isSel ? "bg-muted text-foreground" : "text-muted-foreground hover:bg-muted/50",
              )}
            >
              <span className={cn("text-[11px]", isSel && "font-semibold text-foreground")}>
                {d.dow.slice(0, 3)}
              </span>
              <span
                className={cn(
                  "flex size-5 items-center justify-center rounded-full text-[11px] tabular-nums",
                  d.trained
                    ? "bg-primary text-primary-foreground"
                    : isSel
                      ? "border border-primary/50 bg-card font-semibold text-foreground"
                      : d.logged
                        ? "bg-muted text-foreground"
                        : "bg-muted/40 text-muted-foreground",
                )}
              >
                {d.trained ? <Check className="size-3" /> : d.key}
              </span>
            </ButtonSurface>
          );
        })}
      </div>
    </section>
  );
}
