import { Badge } from '@/components/ui/badge';
import { decimal, ratingSource } from '@/lib/entertainment-item';
import { cn } from '@/lib/utils';
import type { MediaType } from '@/types/entertainment';

/**
 * The source's score, apart from the personal rating: the source's name, the value in the brand colour and the /10
 * scale, on a lightly tinted chip without a star.
 */
export function ExternalRatingChip({ type, rating, className }: { type: MediaType; rating: number; className?: string }) {
  const source = ratingSource(type);
  return (
    <Badge variant="chip" aria-label={`Nota ${decimal(rating)} de 10 no ${source}, não a sua`}
      className={cn('gap-[0.3125rem] border-primary/35 bg-primary/[0.08]', className)}>
      <span aria-hidden className="text-muted-foreground">{source}</span>
      <span aria-hidden className="font-semibold tabular-nums text-primary">
        {decimal(rating)}<span className="font-normal text-muted-foreground">/10</span>
      </span>
    </Badge>
  );
}
