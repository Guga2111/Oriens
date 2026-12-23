import type { ReactNode } from 'react';
import { ExternalLink, FileText } from 'lucide-react';
import { ServiceLogo } from '@/components/icons/ServiceLogo';
import { Button } from '@/components/ui/button';
import type { BookOffer, MediaDetail } from '@/types/entertainment';
import { PropertyChip } from '../PropertyChip';
import { ItemSection } from './ItemSection';
import { ChipRow, LinkRow } from './LabeledRow';

const OFFER_LABEL: Partial<Record<NonNullable<BookOffer['saleability']>, string>> = { FREE: 'Grátis', FOR_PREORDER: 'Pré-venda' };

function PageLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Button asChild variant="outline" size="sm">
      <a href={href} target="_blank" rel="noopener noreferrer">
        {children}<ExternalLink aria-hidden /><span className="sr-only">, abre em nova aba</span>
      </a>
    </Button>
  );
}

/**
 * Onde comprar of a book, from the snapshot: the Google Play page only while Google offers the edition, what can be
 * read online, the digital formats and always the Google Books page with “powered by Google”, as its terms require. A
 * row without data is left out; without an offer the section does not call itself a place to buy.
 */
export function WhereToBuy({ media }: { media: MediaDetail }) {
  if (media.type !== 'BOOK' || !media.bookOffer) return null;
  const { saleability, buyUrl, viewability, readerUrl, formats } = media.bookOffer;
  if (!buyUrl && !readerUrl && !formats.length && !media.sourceUrl) return null;
  return (
    <ItemSection title={buyUrl ? 'Onde comprar' : 'No Google Books'}>
      <div className="flex flex-col gap-3">
        {(buyUrl || media.sourceUrl) && (
          <LinkRow label={buyUrl ? (saleability && OFFER_LABEL[saleability]) ?? 'Comprar' : 'Consultar'}>
            {buyUrl && <PageLink href={buyUrl}><ServiceLogo service="Google Play" className="!size-3.5" />Google Play Livros</PageLink>}
            {media.sourceUrl && <PageLink href={media.sourceUrl}>Ver no Google Books</PageLink>}
          </LinkRow>
        )}
        {readerUrl && (
          <LinkRow label="Ler">
            <PageLink href={readerUrl}>{viewability === 'ALL_PAGES' ? 'Ler o livro completo' : 'Ler uma amostra'}</PageLink>
          </LinkRow>
        )}
        {formats.length > 0 && (
          <ChipRow label="Formatos">
            {formats.map(format => <PropertyChip key={format} icon={FileText}>{format}</PropertyChip>)}
          </ChipRow>
        )}
      </div>
      <p className="mt-3 text-xs leading-5 text-muted-foreground">powered by Google</p>
    </ItemSection>
  );
}
