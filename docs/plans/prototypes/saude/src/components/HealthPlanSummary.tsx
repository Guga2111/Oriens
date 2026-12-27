import { useId } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Droplet, Minus, Plus, Wheat } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { cn } from "@/lib/utils";
import { useViewportModal } from "./ResponsiveModal";
import { fmt1, fmtInt, TODAY } from "../data/healthFixtures";
import { computePlan, MAX_KCAL, minKcal, type HealthProfile } from "../data/healthProfile";

const KCAL_STEP = 50;
const RING_GAP = 1.2;
const MACROS = [
  { key: "p", label: "Proteína", kcal: 4, stroke: "stroke-chart-3", dot: "bg-chart-3" },
  { key: "c", label: "Carboidrato", kcal: 4, stroke: "stroke-chart-4", dot: "bg-chart-4" },
  { key: "g", label: "Gordura", kcal: 9, stroke: "stroke-chart-5", dot: "bg-chart-5" },
] as const;

/** Mês e ano daqui a tantas semanas */
function monthIn(weeks: number) {
  const date = new Date(`${TODAY}T12:00:00`);
  date.setDate(date.getDate() + Math.round(weeks * 7));
  return `${date.toLocaleDateString("pt-BR", { month: "short" }).replace(".", "")} ${date.getFullYear()}`;
}

function WeightPath({ fromKg, toKg, weeks, weeklyKg }: { fromKg: number; toKg: number; weeks: number; weeklyKg: number }) {
  const gradient = useId();
  const reduced = useReducedMotion();
  const losing = toKg < fromKg;
  const [y0, y1] = losing ? [8, 56] : [56, 8];
  const milestones = [
    { when: "Hoje", kg: fromKg },
    { when: monthIn(weeks / 2), kg: (fromKg + toKg) / 2 },
    { when: monthIn(weeks), kg: toKg },
  ];
  const rate = Math.abs(weeklyKg).toLocaleString("pt-BR", { maximumFractionDigits: 2 });
  return (
    <section aria-label="Caminho até a meta" className="border-t border-border pt-4">
      <div className="flex items-baseline justify-between gap-3">
        <h3 className="text-sm font-semibold">{weeks} {weeks === 1 ? "semana" : "semanas"} até {fmt1(toKg)} kg</h3>
        <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{losing ? "−" : "+"}{rate} kg por semana</span>
      </div>
      <div className="relative mx-1.5 mt-3 h-16">
        <svg viewBox="0 0 100 64" preserveAspectRatio="none" className="size-full overflow-visible" aria-hidden>
          <defs>
            <linearGradient id={gradient} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor="hsl(var(--primary))" stopOpacity="0.22" />
              <stop offset="100%" stopColor="hsl(var(--primary))" stopOpacity="0" />
            </linearGradient>
          </defs>
          <line x1="0" x2="100" y1={y1} y2={y1} vectorEffect="non-scaling-stroke" strokeDasharray="3 4" className="stroke-border" />
          <path d={`M0 ${y0} L100 ${y1} V64 H0 Z`} fill={`url(#${gradient})`} />
          <motion.path
            d={`M0 ${y0} L100 ${y1}`}
            fill="none"
            strokeWidth="2.5"
            strokeLinecap="round"
            vectorEffect="non-scaling-stroke"
            className="stroke-primary"
            initial={reduced ? false : { opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ duration: 0.4 }}
          />
        </svg>
        {[y0, (y0 + y1) / 2, y1].map((y, i) => (
          <span
            key={i}
            aria-hidden
            style={{ left: `${i * 50}%`, top: y }}
            className={cn("absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary", i === 2 ? "bg-primary" : "bg-card")}
          />
        ))}
      </div>
      <ol className="mt-2 grid grid-cols-3 text-xs tabular-nums">
        {milestones.map((m, i) => (
          <li key={m.when + i} className={cn(i === 1 && "text-center", i === 2 && "text-right")}>
            <span className="block font-semibold">{fmt1(m.kg)} kg</span>
            <span className="text-muted-foreground">{m.when}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

interface HealthPlanSummaryProps {
  profile: HealthProfile;
  currentKg: number;
  /** Texto digitado; null usa o valor calculado */
  kcalText: string | null;
  error?: string;
  onKcal: (value: string | null) => void;
}

/** Plano calculado: calorias no centro do anel de macros e o caminho do peso até a meta */
export function HealthPlanSummary({ profile, currentKg, kcalText, error, onKcal }: HealthPlanSummaryProps) {
  const { isMobile } = useViewportModal();
  const noteId = useId();
  const plan = computePlan(profile, currentKg);
  const { goals } = plan;
  const floor = minKcal(profile.sex);
  const valid = goals.kcal >= floor && goals.kcal <= MAX_KCAL;
  const text = kcalText ?? String(plan.suggested);
  const nudge = (delta: number) => {
    const base = Number(text) || plan.suggested;
    onKcal(String(Math.min(MAX_KCAL, Math.max(floor, base + delta))));
  };

  const totalKcal = MACROS.reduce((sum, m) => sum + goals[m.key] * m.kcal, 0);
  let offset = 0;
  const slices = MACROS.map((m) => {
    const share = valid ? ((goals[m.key] * m.kcal) / totalKcal) * 100 : 0;
    const slice = { ...m, share, offset };
    offset += share;
    return slice;
  });
  const balance = goals.kcal - plan.tdee;
  const note = !valid
    ? `Use entre ${fmtInt(floor)} e ${fmtInt(MAX_KCAL)} kcal.`
    : balance === 0
      ? `Igual ao seu gasto diário, de ${fmtInt(plan.tdee)} kcal`
      : `${fmtInt(Math.abs(balance))} kcal ${balance < 0 ? "abaixo" : "acima"} do seu gasto diário, de ${fmtInt(plan.tdee)}`;

  return (
    <>
      <div className="flex flex-col items-center">
        <div className="flex w-full items-center justify-center gap-5">
          <Button type="button" variant="outline" size="icon" aria-label={`Diminuir ${KCAL_STEP} kcal`} disabled={goals.kcal <= floor} onClick={() => nudge(-KCAL_STEP)} className={cn("rounded-full", isMobile ? "size-11" : "size-9")}>
            <Minus aria-hidden />
          </Button>
          <div className="relative size-40">
            <svg viewBox="0 0 160 160" className="size-full -rotate-90" aria-hidden>
              <circle cx="80" cy="80" r="73" fill="none" strokeWidth="10" className="stroke-muted" />
              {slices.map((s) => (
                <circle
                  key={s.key}
                  cx="80"
                  cy="80"
                  r="73"
                  fill="none"
                  strokeWidth="10"
                  pathLength={100}
                  strokeDasharray={`${Math.max(0, s.share - RING_GAP)} 100`}
                  strokeDashoffset={-s.offset}
                  className={cn("transition-[stroke-dasharray,stroke-dashoffset] duration-300 motion-reduce:transition-none", s.stroke, s.share <= RING_GAP && "opacity-0")}
                />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Input
                inputMode="numeric"
                aria-label="Calorias por dia"
                aria-invalid={Boolean(error)}
                aria-describedby={noteId}
                autoComplete="off"
                maxLength={5}
                value={text && fmtInt(Number(text))}
                onChange={(e) => onKcal(e.target.value.replace(/\D/g, ""))}
                className="h-11 w-28 border-0 bg-transparent px-0 text-center text-3xl font-semibold tabular-nums tracking-tight shadow-none md:text-3xl"
              />
              <span className="text-xs text-muted-foreground">kcal por dia</span>
            </div>
          </div>
          <Button type="button" variant="outline" size="icon" aria-label={`Aumentar ${KCAL_STEP} kcal`} disabled={goals.kcal >= MAX_KCAL} onClick={() => nudge(KCAL_STEP)} className={cn("rounded-full", isMobile ? "size-11" : "size-9")}>
            <Plus aria-hidden />
          </Button>
        </div>
        <p id={noteId} role={error ? "alert" : undefined} className={cn("mt-3 text-center text-xs tabular-nums", error ? "text-now" : "text-muted-foreground")}>
          {note}
        </p>
        {kcalText !== null && Number(kcalText) !== plan.suggested && (
          <Button type="button" variant="ghost" size="sm" className={cn("mt-1 text-xs", isMobile && "h-10")} onClick={() => onKcal(null)}>
            Voltar para {fmtInt(plan.suggested)} kcal
          </Button>
        )}
      </div>

      {plan.limited && kcalText === null && (
        <p className="rounded-lg bg-muted px-3 py-2.5 text-xs leading-relaxed">
          Paramos em {fmtInt(plan.suggested)} kcal para a meta não ficar baixa demais. O ritmo será menor que o escolhido.
        </p>
      )}

      <dl className="grid grid-cols-3 divide-x divide-border tabular-nums">
        {slices.map((s) => (
          <div key={s.key} className="px-3 text-center first:pl-0 last:pr-0">
            <dt className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
              <span className={cn("size-2 shrink-0 rounded-full", s.dot)} aria-hidden />
              {s.label}
            </dt>
            <dd className="mt-1 text-lg font-semibold leading-tight">{valid ? `${goals[s.key]} g` : "—"}</dd>
            <dd className="text-xs text-muted-foreground">{valid ? `${Math.round(s.share)}%` : " "}</dd>
          </div>
        ))}
      </dl>

      {valid && plan.weeks && <WeightPath fromKg={currentKg} toKg={profile.targetKg} weeks={plan.weeks} weeklyKg={plan.weeklyKg} />}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-sm tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <Droplet className="size-4 text-chart-4" aria-hidden />
          <strong className="font-semibold">{(goals.water / 1000).toLocaleString("pt-BR")} L</strong>
          <span className="text-muted-foreground">de água</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Wheat className="size-4 text-muted-foreground" aria-hidden />
          <strong className="font-semibold">{valid ? goals.fib : "—"} g</strong>
          <span className="text-muted-foreground">de fibras</span>
        </span>
        <span className="w-full text-xs text-muted-foreground">Valores estimados. Dá para mudar depois em Evolução.</span>
      </div>
    </>
  );
}
