import { useState } from 'react';
import { Star } from 'lucide-react';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { canRate } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { LibraryCycle, LibraryEntry } from '@/types/entertainment';

function RatingScale({ rating, onPick, large = false }: { rating: number | null; onPick: (value: number) => void; large?: boolean }) {
  return (
    <div role="group" aria-label="Nota de 1 a 10" className="grid grid-cols-10 gap-1">
      {Array.from({ length: 10 }, (_, index) => index + 1).map(value => (
        <Button key={value} type="button" variant="outline" size="sm" aria-pressed={rating === value} onClick={() => onPick(value)}
          className={cn('h-8 px-0 text-[0.8125rem] font-normal tabular-nums aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground',
            large && 'h-10')}>
          {value}
        </Button>
      ))}
    </div>
  );
}

const HINT = '1 não gostei, 10 favorito';

/** The rated cycle when it is not the first one (“2º ciclo”), since a rewatch has its own rating. */
const cycleLabel = (entry: LibraryEntry) => (entry.cycle && entry.cycle.number > 1 ? `${entry.cycle.number}º ciclo` : '');

/**
 * Under the scale: before the new cycle is rated, the rating given to an earlier one (the one the card shows), with
 * its cycle when the item page knows it; otherwise the scale's meaning.
 */
function ratingNote(entry: LibraryEntry, cycles: LibraryCycle[] | undefined) {
  const current = entry.cycle;
  if (!current || current.rating != null || entry.rating == null || current.number < 2) return HINT;
  const earlier = cycles?.filter(cycle => cycle.number < current.number && cycle.rating != null).pop();
  return earlier ? `Antes: ${earlier.rating} no ${earlier.number}º ciclo` : `Antes: ${entry.rating} num ciclo anterior`;
}

/**
 * The personal rating of the latest cycle, from 1 to 10. In Minha lista it opens from the Nota cell, which shows the
 * card's rating (the latest one given, possibly of an earlier cycle); on the item page from the header's Avaliar
 * button, and on a phone in a bottom sheet.
 */
export function RatingPopover({ entry, cycles, variant = 'cell' }: { entry: LibraryEntry; cycles?: LibraryCycle[]; variant?: 'cell' | 'button' }) {
  const [open, setOpen] = useState(false);
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const phone = useMediaQuery('(max-width: 639px)');
  if (!canRate(entry)) return variant === 'cell' ? <span className="text-muted-foreground">—</span> : null;
  const rating = entry.cycle?.rating ?? null;
  const shown = entry.rating ?? null;
  const rated = cycleLabel(entry);
  const note = ratingNote(entry, cycles);
  const save = (value: number | null) => {
    setOpen(false);
    void actions.rate(entry, value);
  };

  if (variant === 'button') {
    const trigger = (
      <Button type="button" variant="outline" size="sm" disabled={busy} aria-haspopup="dialog" aria-expanded={open}
        onClick={phone ? () => setOpen(true) : undefined}>
        <Star aria-hidden className={cn(rating != null && 'fill-current text-primary')} />
        <span>{rating != null ? `Sua nota ${rating}` : 'Avaliar'}</span>
      </Button>
    );
    if (phone) return (
      <>
        {trigger}
        <ResponsiveDialog open={open} onOpenChange={setOpen} title="Sua nota" description={rated ? `${entry.item.title}, ${rated}` : entry.item.title}
          footer={<>
            {rating != null && <Button type="button" variant="ghost" onClick={() => save(null)}>Remover nota</Button>}
            <Button type="button" variant="outline" onClick={() => setOpen(false)}>Fechar</Button>
          </>}>
          <RatingScale rating={rating} onPick={save} large />
          <p className="mt-3 text-xs text-muted-foreground">{note}</p>
        </ResponsiveDialog>
      </>
    );
    return (
      <Popover open={open} onOpenChange={setOpen}>
        <PopoverTrigger asChild>{trigger}</PopoverTrigger>
        <PopoverContent align="end" className="w-[22rem] p-3" aria-label={`Sua nota para ${entry.item.title}`}>
          <RatingPanel rating={rating} cycle={rated} note={note} onPick={save} />
        </PopoverContent>
      </Popover>
    );
  }

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={busy}
          aria-label={shown ? `Sua nota ${shown}, alterar` : `Avaliar ${entry.item.title}`}
          className={cn('relative z-10 -ml-2 border-transparent bg-transparent px-2 font-normal tabular-nums hover:border-input hover:bg-background data-[state=open]:border-input data-[state=open]:bg-background',
            shown ? 'text-sm' : 'text-xs text-muted-foreground')}>
          {shown ?? 'Avaliar'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[22rem] p-3" aria-label={`Sua nota para ${entry.item.title}`}>
        <RatingPanel rating={rating} cycle={rated} note={note} onPick={save} />
      </PopoverContent>
    </Popover>
  );
}

function RatingPanel({ rating, cycle, note, onPick }: { rating: number | null; cycle: string; note: string; onPick: (value: number | null) => void }) {
  return (
    <>
      <p className="mb-2 flex items-baseline gap-2 text-sm font-medium">
        Sua nota{cycle && <span className="text-xs font-normal text-muted-foreground">{cycle}</span>}
      </p>
      <RatingScale rating={rating} onPick={onPick} />
      <div className="mt-2 flex min-h-7 items-center justify-between gap-2 text-xs text-muted-foreground">
        <span>{note}</span>
        {rating != null && <Button type="button" variant="ghost" size="sm" className="-mr-2" onClick={() => onPick(null)}>Remover nota</Button>}
      </div>
    </>
  );
}
