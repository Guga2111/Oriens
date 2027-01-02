import { Check, Minus, Plus } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { KG_MAX, REPS_MAX, formatWeight } from '@/lib/workout';
import { cn } from '@/lib/utils';
import type { SetValues } from '@/types/health';

const KG_STEP = 2.5;
const RIR_CUE = ['Até a falha técnica', 'Faria mais 1 rep', 'Faria mais 2 reps', 'Faria 3 reps ou mais', 'Confortável, sobraram 4', 'Leve, sobraram 5+'];

function Stepper({ text, less, more, onLess, onMore }: { text: string; less: string; more: string; onLess: () => void; onMore: () => void }) {
  return (
    <div className="flex items-center justify-between rounded-lg border border-border bg-card">
      <Button type="button" onClick={onLess} aria-label={less} variant="ghost" size="icon" className="size-11"><Minus aria-hidden /></Button>
      <span className="select-none text-center text-sm font-semibold tabular-nums text-foreground">{text}</span>
      <Button type="button" onClick={onMore} aria-label={more} variant="ghost" size="icon" className="size-11"><Plus aria-hidden /></Button>
    </div>
  );
}

function RirPicker({ rir, onRir }: { rir: number | null; onRir: (rir: number | null) => void }) {
  return (
    <div className="flex items-center justify-between gap-2 max-md:flex-wrap max-md:gap-y-1.5">
      <span className="min-w-0 flex-1 text-xs text-muted-foreground"><span className="font-semibold text-foreground">RIR</span> · {rir === null ? 'Quantas sobraram?' : RIR_CUE[rir]}</span>
      <div role="group" aria-label="RIR da série ativa" className="flex shrink-0 items-center gap-0.5 rounded-lg bg-muted p-0.5 max-md:w-full">
        {[0, 1, 2, 3].map(value => {
          const top = value === 3;
          // The table takes 4 and 5; here both are "3+".
          const active = rir !== null && (top ? rir >= 3 : rir === value);
          return (
            <Button key={value} type="button" variant="ghost" size="sm" aria-pressed={active} aria-label={top ? 'RIR 3+' : `RIR ${value}`} onClick={() => onRir(active ? null : value)}
              className={cn('font-semibold tabular-nums hover:no-underline max-md:h-11 max-md:min-w-0 max-md:flex-1 md:h-7 md:w-8', active ? 'bg-card' : 'text-muted-foreground')}>
              {top ? '3+' : value}
            </Button>
          );
        })}
      </div>
    </div>
  );
}

/** Quick adjustment of the set of the moment and the only main button of the table. */
export function ActiveSetPanel({ weightKg, reps, rir, title, showRir, onChange, onDone }: {
  weightKg: number | null; reps: number; rir: number | null;
  /** How the set is called in the button that finishes it. */
  title: string;
  showRir: boolean;
  onChange: (change: Partial<SetValues>) => void;
  onDone: () => void;
}) {
  const stepKg = (by: number) => onChange({ weightKg: Math.min(KG_MAX, Math.max(0, Math.round(((weightKg ?? 0) + by) * 100) / 100)) });
  const stepReps = (by: number) => onChange({ reps: Math.min(REPS_MAX, Math.max(1, reps + by)) });
  return (
    <div className="flex flex-col gap-2.5 border-t border-border/50 px-3 pb-3 pt-2.5">
      <div className="grid grid-cols-2 gap-2">
        <Stepper text={weightKg === null ? '— kg' : `${formatWeight(weightKg)} kg`} less="Reduzir 2,5 kg" more="Aumentar 2,5 kg" onLess={() => stepKg(-KG_STEP)} onMore={() => stepKg(KG_STEP)} />
        <Stepper text={`${reps} reps`} less="Reduzir 1 repetição" more="Aumentar 1 repetição" onLess={() => stepReps(-1)} onMore={() => stepReps(1)} />
      </div>
      {showRir && <RirPicker rir={rir} onRir={next => onChange({ rir: next })} />}
      <Button type="button" onClick={onDone} className="h-11 w-full font-semibold"><Check className="stroke-[2.5]" aria-hidden />{title}</Button>
    </div>
  );
}
