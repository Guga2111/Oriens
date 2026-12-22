import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Layers2, Plus } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { CollectionGrid, CollectionGridLoading } from '@/components/entertainment/collections/CollectionGrid';
import { CollectionFormDialog } from '@/components/entertainment/collections/CollectionDialogs';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { LoadError } from '@/components/entertainment/LoadError';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { useCollections } from '@/hooks/useEntertainmentCollections';
import { collectionPath } from '@/lib/entertainment-collections';

/** Coleções: the account's groups of entries of any type, each with its cover mosaic, count and types. */
export default function EntertainmentCollectionsPage() {
  const collections = useCollections();
  const navigate = useNavigate();
  const [creating, setCreating] = useState(false);
  const create = () => setCreating(true);

  let body;
  if (collections.isPending) body = <CollectionGridLoading />;
  else if (collections.isError) body = <LoadError what="suas coleções" onRetry={() => void collections.refetch()} />;
  else if (collections.data.length === 0) body = (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Layers2 aria-hidden /></EmptyMedia>
        <EmptyTitle>Nenhuma coleção ainda</EmptyTitle>
        <EmptyDescription>Junte filmes, séries, animes, jogos e livros numa lista com a ordem que você quiser.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button type="button" onClick={create}><Plus aria-hidden />Nova coleção</Button></EmptyContent>
    </Empty>
  );
  else body = <CollectionGrid collections={collections.data} />;

  return (
    <EntertainmentPage title="Coleções">
      <HeaderActions>
        <Button type="button" size="sm" aria-label="Nova coleção" onClick={create}>
          <Plus aria-hidden /><span className="max-md:hidden">Nova coleção</span>
        </Button>
      </HeaderActions>
      {body}
      {creating && <CollectionFormDialog onClose={() => setCreating(false)} onCreated={created => void navigate(collectionPath(created))} />}
    </EntertainmentPage>
  );
}
