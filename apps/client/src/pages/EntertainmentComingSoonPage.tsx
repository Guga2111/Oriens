import { Link } from 'react-router';
import { Library } from 'lucide-react';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import type { LucideIcon } from 'lucide-react';

/** A Lazer page still being built (Resumo and Lançamentos); Minha lista, Buscar and the item page already work. */
export default function EntertainmentComingSoonPage({ title, icon: Icon }: { title: string; icon: LucideIcon }) {
  return (
    <EntertainmentPage title={title}>
      <Empty className="border border-dashed">
        <EmptyHeader>
          <EmptyMedia variant="icon"><Icon aria-hidden /></EmptyMedia>
          <EmptyTitle>{title} em breve</EmptyTitle>
          <EmptyDescription>Esta parte do Lazer ainda está sendo construída. Enquanto isso, acompanhe tudo pela sua lista.</EmptyDescription>
        </EmptyHeader>
        <EmptyContent>
          <Button asChild variant="outline"><Link to="/entertainment/library"><Library aria-hidden />Abrir Minha lista</Link></Button>
        </EmptyContent>
      </Empty>
    </EntertainmentPage>
  );
}
