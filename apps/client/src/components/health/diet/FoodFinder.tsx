import { useState, type ReactNode } from 'react';
import { Search, X } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { FoodCredits } from '@/components/health/diet/FoodCredits';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { Spinner } from '@/components/ui/spinner';
import { useFoodSearch, useRecentFoods } from '@/hooks/useFoods';
import { foodChoice, mealChoice, type Choice } from '@/lib/diet';
import { cn } from '@/lib/utils';

const NOTE = 'py-2 text-xs text-muted-foreground';

function SearchField({ query, onQuery, onConfirm }: { query: string; onQuery: (query: string) => void; onConfirm: () => void }) {
  return (
    <div className="relative">
      <Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
      <Input type="search" enterKeyHint="search" autoComplete="off" maxLength={100} placeholder="Arroz, tapioca, whey…" aria-label="Buscar alimento" value={query}
        onChange={event => onQuery(event.target.value)}
        onKeyDown={event => { if (event.key === 'Enter') { event.preventDefault(); onConfirm(); } }}
        className="bg-card pl-9 pr-11 max-md:min-h-11 [&::-webkit-search-cancel-button]:hidden" />
      {query && <Button type="button" variant="ghost" size="icon" aria-label="Limpar busca" onClick={() => onQuery('')} className="absolute inset-y-0 right-0 h-full w-11"><X aria-hidden /></Button>}
    </div>
  );
}

function Status({ text, total, searching, looking, columns }: { text: string; total?: number; searching: boolean; looking: boolean; columns?: ReactNode }) {
  const label = searching ? (total === undefined ? 'Buscando…' : `Resultados (${total})`) : text ? 'Digite pelo menos 2 letras' : 'Recentes e mais usados';
  return (
    <div className="flex min-h-5 items-center gap-2 text-xs text-muted-foreground">
      <span role="status" className="flex min-w-0 flex-1 items-center gap-1.5">
        <span className="truncate">{label}</span>
        {looking && <><Spinner className="size-3 shrink-0" aria-hidden /><span className="sr-only">Buscando mais produtos…</span></>}
      </span>
      {Boolean(total) && columns}
    </div>
  );
}

function Results({ choices, failed, failure, done, nothing, onRetry, children }: {
  choices: Choice[] | undefined; failed: boolean; failure: string; done: boolean; nothing: ReactNode; onRetry: () => void; children: (choice: Choice) => ReactNode;
}) {
  if (failed) return <WorkFeedback error message={failure} retry={onRetry} retryLabel="Tentar de novo" />;
  if (!choices || (!choices.length && !done)) return <div role="status" aria-label="Carregando alimentos" className="flex flex-col gap-2">{[0, 1, 2, 3].map(row => <Skeleton key={row} className="h-12 w-full" />)}</div>;
  return choices.length ? <ul aria-label="Alimentos" className="divide-y divide-border/50">{choices.map(children)}</ul> : nothing;
}

/**
 * Searches foods and saved meals, and lists what the person uses most while nothing is typed. What was typed never goes
 * to the address of the page. `children` draws each choice, as an item of a list.
 */
export function FoodFinder({ query, onQuery, withMeals, columns, empty, children, className }: {
  query: string;
  onQuery: (query: string) => void;
  /** A saved meal is not made of other saved meals. */
  withMeals: boolean;
  /** What goes at the end of the heading of the list. */
  columns?: ReactNode;
  /** What to offer when a search finds nothing. */
  empty?: (text: string) => ReactNode;
  children: (choice: Choice) => ReactNode;
  className?: string;
}) {
  const [confirmed, setConfirmed] = useState<string | null>(null);
  const text = query.trim().replace(/\s+/g, ' ');
  const search = useFoodSearch(query, confirmed);
  const recent = useRecentFoods();
  const found = search.searching ? search.data : recent.data;
  const choices = found && [...(withMeals ? found.meals.map(mealChoice) : []), ...found.foods.map(food => foodChoice(food, found.attributions))];
  const failed = search.searching ? Boolean(search.error) : recent.isError && !recent.data;
  return (
    <div className={cn('flex min-w-0 flex-col gap-2', className)}>
      <SearchField query={query} onQuery={onQuery} onConfirm={() => setConfirmed(text)} />
      <Status text={text} total={choices?.length} searching={search.searching} looking={search.looking} columns={columns} />
      <Results choices={choices} failed={failed} done={!search.searching || (search.settled && !search.looking)}
        failure={search.searching ? 'Não foi possível buscar os alimentos.' : 'Não foi possível carregar os seus alimentos.'}
        onRetry={() => (search.searching ? search.retry() : void recent.refetch())}
        nothing={search.searching ? empty?.(text) ?? <p role="status" className={NOTE}>Nenhum alimento para “{text}”.</p>
          : <p role="status" className={NOTE}>O que você comer aparece aqui. Busque um alimento para começar.</p>}>
        {children}
      </Results>
      {search.searching && search.notice && <p role="status" className="text-xs text-muted-foreground">{search.notice}</p>}
      <FoodCredits credits={choices?.flatMap(({ credits }) => credits)} className="pt-1" />
    </div>
  );
}
