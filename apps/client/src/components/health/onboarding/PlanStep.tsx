import { useId } from 'react';
import { addWeeks, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { Droplet, Minus, Plus, Wheat } from 'lucide-react';
import { RingArc } from '@/components/health/RingArc';
import { FieldNote } from '@/components/health/onboarding/fields';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { formatInt, formatKg, formatLiters, formatPace } from '@/lib/health';
import { parseLocalDate } from '@/lib/date';
import { cn } from '@/lib/utils';
import type { HealthPlan } from '@/types/health';

const KCAL_STEP = 50;
/** Empty room between two arcs, in percent of the ring. */
const RING_GAP = 3;
const MACROS = [
  { key: 'proteinG', label: 'Proteína', kcal: 4, stroke: 'stroke-chart-3', dot: 'bg-chart-3' },
  { key: 'carbsG', label: 'Carboidrato', kcal: 4, stroke: 'stroke-chart-4', dot: 'bg-chart-4' },
  { key: 'fatG', label: 'Gordura', kcal: 9, stroke: 'stroke-chart-5', dot: 'bg-chart-5' },
] as const;

/** The share of the calories of each macro, for the ring. */
function macroShares(plan: HealthPlan) {
  const total = MACROS.reduce((sum, macro) => sum + plan[macro.key] * macro.kcal, 0) || 1;
  let offset = 0;
  return MACROS.map(macro => {
    const share = (plan[macro.key] * macro.kcal * 100) / total;
    const slice = { ...macro, grams: plan[macro.key], share, offset };
    offset += share;
    return slice;
  });
}

function balanceNote({ kcal, expenditureKcal }: HealthPlan) {
  const balance = kcal - expenditureKcal;
  if (balance === 0) return `Igual ao seu gasto diário, de ${formatInt(expenditureKcal)} kcal`;
  return `${formatInt(Math.abs(balance))} kcal ${balance < 0 ? 'abaixo' : 'acima'} do seu gasto diário, de ${formatInt(expenditureKcal)}`;
}

function WeightPath({ plan, targetKg, weeks }: { plan: HealthPlan; targetKg: number; weeks: number }) {
  const losing = targetKg < plan.weightKg;
  const [from, to] = losing ? [8, 56] : [56, 8];
  const monthIn = (count: number) => format(addWeeks(parseLocalDate(plan.calculatedOn)!, count), 'MMM yyyy', { locale: ptBR });
  const milestones = [
    { when: 'Hoje', kg: plan.weightKg },
    { when: monthIn(Math.round(weeks / 2)), kg: (plan.weightKg + targetKg) / 2 },
    { when: monthIn(weeks), kg: targetKg },
  ];
  return (
    <section aria-label="Caminho até a meta" className="border-t border-border pt-4">
      <div className="flex flex-wrap items-baseline justify-between gap-x-3">
        <h3 className="text-sm font-semibold">{weeks} {weeks === 1 ? 'semana' : 'semanas'} até {formatKg(targetKg)} kg</h3>
        <span className="text-xs tabular-nums text-muted-foreground">
          {losing ? '−' : '+'}{formatPace(Math.abs(plan.expectedWeeklyChangeKg))} kg por semana
        </span>
      </div>
      <div className="relative mx-1.5 mt-3 h-16" aria-hidden>
        <svg viewBox="0 0 100 64" preserveAspectRatio="none" className="size-full overflow-visible">
          <line x1="0" x2="100" y1={to} y2={to} vectorEffect="non-scaling-stroke" strokeDasharray="3 4" className="stroke-border" />
          <path d={`M0 ${from} L100 ${to}`} fill="none" strokeWidth="2.5" strokeLinecap="round" vectorEffect="non-scaling-stroke" className="stroke-primary" />
        </svg>
        {[from, 32, to].map((top, index) => (
          <span key={index} style={{ left: `${index * 50}%`, top }}
            className={cn('absolute size-3 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-primary', index === 2 ? 'bg-primary' : 'bg-card')} />
        ))}
      </div>
      <ol className="mt-2 grid grid-cols-3 text-xs tabular-nums">
        {milestones.map(({ when, kg }, index) => (
          <li key={index} className={cn(index === 1 && 'text-center', index === 2 && 'text-right')}>
            <span className="block font-semibold">{formatKg(kg)} kg</span>
            <span className="text-muted-foreground">{when}</span>
          </li>
        ))}
      </ol>
    </section>
  );
}

interface PlanStepProps {
  /** The plan of the calories on screen; undefined while the API has not answered or when it refused them. */
  plan?: HealthPlan;
  /** The API has not answered yet for the calories on screen. */
  pending: boolean;
  /** The calories that the API calculated. */
  suggestedKcal: number;
  /** Set when the calculated calories stopped at the minimum. */
  minimumApplied: boolean;
  targetKg: number | null;
  /** What was typed; null follows the calculated calories. */
  kcal: string | null;
  error?: string;
  onKcal: (kcal: string | null) => void;
}

/** The plan that the API calculated: the calories inside the ring of the macros and the way of the weight to the target. */
export function PlanStep({ plan, pending, suggestedKcal, minimumApplied, targetKg, kcal, error, onKcal }: PlanStepProps) {
  const noteId = useId();
  const text = kcal ?? String(suggestedKcal);
  const slices = plan ? macroShares(plan) : MACROS.map(macro => ({ ...macro, grams: null, share: 0, offset: 0 }));
  // Going back to the calculated value follows it again.
  const change = (next: string) => onKcal(next === String(suggestedKcal) ? null : next);
  const nudge = (step: number) => change(String(Math.max(0, (Number(text) || suggestedKcal) + step)));

  return (
    <>
      <div className="flex flex-col items-center">
        <div className="flex w-full items-center justify-center gap-5">
          <Button type="button" variant="outline" size="icon" aria-label={`Diminuir ${KCAL_STEP} kcal`} onClick={() => nudge(-KCAL_STEP)} className="size-9 rounded-full max-md:size-11"><Minus aria-hidden /></Button>
          <div className="relative size-40 shrink-0">
            <svg viewBox="0 0 160 160" className="size-full -rotate-90" aria-hidden>
              <circle cx="80" cy="80" r="73" fill="none" strokeWidth="10" className="stroke-muted" />
              {slices.map(slice => (
                <RingArc key={slice.key} center={80} radius={73} width={10} percent={slice.share - RING_GAP} offset={slice.offset + RING_GAP / 2} className={slice.stroke} />
              ))}
            </svg>
            <div className="absolute inset-0 flex flex-col items-center justify-center">
              <Input
                inputMode="numeric"
                autoComplete="off"
                maxLength={6}
                aria-label="Calorias por dia"
                aria-invalid={Boolean(error)}
                aria-describedby={noteId}
                value={text && formatInt(Number(text))}
                onChange={event => change(event.target.value.replace(/\D/g, ''))}
                className="h-11 w-28 border-0 bg-transparent px-0 text-center text-3xl font-semibold tabular-nums tracking-tight max-md:h-11 md:text-3xl"
              />
              <span className="text-xs text-muted-foreground">kcal por dia</span>
            </div>
          </div>
          <Button type="button" variant="outline" size="icon" aria-label={`Aumentar ${KCAL_STEP} kcal`} onClick={() => nudge(KCAL_STEP)} className="size-9 rounded-full max-md:size-11"><Plus aria-hidden /></Button>
        </div>
        <FieldNote id={noteId} error={error} hint={plan && !pending ? balanceNote(plan) : 'Calculando…'} className="mt-3 text-center tabular-nums" />
        {kcal !== null && (
          <Button type="button" variant="ghost" size="sm" className="mt-1" onClick={() => onKcal(null)}>Voltar para {formatInt(suggestedKcal)} kcal</Button>
        )}
      </div>

      {minimumApplied && kcal === null && (
        <p role="status" className="rounded-lg bg-muted px-3 py-2.5 text-xs leading-relaxed">
          Paramos em {formatInt(suggestedKcal)} kcal para a meta não ficar baixa demais. O ritmo será menor que o escolhido.
        </p>
      )}

      <dl className="grid grid-cols-3 divide-x divide-border tabular-nums">
        {slices.map(({ key, label, dot, grams, share }) => (
          <div key={key} className="px-2 text-center first:pl-0 last:pr-0">
            <dt className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground"><span className={cn('size-2 shrink-0 rounded-full', dot)} aria-hidden />{label}</dt>
            <dd className="mt-1 text-lg font-semibold leading-tight">{grams === null ? '—' : `${grams} g`}</dd>
            {grams !== null && <dd className="text-xs text-muted-foreground">{Math.round(share)}%</dd>}
          </div>
        ))}
      </dl>

      {plan && plan.weeksToTarget !== null && targetKg !== null && <WeightPath plan={plan} targetKg={targetKg} weeks={plan.weeksToTarget} />}

      <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-border pt-4 text-sm tabular-nums">
        <span className="inline-flex items-center gap-1.5">
          <Droplet className="size-4 text-chart-4" aria-hidden /><strong className="font-semibold">{plan ? formatLiters(plan.waterMl) : '—'}</strong><span className="text-muted-foreground">de água</span>
        </span>
        <span className="inline-flex items-center gap-1.5">
          <Wheat className="size-4 text-muted-foreground" aria-hidden /><strong className="font-semibold">{plan ? `${plan.fiberG} g` : '—'}</strong><span className="text-muted-foreground">de fibras</span>
        </span>
        <span className="w-full text-xs text-muted-foreground">Valores estimados.</span>
      </div>
    </>
  );
}
