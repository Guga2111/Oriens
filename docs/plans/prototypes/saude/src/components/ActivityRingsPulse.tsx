import { useState } from "react";
import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";
import { dayProgress } from "../data/dayProgress";
import { fmtInt, type PulseDay } from "../data/healthFixtures";
import { ButtonSurface } from "./ButtonSurface";

interface ActivityRingsPulseProps {
  days: PulseDay[];
  selectedKey: string;
  onSelect: (key: string) => void;
  kcalGoal: number;
  proteinGoal: number;
  waterGoal: number;
}

type RingKey = "train" | "prot" | "water";

interface Ring {
  key: RingKey;
  label: string;
  value: string;
  detail: string;
  /** null quando a meta não vale para o dia */
  pct: number | null;
  radius: number;
  color: string;
}

const liters = (ml: number) => (ml / 1000).toLocaleString("pt-BR", { maximumFractionDigits: 2 });

function ringsOf(day: PulseDay, proteinGoal: number, waterGoal: number): Ring[] {
  const progress = dayProgress(day, proteinGoal, waterGoal);
  return [
    {
      key: "train",
      label: "Treino",
      value: day.workout ?? "Descanso",
      detail: day.trainNote ?? "",
      pct: progress.train,
      radius: 58,
      color: "hsl(var(--primary))",
    },
    {
      key: "prot",
      label: "Proteína",
      value: day.logged ? `${day.prot} g` : "Sem registro",
      detail: day.logged ? `de ${proteinGoal} g` : "Fora da média",
      pct: progress.protein,
      radius: 44,
      color: "hsl(var(--chart-3))",
    },
    {
      key: "water",
      label: "Água",
      value: `${liters(day.water ?? 0)} L`,
      detail: `de ${liters(waterGoal)} L`,
      pct: progress.water,
      radius: 30,
      color: "hsl(var(--chart-4))",
    },
  ];
}

function RingChart({ rings, hot, onHot, title, children }: { rings: Ring[]; hot: RingKey | null; onHot: (key: RingKey) => void; title: string; children: React.ReactNode }) {
  return (
    <div className="relative mx-auto flex size-[152px] items-center justify-center">
      <svg viewBox="0 0 152 152" className="size-full -rotate-90" role="img" aria-label={title}>
        {rings.map((ring) => {
          const circ = 2 * Math.PI * ring.radius;
          const pct = ring.pct ?? 0;
          return (
            <g
              key={ring.key}
              onPointerEnter={() => onHot(ring.key)}
              className={cn("transition-opacity", hot !== null && hot !== ring.key && "opacity-20")}
            >
              <circle cx="76" cy="76" r={ring.radius} fill="none" stroke={ring.color} strokeOpacity={0.16} strokeWidth={10} />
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
                animate={{ strokeDashoffset: circ * (1 - pct / 100), opacity: pct === 0 ? 0 : 1 }}
                transition={{ duration: 0.55, ease: [0.22, 1, 0.36, 1] }}
              />
            </g>
          );
        })}
      </svg>
      <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center text-center">{children}</div>
    </div>
  );
}

function RingLegend({ rings, hot, onHot }: { rings: Ring[]; hot: RingKey | null; onHot: (key: RingKey | null) => void }) {
  return (
    <div className="flex flex-col gap-1">
      {rings.map((ring) => (
        <ButtonSurface
          key={ring.key}
          onPointerEnter={() => onHot(ring.key)}
          onFocus={() => onHot(ring.key)}
          onBlur={() => onHot(null)}
          className={cn("flex items-center gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors", hot === ring.key && "bg-muted")}
        >
          <span aria-hidden className="size-2 shrink-0 rounded-full" style={{ backgroundColor: ring.color }} />
          <span className="min-w-0 flex-1">
            <span className="block text-xs font-medium text-foreground">{ring.label}</span>
            <span className="block truncate text-2xs text-muted-foreground">{ring.detail}</span>
          </span>
          <strong className="shrink-0 text-xs font-semibold tabular-nums text-foreground">{ring.value}</strong>
        </ButtonSurface>
      ))}
    </div>
  );
}

function WeekBars({ days, selectedKey, onSelect, proteinGoal, waterGoal }: Omit<ActivityRingsPulseProps, "kcalGoal">) {
  return (
    <>
      <div className="grid grid-cols-7 gap-1.5" role="group" aria-label="Dias da semana">
        {days.map((day) => {
          const { score } = dayProgress(day, proteinGoal, waterGoal);
          const selected = selectedKey === day.key;
          return (
            <ButtonSurface
              key={day.key}
              onClick={() => onSelect(day.key)}
              aria-pressed={selected}
              className={cn(
                "flex flex-col items-center gap-1.5 rounded-lg px-1 py-2 transition-colors [&_svg]:size-3",
                selected ? "bg-muted" : "hover:bg-accent/50",
              )}
            >
              <span aria-hidden className="flex h-12 w-3 items-end overflow-hidden rounded-sm bg-foreground/10">
                <motion.span
                  initial={false}
                  animate={{ height: `${score}%` }}
                  transition={{ duration: 0.4, ease: [0.22, 1, 0.36, 1] }}
                  className="w-full rounded-sm bg-foreground/60"
                />
              </span>
              <span className={cn("text-2xs", selected ? "font-semibold text-foreground" : "text-muted-foreground")}>{day.dow}</span>
              <span aria-hidden className="flex size-3 items-center justify-center text-primary">
                {day.trained && <Check className="size-3 stroke-[3]" />}
              </span>
              <span className="sr-only">
                {score}% das metas, {day.trained ? `treinou ${day.workout}` : "sem treino feito"}
              </span>
            </ButtonSurface>
          );
        })}
      </div>
      <p className="flex flex-wrap items-center gap-x-4 gap-y-1 text-2xs text-muted-foreground">
        <span className="inline-flex items-center gap-1.5">
          <span aria-hidden className="h-3 w-1.5 rounded-sm bg-foreground/60" />
          Parte das metas cumprida
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Check aria-hidden className="size-3 stroke-[3] text-primary" />
          Treinou
        </span>
      </p>
    </>
  );
}

/** Metas do dia escolhido em três anéis e, abaixo, a semana para comparar e trocar de dia */
export function ActivityRingsPulse({ days, selectedKey, onSelect, kcalGoal, proteinGoal, waterGoal }: ActivityRingsPulseProps) {
  const [hot, setHot] = useState<RingKey | null>(null);
  const day = days.find((d) => d.key === selectedKey) ?? days[days.length - 1];
  const rings = ringsOf(day, proteinGoal, waterGoal);
  const focused = rings.find((r) => r.key === hot);
  const over = day.logged ? day.kcal - kcalGoal : 0;

  return (
    <div className="flex flex-col gap-4" onPointerLeave={() => setHot(null)}>
      <div className="grid grid-cols-1 items-center gap-4 sm:grid-cols-[152px_minmax(0,1fr)]">
        <RingChart rings={rings} hot={hot} onHot={setHot} title={`Metas de ${day.dow}, ${day.date}`}>
          <span className="text-lg font-semibold leading-none tabular-nums text-foreground">
            {focused ? (focused.pct === null ? "—" : `${focused.pct}%`) : `${dayProgress(day, proteinGoal, waterGoal).score}%`}
          </span>
          <span className="mt-1 text-2xs font-medium text-muted-foreground">{focused ? focused.label : "metas"}</span>
        </RingChart>
        <RingLegend rings={rings} hot={hot} onHot={setHot} />
      </div>

      <div className="flex flex-col gap-2">
        <div className="flex min-h-5 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>
            {day.dow}, {day.date}
            {/* As calorias de hoje já estão em "Alimentos de hoje" */}
            {!day.today && (
              <>
                {" · "}
                <strong className="font-semibold tabular-nums text-foreground">
                  {day.logged ? `${fmtInt(day.kcal)} kcal` : "sem registro de comida"}
                </strong>
              </>
            )}
          </span>
          {!day.today && over > 0 && (
            <Badge variant="warning" className="h-5 px-1.5 text-2xs">
              +{fmtInt(over)} kcal
            </Badge>
          )}
        </div>
        <WeekBars days={days} selectedKey={selectedKey} onSelect={onSelect} proteinGoal={proteinGoal} waterGoal={waterGoal} />
      </div>
    </div>
  );
}
