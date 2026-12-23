import { useState } from 'react';
import { Ellipsis, Pencil, Plus, Trash2 } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';
import { Skeleton } from '@/components/ui/skeleton';
import { useBookQuotes } from '@/hooks/useEntertainmentQuotes';
import { quoteDetails } from '@/lib/entertainment-quotes';
import type { BookQuote, LibraryCycle, LibraryEntry } from '@/types/entertainment';
import { ItemSection } from './ItemSection';
import { QuoteFormDialog, RemoveQuoteDialog } from './QuoteDialogs';

type Open = { kind: 'new'; cycle: LibraryCycle } | { kind: 'edit' | 'remove'; cycle: LibraryCycle; quote: BookQuote } | null;

/** Citações e trechos of a book's reading cycles; other types have no such section. */
export function BookQuotes({ entry, cycles }: { entry: LibraryEntry; cycles: number }) {
  if (entry.item.type !== 'BOOK') return null;
  return <ItemSection title="Citações e trechos"><QuoteList entry={entry} cycles={cycles} /></ItemSection>;
}

/** The quotes of every cycle, always as plain text; a new one goes to the current cycle. */
function QuoteList({ entry, cycles }: { entry: LibraryEntry; cycles: number }) {
  const query = useBookQuotes(entry.id);
  const [open, setOpen] = useState<Open>(null);
  const { cycle } = entry;
  if (!cycle) return <p className="text-sm text-muted-foreground">Registre a leitura para começar a guardar citações.</p>;

  const quotes = query.data?.pages.flatMap(page => page.content) ?? [];
  // A dialog left open follows the quote to its current version, so saving again after a conflict replaces it.
  const current = (quote: BookQuote) => quotes.find(({ id }) => id === quote.id) ?? quote;

  let list;
  if (query.isPending) list = (
    <div role="status">
      <span className="sr-only">Carregando as citações…</span>
      <Skeleton aria-hidden className="h-10 w-4/5 motion-reduce:animate-none" />
    </div>
  );
  else if (!query.data) list = (
    <p role="alert" className="text-sm text-muted-foreground">
      Não foi possível carregar as citações.{' '}
      <Button type="button" variant="link" className="h-auto p-0 max-md:min-h-0 max-md:min-w-0" disabled={query.isFetching}
        onClick={() => void query.refetch()}>Tentar de novo</Button>
    </p>
  );
  else if (quotes.length === 0) list = <p className="text-sm text-muted-foreground">Nenhuma citação guardada.</p>;
  else list = (
    <ul aria-label="Citações e trechos" className="flex flex-col gap-3">
      {quotes.map(quote => {
        const details = quoteDetails(quote, cycles);
        return (
          <li key={quote.id} className="flex items-start gap-2">
            <figure className="min-w-0 flex-1 border-l-2 pl-4">
              <blockquote className="whitespace-pre-line text-sm italic [overflow-wrap:anywhere]">{quote.text}</blockquote>
              <figcaption className="mt-1 text-xs text-muted-foreground">{details}</figcaption>
            </figure>
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0" aria-label={`Ações da citação: ${details}`}>
                  <Ellipsis aria-hidden />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem className="gap-2" onSelect={() => setOpen({ kind: 'edit', cycle, quote })}>
                  <Pencil aria-hidden className="size-4" />Editar
                </DropdownMenuItem>
                <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onSelect={() => setOpen({ kind: 'remove', cycle, quote })}>
                  <Trash2 aria-hidden className="size-4" />Excluir
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          </li>
        );
      })}
    </ul>
  );

  return (
    <>
      {list}
      <div className="mt-3 flex flex-wrap gap-1.5">
        <Button type="button" variant="outline" size="sm" onClick={() => setOpen({ kind: 'new', cycle })}><Plus aria-hidden />Adicionar citação</Button>
        {query.hasNextPage && (
          <Button type="button" variant="outline" size="sm" disabled={query.isFetchingNextPage} onClick={() => void query.fetchNextPage()}>
            {query.isFetchingNextPage ? 'Carregando…' : 'Carregar mais'}
          </Button>
        )}
      </div>
      {open && open.kind !== 'remove' && (
        <QuoteFormDialog entryId={entry.id} cycle={open.cycle} quote={open.kind === 'edit' ? current(open.quote) : undefined} onClose={() => setOpen(null)} />
      )}
      {open?.kind === 'remove' && <RemoveQuoteDialog entryId={entry.id} quote={current(open.quote)} onClose={() => setOpen(null)} />}
    </>
  );
}
