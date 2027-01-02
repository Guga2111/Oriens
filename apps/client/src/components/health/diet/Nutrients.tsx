import { MACROS } from '@/lib/diet';
import { formatInt, missingNote } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { Intake, Nutrition } from '@/types/health';

const upToOne = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 1 }).format;

/** What a source does not tell is not zero. */
function Unknown() {
  return <><span aria-hidden>—</span><span className="sr-only">não informado</span></>;
}

/** How the calories divide among the macros that are known. */
export function MacroBar({ nutrition }: { nutrition: Pick<Nutrition, 'proteinG' | 'carbsG' | 'fatG'> | null }) {
  const parts = MACROS.map(({ key, kcalPerGram }) => (nutrition?.[key] ?? 0) * kcalPerGram);
  const total = Math.max(1, parts.reduce((sum, part) => sum + part, 0));
  return (
    <div aria-hidden className="flex h-2 w-full overflow-hidden rounded-full bg-muted">
      {MACROS.map(({ key, dot }, index) => <span key={key} className={cn('h-full transition-all motion-reduce:transition-none', dot)} style={{ width: `${(parts[index] / total) * 100}%` }} />)}
    </div>
  );
}

/** Calories and macros of one portion. The sum is the one that the API will save; its calories are only shown whole. */
export function NutritionGrid({ nutrition, label }: { nutrition: Nutrition | null; label: string }) {
  const cell = 'rounded-lg bg-card p-2';
  const name = 'flex items-center justify-center gap-1 text-2xs text-muted-foreground';
  return (
    <dl aria-label={label} className="grid grid-cols-4 gap-2 text-center tabular-nums">
      <div className={cell}>
        <dt className={name}>Calorias</dt>
        <dd className="mt-0.5 text-sm font-semibold">{nutrition ? formatInt(nutrition.kcal) : <Unknown />}</dd>
      </div>
      {MACROS.map(({ key, label: macro, short, dot }) => {
        const value = nutrition?.[key] ?? null;
        return (
          <div key={key} className={cell}>
            <dt className={name}>
              <span aria-hidden className={cn('size-1.5 rounded-full', dot)} /><span aria-hidden>{short}</span><span className="sr-only">{macro}</span>
            </dt>
            <dd className="mt-0.5 text-sm font-semibold">{value === null ? <Unknown /> : `${upToOne(value)} g`}</dd>
          </div>
        );
      })}
    </dl>
  );
}

/** "Proteína 32 g · Carboidrato 40 g · Gordura 9 g", with what is missing in the sum. */
export function MacroLine({ intake, className }: { intake: Intake; className?: string }) {
  const { nutrition, missing } = intake;
  if (!nutrition) return null;
  const partial = missingNote(missing);
  return (
    <div className={cn('text-xs tabular-nums text-muted-foreground', className)}>
      <p>{MACROS.map(({ key, label }) => `${label} ${nutrition[key] === null ? 'sem dado' : `${formatInt(nutrition[key]!)} g`}`).join(' · ')}</p>
      {partial && <p className="mt-0.5 text-2xs">{partial}</p>}
    </div>
  );
}
