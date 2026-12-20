import { Link } from 'react-router';
import { RotateCcw } from 'lucide-react';
import { entryPath } from '@/lib/entertainment';
import { inPeriod } from '@/lib/entertainment-summary';
import { cn } from '@/lib/utils';
import type { LibrarySummary } from '@/types/entertainment';
import { MediaCover } from '../MediaCover';

const chip = 'absolute top-1.5 h-[1.375rem] rounded-full bg-background/90 text-xs font-semibold tabular-nums text-foreground';

/**
 * Mais revisitadas: a shelf of covers with the position and the number of cycles; the cover, the title and the badges
 * open the entry.
 */
export function RevisitedShelf({ summary }: { summary: LibrarySummary }) {
  const { revisited } = summary;
  return (
    <>
      {revisited.length ? (
        <ol className="grid grid-cols-4 gap-3">
          {revisited.map((r, k) => (
            <li key={r.entryId} className="group relative flex flex-col gap-1.5">
              <MediaCover item={r.item} className="transition-shadow duration-[120ms] ease-out group-hover:ring-1 group-hover:ring-foreground/20 group-hover:ring-offset-2 group-hover:ring-offset-card" />
              <span aria-hidden className={cn(chip, 'left-1.5 grid w-[1.375rem] place-items-center')}>{k + 1}</span>
              <Link to={entryPath({ id: r.entryId })}
                className="line-clamp-2 min-h-[2.6em] text-[0.8125rem] font-medium leading-[1.3] text-foreground after:absolute after:inset-0 after:rounded-md focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
                <span className="sr-only">{k + 1}º,</span> {r.item.title}<span className="sr-only">, {r.cycles} ciclos</span>
              </Link>
              <span aria-hidden className={cn(chip, 'pointer-events-none right-1.5 inline-flex items-center gap-1 px-[0.4375rem]')}>
                <RotateCcw className="size-3" />{r.cycles}
              </span>
            </li>
          ))}
        </ol>
      ) : <p className="grid min-h-32 place-items-center px-6 text-center text-sm text-muted-foreground">Nenhuma obra revisitada {inPeriod(summary)}.</p>}
      <p className="mt-3 text-xs text-muted-foreground">Revisitar é abrir um novo ciclo de algo que você já concluiu.</p>
    </>
  );
}
