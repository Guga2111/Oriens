import { cn } from '@/lib/utils';
import type { FoodCredit } from '@/types/health';

const LINK = 'underline decoration-1 underline-offset-2 hover:text-foreground';

/** The credit of every source on screen, each once, which their licences demand wherever their data shows. */
export function FoodCredits({ credits, className }: { credits: readonly FoodCredit[] | undefined; className?: string }) {
  if (!credits?.length) return null;
  return (
    <section aria-label="Fontes dos alimentos" className={cn('flex flex-col gap-1 text-2xs leading-relaxed text-muted-foreground', className)}>
      {[...new Map(credits.map(credit => [credit.source, credit])).values()].map(({ source, title, author, url, license, licenseUrl, changes }) => (
        <p key={source}>
          Fonte: <a href={url} target="_blank" rel="noreferrer" className={LINK}>{title}</a>, de {author}.{' '}
          <a href={licenseUrl} target="_blank" rel="noreferrer" className={LINK}>{license}</a>. {changes}
        </p>
      ))}
    </section>
  );
}
