import { useState } from 'react';
import { AspectRatio } from '@/components/ui/aspect-ratio';
import { cn } from '@/lib/utils';
import type { LibraryItem } from '@/types/entertainment';
import { MEDIA_TYPE_ICON } from './mediaTypeIcons';

/**
 * Cover 2:3 cropped with object-fit: cover. Without an image, or when it fails to load, a placeholder in semantic
 * tokens shows the type icon and the title; at thumbnail size only the icon.
 */
export function MediaCover({ item, thumbnail = false, large = false, className }: {
  item: Pick<LibraryItem, 'title' | 'type' | 'images'>;
  thumbnail?: boolean;
  /** The item page's cover, from the larger image when the source has one. */
  large?: boolean;
  className?: string;
}) {
  const url = (large ? item.images?.coverLarge : null) ?? item.images?.cover ?? null;
  const [failed, setFailed] = useState<string | null>(null);
  const Icon = MEDIA_TYPE_ICON[item.type];

  return (
    <div className={cn('w-full min-w-0 shrink-0 overflow-hidden rounded-md', className)}>
      <AspectRatio ratio={2 / 3}>
        {url && failed !== url ? (
          <img src={url} alt={`Capa de ${item.title}`} loading={large ? 'eager' : 'lazy'} decoding="async" onError={() => setFailed(url)}
            className="size-full bg-muted object-cover" />
        ) : (
          <div role="img" aria-label={`${item.title}, sem capa`}
            className="flex size-full flex-col items-center justify-center gap-2 rounded-[inherit] border bg-muted text-center text-muted-foreground [container-type:inline-size]">
            <Icon aria-hidden className="aspect-square h-auto w-[28%]" />
            {!thumbnail && (
              <span aria-hidden className="mx-[8cqi] line-clamp-4 text-[clamp(0.55rem,9cqi,0.8125rem)] font-medium leading-tight [overflow-wrap:anywhere]">
                {item.title}
              </span>
            )}
          </div>
        )}
      </AspectRatio>
    </div>
  );
}
