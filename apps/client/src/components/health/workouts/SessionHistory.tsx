import { Link } from 'react-router';
import { Trophy } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EmptyResult } from '@/components/health/EmptyResult';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSessionHistory } from '@/hooks/useWorkoutSession';
import { LIVE_PATH, historyLine, recordLine, trainedAt } from '@/lib/workout';

const RETRY = { message: 'Não foi possível carregar o histórico.', retryLabel: 'Tentar de novo' };

/** The finished workouts, the newest first; each opens its result. */
export function SessionHistory() {
  const history = useSessionHistory();
  const sessions = history.data?.pages.flatMap(page => page.content) ?? [];
  return (
    <section aria-label="Histórico recente" className="flex flex-col gap-1">
      <h2 className="text-sm font-semibold text-foreground">Histórico recente</h2>
      {history.isPending && <div role="status" aria-label="Carregando histórico" className="flex flex-col gap-3 py-3"><Skeleton className="h-10 w-full" /><Skeleton className="h-10 w-full" /></div>}
      {history.isError && <div className="py-2"><WorkFeedback error {...RETRY} retry={() => void (history.isFetchNextPageError ? history.fetchNextPage() : history.refetch())} /></div>}
      {history.data && sessions.length === 0 && <EmptyResult title="Nenhum treino feito ainda" description="Cada treino finalizado aparece aqui, com volume e recordes." />}
      {sessions.length > 0 && (
        <ul className="divide-y divide-border/60">
          {sessions.map(session => {
            const record = recordLine(session);
            return (
              <li key={session.id}>
                <Link to={`${LIVE_PATH}/${session.id}`}
                  className="group flex flex-col gap-1 rounded-md py-3 outline-none focus-visible:ring-2 focus-visible:ring-ring">
                  <span className="flex items-baseline justify-between gap-2">
                    <strong className="min-w-0 break-words text-sm font-medium text-foreground group-hover:underline group-hover:underline-offset-4">{session.name}</strong>
                    <span className="shrink-0 text-xs tabular-nums text-muted-foreground">{trainedAt(session.startedAt)}</span>
                  </span>
                  <span className="text-xs tabular-nums text-muted-foreground">{historyLine(session)}</span>
                  {record && (
                    <span className="flex items-start gap-1.5 text-xs font-medium text-primary">
                      <Trophy className="mt-0.5 size-3.5 shrink-0" aria-hidden /><span>PR · {record}</span>
                    </span>
                  )}
                </Link>
              </li>
            );
          })}
        </ul>
      )}
      {history.hasNextPage && (
        <Button type="button" size="sm" variant="ghost" className="self-start px-0" disabled={history.isFetchingNextPage} onClick={() => void history.fetchNextPage()}>
          {history.isFetchingNextPage ? 'Carregando…' : 'Ver mais'}
        </Button>
      )}
    </section>
  );
}
