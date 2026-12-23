import { ServiceLogo, type StreamingService } from '@/components/icons/ServiceLogo';
import { badgeVariants } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

/**
 * A service as a chip of a list: its mark, or the neutral marker when there is none, and its name. With `href` the
 * whole chip links there; `hint` completes the link's name for screen readers.
 */
export function ServiceChip({ name, service, href, hint }: { name: string; service?: StreamingService; href?: string | null; hint?: string }) {
  const content = (
    <>
      {service ? <ServiceLogo service={service} /> : <span aria-hidden className="size-2.5 shrink-0 rounded-[2px] bg-muted-foreground/40" />}
      <span className="truncate">{name}</span>
    </>
  );
  return (
    <li className="flex max-w-full">
      {href
        ? (
          <a href={href} target="_blank" rel="noopener noreferrer" className={cn(badgeVariants({ variant: 'service' }), 'ring-offset-background hover:bg-accent')}>
            {content}{hint && <span className="sr-only">{hint}</span>}
          </a>
        )
        : <span className={cn(badgeVariants({ variant: 'service' }))}>{content}</span>}
    </li>
  );
}
