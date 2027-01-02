import { periodStory } from '@/lib/evolution';
import type { HealthEvolution } from '@/types/health';

/** What the records of the period say, in words. */
export function PeriodStory({ evolution }: { evolution: HealthEvolution }) {
  return (
    <section aria-label="Síntese do período" className="flex flex-col gap-2.5">
      <h2 className="text-sm font-semibold text-foreground">O que aconteceu no período</h2>
      <dl className="grid gap-x-3 gap-y-2 text-sm leading-relaxed md:grid-cols-[4.5rem_minmax(0,1fr)]">
        {periodStory(evolution).map(({ key, title, text }) => (
          <div key={key} className="contents max-md:block">
            <dt className="text-xs font-medium leading-relaxed text-muted-foreground md:pt-0.5">{title}</dt>
            <dd className="tabular-nums text-foreground">{text}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
