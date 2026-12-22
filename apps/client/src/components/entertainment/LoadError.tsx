import { RefreshCw, TriangleAlert } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';

/** A Lazer screen that failed to load, with Tentar de novo; `what` completes “Não foi possível carregar…”. */
export function LoadError({ what, onRetry }: { what: string; onRetry: () => void }) {
  return (
    <Empty role="alert" className="border border-solid">
      <EmptyHeader>
        <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
        <EmptyTitle>Não foi possível carregar {what}</EmptyTitle>
        <EmptyDescription>As fontes externas não responderam. Seus registros estão salvos e voltam assim que a conexão for restabelecida.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={onRetry}><RefreshCw aria-hidden />Tentar de novo</Button></EmptyContent>
    </Empty>
  );
}
