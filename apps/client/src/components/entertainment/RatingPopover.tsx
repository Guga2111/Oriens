import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { canRate } from '@/lib/entertainment';
import { cn } from '@/lib/utils';
import type { LibraryEntry } from '@/types/entertainment';

/** The personal rating of the latest cycle, from 1 to 10, in a panel opened from the Nota cell. */
export function RatingPopover({ entry }: { entry: LibraryEntry }) {
  const [open, setOpen] = useState(false);
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  if (!canRate(entry)) return <span className="text-muted-foreground">—</span>;
  const rating = entry.cycle?.rating ?? null;
  const save = (value: number | null) => {
    setOpen(false);
    void actions.rate(entry, value);
  };

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button type="button" variant="outline" size="sm" disabled={busy}
          aria-label={rating ? `Sua nota ${rating}, alterar` : `Avaliar ${entry.item.title}`}
          className={cn('relative z-10 -ml-2 border-transparent bg-transparent px-2 font-normal tabular-nums hover:border-input hover:bg-background data-[state=open]:border-input data-[state=open]:bg-background',
            rating ? 'text-sm' : 'text-xs text-muted-foreground')}>
          {rating ?? 'Avaliar'}
        </Button>
      </PopoverTrigger>
      <PopoverContent align="start" className="w-[22rem] p-3" aria-label={`Sua nota para ${entry.item.title}`}>
        <p className="mb-2 text-sm font-medium">Sua nota</p>
        <div role="group" aria-label="Nota de 1 a 10" className="grid grid-cols-10 gap-1">
          {Array.from({ length: 10 }, (_, index) => index + 1).map(value => (
            <Button key={value} type="button" variant="outline" size="sm" aria-pressed={rating === value} onClick={() => save(value)}
              className="h-8 px-0 text-[0.8125rem] font-normal tabular-nums aria-pressed:border-primary aria-pressed:bg-primary aria-pressed:text-primary-foreground">
              {value}
            </Button>
          ))}
        </div>
        <div className="mt-2 flex min-h-7 items-center justify-between gap-2 text-xs text-muted-foreground">
          <span>1 não gostei, 10 favorito</span>
          {rating != null && <Button type="button" variant="ghost" size="sm" className="-mr-2" onClick={() => save(null)}>Remover nota</Button>}
        </div>
      </PopoverContent>
    </Popover>
  );
}
