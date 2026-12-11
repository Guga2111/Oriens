import { useId, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { ExternalLink, Plus, RefreshCw, TriangleAlert } from 'lucide-react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { useAddFromCatalog } from '@/hooks/useEntertainment';
import { MEDIA_TYPE_LABEL, entryPath } from '@/lib/entertainment';
import { decimal, ratingSource } from '@/lib/entertainment-item';
import type { SearchGroup, SearchItem } from '@/types/entertainment';
import { EntryStatus } from './EntryStatus';
import { MediaCover } from './MediaCover';
import { MEDIA_TYPE_ICON } from './mediaTypeIcons';

/** Year, authors and the source's score, as one muted line. */
function details(item: SearchItem) {
  const parts: string[] = [];
  if (item.releaseYear) parts.push(String(item.releaseYear));
  if (item.authors.length) parts.push(item.authors.join(', '));
  if (item.externalRating != null) parts.push(`nota ${decimal(item.externalRating)}`);
  return parts.join(', ');
}

/** A tracked item shows its state and opens its page; any other offers Adicionar, which starts it as PLANNED. */
function ResultRow({ item }: { item: SearchItem }) {
  const navigate = useNavigate();
  const add = useAddFromCatalog(path => void navigate(path));
  const attempt = useCreationAttempt();
  const [pending, setPending] = useState(false);
  const { entry } = item;
  const line = details(item);

  async function onAdd() {
    const { key } = attempt.prepare(item.ref);
    setPending(true);
    const result = await add(item, key);
    setPending(false);
    if (result.ok) attempt.reset(); else attempt.failed(result.error);
  }

  return (
    <li className={`relative flex min-w-0 items-center gap-3 border-b p-3 transition-colors duration-[120ms] first:rounded-t-lg last:rounded-b-lg last:border-b-0 ${entry ? 'hover:bg-muted/50' : ''}`}>
      <MediaCover item={item} thumbnail className="w-9" />
      <div className="min-w-0 flex-1 text-sm">
        {entry ? (
          <Link to={entryPath(entry)}
            className="block font-medium [overflow-wrap:anywhere] after:absolute after:inset-0 after:z-[1] after:rounded-[inherit] focus-visible:outline-none focus-visible:after:ring-2 focus-visible:after:ring-ring">
            {item.title}
          </Link>
        ) : (
          <p className="font-medium [overflow-wrap:anywhere]">{item.title}</p>
        )}
        {line && <p className="text-xs text-muted-foreground">{line}</p>}
        {item.type === 'BOOK' && item.sourceUrl && (
          <Button asChild variant="link" className="relative z-10 h-auto p-0 text-xs max-md:min-h-0 max-md:min-w-0">
            <a href={item.sourceUrl} target="_blank" rel="noopener noreferrer">
              Ver no Google Books<ExternalLink aria-hidden /><span className="sr-only">: {item.title} (abre em nova aba)</span>
            </a>
          </Button>
        )}
      </div>
      {entry ? (
        <span className="shrink-0"><span className="sr-only">Na biblioteca: </span><EntryStatus entry={entry} /></span>
      ) : (
        <Button type="button" variant="outline" size="sm" className="relative z-10 shrink-0" disabled={pending}
          aria-label={`Adicionar ${item.title} à lista`} onClick={() => void onAdd()}>
          <Plus aria-hidden />Adicionar
        </Button>
      )}
    </li>
  );
}

/**
 * One type's results in the source's order. A source that failed or has no key shows a notice with Tentar de novo
 * instead; books carry “powered by Google” and a link to each book's page, as the Google Books terms require.
 */
export function SearchResultGroup({ group, retrying, onRetry }: { group: SearchGroup; retrying: boolean; onRetry: () => void }) {
  const headingId = useId();
  const Icon = MEDIA_TYPE_ICON[group.type];
  const { plural } = MEDIA_TYPE_LABEL[group.type];
  const failed = group.status !== 'OK';
  const count = group.items.length;

  return (
    <section aria-labelledby={headingId} className="mt-6">
      <div className="mb-2 flex items-center gap-2">
        <Icon aria-hidden className="size-4 text-muted-foreground" />
        <h2 id={headingId} className="text-base font-semibold leading-6 tracking-[-0.01em]">{plural}</h2>
        {group.type === 'BOOK' && <span className="text-xs text-muted-foreground">powered by Google</span>}
        {!failed && <span className="ml-auto text-xs tabular-nums text-muted-foreground">{count} {count === 1 ? 'resultado' : 'resultados'}</span>}
      </div>
      {failed ? (
        <Alert variant="destructive" className="bg-card text-sm dark:border-destructive/50">
          <TriangleAlert aria-hidden className="size-4" />
          <AlertTitle className="text-xs leading-none">{group.message ?? `${plural} indisponíveis no momento.`}</AlertTitle>
          <AlertDescription>
            <p className="text-muted-foreground">
              {group.status === 'FAILED'
                ? `O ${ratingSource(group.type)} não respondeu a tempo. Os outros grupos estão completos.`
                : `A conexão com o ${ratingSource(group.type)} não está configurada. Os outros grupos estão completos.`}
            </p>
            <Button type="button" variant="outline" size="sm" className="mt-3 text-foreground" disabled={retrying} onClick={onRetry}>
              <RefreshCw aria-hidden />Tentar de novo
            </Button>
          </AlertDescription>
        </Alert>
      ) : (
        <ul aria-labelledby={headingId} className="rounded-lg border bg-card">
          {group.items.map(item => <ResultRow key={`${item.ref.provider}:${item.ref.externalId}`} item={item} />)}
        </ul>
      )}
    </section>
  );
}
