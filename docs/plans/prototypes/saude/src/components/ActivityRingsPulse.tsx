import { useState } from "react";
import { motion } from "framer-motion";
import { Check, Droplet, Dumbbell, Flame } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { ButtonSurface } from "./ButtonSurface";
import { cn } from "@/lib/utils";
import { fmt1, fmt2, fmtInt, type PulseDay } from "../data/healthFixtures";

interface ActivityRingsPulseProps {
  days: PulseDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
  kcalGoal: number;
  proteinGoal?: number;
  waterGoal?: number;
  todayWaterMl?: number;
}

type RingKey = "train" | "prot" | "water";

const WATER_BY_DAY: Record<string, number> = {
  "19": 2500,
  "20": 1800,
  "21": 2900,
  "22": 2650,
  "23": 3100,
  "24": 2750,
  "25": 1750,
};

/**
 * Inspirado no par "Activity Rings + Most Active Days" do BoardUI,
 * construído nativamente em React 18 + Framer Motion + tokens semânticos do Oriens:
 * - 3 anéis concêntricos (Treino, Proteína, Água) que animam suavemente ao trocar o dia.
 * - Hover/foco em um anel ou tile atenua os demais (opacity 0.22) e destaca o valor no centro.
 * - Colunas clicáveis dos 7 dias ("Most Active Days") com cápsulas arredondadas e tendência EWMA.
 */
export function ActivityRingsPulse({
  days,
  selectedKey,
  onSelect,
  kcalGoal,
  proteinGoal = 165,
  waterGoal = 3000,
  todayWaterMl,
}: ActivityRingsPulseProps) {
  const [hotRing, setHotRing] = useState<RingKey | null>(null);

  const active = days.find((d) => d.key === selectedKey) ?? days[days.length - 1];
  const dayWater = active.today && todayWaterMl !== undefined ? todayWaterMl : (WATER_BY_DAY[active.key] ?? 2200);

  const trainPct = active.trained ? 100 : active.today ? 35 : 0;
  const protPct = active.logged ? Math.min(100, Math.round((active.prot / proteinGoal) * 100)) : 0;
  const waterPct = Math.min(100, Math.round((dayWater / waterGoal) * 100));

  const rings: {
    key: RingKey;
    label: string;
    valueText: string;
    subText: string;
    pct: number;
    radius: number;
    color: string;
    icon: typeof Dumbbell;
  }[] = [
    {
      key: "train",
      label: "Treino",
      valueText: active.trained ? active.workout ?? "Concluído" : active.today ? "Previsto" : "Descanso",
      subText: active.trained ? "100% da meta" : active.today ? "Pull B hoje" : "Recuperação",
      pct: trainPct,
      radius: 58,
      color: "hsl(var(--primary))",
      icon: Dumbbell,
    },
    {
      key: "prot",
      label: "Proteína",
      valueText: active.logged ? `${active.prot} g` : "Sem log",
      subText: active.logged ? `de ${proteinGoal} g (${protPct}%)` : "Ignorado na média",
      pct: protPct,
      radius: 44,
      color: "hsl(var(--chart-3))",
      icon: Flame,
    },
    {
      key: "water",
      label: "Água",
      valueText: `${(dayWater / 1000).toFixed(2).replace(".", ",")} L`,
      subText: `de ${(waterGoal / 1000).toFixed(1).replace(".", ",")} L (${waterPct}%)`,
      pct: waterPct,
      radius: 30,
      color: "hsl(var(--chart-4))",
      icon: Droplet,
    },
  ];

  const focusedRing = hotRing ? rings.find((r) => r.key === hotRing) ?? null : null;
  const avgScore = Math.round((trainPct + protPct + waterPct) / 3);
  const overKcal = active.logged && active.kcal > kcalGoal;

  return (
    <div className="flex flex-col gap-4" onPointerLeave={() => setHotRing(null)}>
      {/* Topo: Anéis concêntricos + 3 stat tiles interativos */}
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[152px_minmax(0,1fr)]">
        <div className="relative mx-auto flex size-[152px] items-center justify-center">
          <svg viewBox="0 0 152 152" className="size-full -rotate-90" role="img" aria-label={`Anéis de atividade de ${active.dow}, ${active.date}`}>
            {rings.map((ring) => {
              const circ = 2 * Math.PI * ring.radius;
              const offset = circ * (1 - Math.max(0.02, ring.pct / 100));
              const dimmed = hotRing !== null && hotRing !== ring.key;
              return (
                <g
                  key={ring.key}
                  style={{ opacity: dimmed ? 0.22 : 1, transition: "opacity 180ms ease" }}
                  onPointerEnter={() => setHotRing(ring.key)}
                  className="cursor-pointer"
                >
                  <circle
                    cx="76"
                    cy="76"
                    r={ring.radius}
                    fill="none"
                    stroke={ring.color}
                    strokeOpacity={0.16}
                    strokeWidth={10}
                  />
                  <motion.circle
                    cx="76"
                    cy="76"
                    r={ring.radius}
                    fill="none"
                    stroke={ring.color}
                    strokeWidth={10}
                    strokeLinecap="round"
                    strokeDasharray={circ}
                    initial={false}
                    animate={{ strokeDashoffset: ring.pct === 0 ? circ : offset }}
                    transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
                  />
                </g>
              );
            })}
          </svg>
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">
            <span className="text-lg font-semibold tabular-nums leading-none text-foreground">
              {focusedRing ? `${focusedRing.pct}%` : `${avgScore}%`}
            </span>
            <span className="mt-1 text-[11px] font-medium text-muted-foreground">
              {focusedRing ? focusedRing.label : `${active.dow}, ${active.date.split(" ")[0]}`}
            </span>
          </div>
        </div>

        {/* Stat tiles pareados aos 3 anéis */}
        <div className="flex flex-col gap-1.5">
          {rings.map((ring) => {
            const Icon = ring.icon;
            const isHot = hotRing === ring.key;
            const dimmed = hotRing !== null && !isHot;
            return (
              <ButtonSurface
                key={ring.key}
                onPointerEnter={() => setHotRing(ring.key)}
                onFocus={() => setHotRing(ring.key)}
                onBlur={() => setHotRing(null)}
                className={cn(
                  "flex items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left transition-all [&_svg]:size-3.5",
                  isHot && "bg-accent",
                  dimmed && "opacity-45",
                )}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="flex size-6 shrink-0 items-center justify-center rounded-md"
                    style={{
                      backgroundColor: `color-mix(in srgb, ${ring.color} 10%, transparent)`,
                      color: ring.color,
                    }}
                  >
                    <Icon className="size-3.5" />
                  </span>
                  <div className="min-w-0">
                    <div className="text-xs font-medium text-foreground">{ring.label}</div>
                    <div className="truncate text-2xs text-muted-foreground">{ring.subText}</div>
                  </div>
                </div>
                <strong className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                  {ring.valueText}
                </strong>
              </ButtonSurface>
            );
          })}
        </div>
      </div>

      {/* Base: "Most Active Days" — 7 colunas clicáveis em cápsula */}
      <div className="flex flex-col gap-2">
        <div className="flex items-center justify-between gap-2 text-xs">
          <span className="font-medium text-muted-foreground">
            {active.dow}, {active.date} ·{" "}
            <strong className="tabular-nums text-foreground">
              {active.logged ? `${fmtInt(active.kcal)} kcal` : "Sem registro alimentar"}
            </strong>
          </span>
          <div className="flex items-center gap-1.5">
            {overKcal && (
              <Badge variant="warning" className="h-5 px-1.5 text-2xs">
                +{fmtInt(active.kcal - kcalGoal)} kcal
              </Badge>
            )}
            <span className="text-2xs tabular-nums text-muted-foreground">
              EWMA <strong className="text-foreground">{fmt2(active.trend)} kg</strong>
            </span>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias mais ativos da semana">
          {days.map((d) => {
            const w = d.today && todayWaterMl !== undefined ? todayWaterMl : (WATER_BY_DAY[d.key] ?? 2200);
            const score = Math.round(
              ((d.trained ? 100 : d.today ? 35 : 0) +
                (d.logged ? Math.min(100, (d.prot / proteinGoal) * 100) : 0) +
                Math.min(100, (w / waterGoal) * 100)) /
                3,
            );
            const isSel = selectedKey === d.key;
            return (
              <ButtonSurface
                key={d.key}
                onClick={() => onSelect(d.key)}
                aria-pressed={isSel}
                className={cn(
                  "flex flex-col items-center gap-1.5 rounded-lg px-1 py-2 transition-colors [&_svg]:size-3",
                  isSel ? "bg-muted" : "hover:bg-accent/50",
                )}
              >
                <div className="relative flex h-12 w-3.5 items-end overflow-hidden rounded-full bg-muted">
                  <motion.div
                    initial={false}
                    animate={{ height: `${Math.max(12, score)}%` }}
                    transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                    className={cn(
                      "w-full rounded-full",
                      d.trained ? "bg-primary" : d.logged ? "bg-chart-3/80" : "bg-muted-foreground/30",
                    )}
                  />
                </div>
                <span className={cn("text-2xs", isSel ? "font-semibold text-foreground" : "text-muted-foreground")}>
                  {d.dow}
                </span>
                {/* Marca visual; o texto equivalente fica no sr-only */}
                <span
                  aria-hidden
                  className={cn(
                    "flex size-4 items-center justify-center rounded-full",
                    d.trained ? "bg-primary text-primary-foreground" : "bg-muted",
                  )}
                >
                  {d.trained ? (
                    <Check className="size-2.5" />
                  ) : (
                    <span className="size-1 rounded-full bg-muted-foreground" />
                  )}
                </span>
                <span className="sr-only">{d.trained ? d.workout ?? "Treinou" : d.today ? "Treino previsto" : "Descanso"}</span>
                <span className="text-[11px] tabular-nums text-muted-foreground">{fmt1(d.trend)}</span>
              </ButtonSurface>
            );
          })}
        </div>
      </div>
    </div>
  );
}
