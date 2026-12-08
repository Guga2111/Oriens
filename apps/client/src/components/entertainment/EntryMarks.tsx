import { Heart, Pin } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useLibraryActions, usePendingEntryIds } from '@/hooks/useEntertainment';
import { cn } from '@/lib/utils';
import type { LibraryEntry } from '@/types/entertainment';

/**
 * Favoritar and Fixar no topo. In a row they are quiet icon buttons; over a cover they use the overlay button, inside a
 * `group/tile`. Pressed, the icon fills with the primary colour.
 */
export function EntryMarks({ entry, overCover = false, className }: { entry: LibraryEntry; overCover?: boolean; className?: string }) {
  const actions = useLibraryActions();
  const busy = usePendingEntryIds().includes(entry.id);
  const marks = [
    { on: entry.favorite, icon: Heart, label: entry.favorite ? 'Desfavoritar' : 'Favoritar', act: () => actions.toggleFavorite(entry) },
    { on: entry.pinnedAt != null, icon: Pin, label: entry.pinnedAt ? 'Desafixar' : 'Fixar no topo', act: () => actions.togglePin(entry) },
  ];

  return (
    <div className={cn('flex gap-0.5', overCover && 'gap-1.5', className)}>
      {marks.map(({ on, icon: Icon, label, act }) => (
        <Tooltip key={label}>
          <TooltipTrigger asChild>
            <Button type="button" variant={overCover ? 'overlay' : 'ghost'} size="icon" aria-pressed={on} aria-label={`${label} ${entry.item.title}`}
              disabled={busy} onClick={() => void act()}
              className={cn(!overCover && 'size-7 aria-pressed:text-primary [&[aria-pressed=true]_svg]:fill-current',
                // On a poster the marks show on hover or focus; an active one stays, against the corner.
                overCover && !on && 'md:hidden md:group-focus-within/tile:inline-flex md:group-hover/tile:inline-flex')}>
              <Icon aria-hidden />
            </Button>
          </TooltipTrigger>
          <TooltipContent>{label}</TooltipContent>
        </Tooltip>
      ))}
    </div>
  );
}
