import { Button } from '@/components/ui/button';
import { useWatchProviders } from '@/hooks/useEntertainment';
import { isEpisodic } from '@/lib/entertainment';
import type { LibraryEntry, WatchOffer } from '@/types/entertainment';
import { ServiceChip } from '../ServiceChip';
import { streamingService } from '../streamingServices';
import { ItemSection } from './ItemSection';
import { ChipRow } from './LabeledRow';

const KIND_LABEL: Record<WatchOffer['kind'], string> = {
  SUBSCRIPTION: 'Assinatura', FREE: 'Grátis', ADS: 'Com anúncios', RENT: 'Aluguel', BUY: 'Compra',
};
const LINK = 'h-auto p-0 text-xs max-md:min-h-0 max-md:min-w-0';

/**
 * Onde assistir: the offers in Brazil by kind, credited to JustWatch. TMDB gives one page per title and no link per
 * service, so every chip opens that page. Nothing shows while loading or when the title is not offered in Brazil: the
 * block, title included, only appears with something to say. A source failure stays inside the block. Games and books
 * have no such block.
 */
export function WhereToWatch({ entry }: { entry: LibraryEntry }) {
  const query = useWatchProviders(entry.id, entry.item.type === 'MOVIE' || isEpisodic(entry.item.type));
  if (query.data) {
    const { url, offers } = query.data;
    if (offers.length === 0) return null;
    return (
      <ItemSection title="Onde assistir">
        <div className="flex flex-col gap-3">
          {offers.map(({ kind, providers }) => (
            <ChipRow key={kind} label={KIND_LABEL[kind]}>
              {providers.map(name => (
                <ServiceChip key={name} name={name} service={streamingService(name)} href={url} hint=": ver no TMDB (abre em nova aba)" />
              ))}
            </ChipRow>
          ))}
        </div>
        <p className="mt-3 text-xs leading-5 text-muted-foreground">
          Disponibilidade no Brasil pela JustWatch.
          {url && (
            <>
              {' '}
              <Button asChild variant="link" className={LINK}>
                <a href={url} target="_blank" rel="noopener noreferrer">Ver no TMDB<span className="sr-only"> (abre em nova aba)</span></a>
              </Button>
            </>
          )}
        </p>
      </ItemSection>
    );
  }
  if (!query.isError) return null;
  return (
    <ItemSection title="Onde assistir">
      <p role="alert" className="text-xs leading-5 text-muted-foreground">
        Não foi possível consultar a disponibilidade no Brasil pela JustWatch.{' '}
        <Button type="button" variant="link" className={LINK} disabled={query.isFetching} onClick={() => void query.refetch()}>Tentar de novo</Button>
      </p>
    </ItemSection>
  );
}
