import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import { Ellipsis, Layers2, Library, Pencil, Trash2 } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { CollectionFormDialog, RemoveCollectionDialog } from '@/components/entertainment/collections/CollectionDialogs';
import { CollectionOrderList } from '@/components/entertainment/collections/CollectionOrderList';
import { EntertainmentPage } from '@/components/entertainment/EntertainmentPage';
import { ListLoading } from '@/components/entertainment/ListLoading';
import { LoadError } from '@/components/entertainment/LoadError';
import { Button } from '@/components/ui/button';
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuSeparator, DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { isNotFound } from '@/hooks/useEntertainment';
import { useCollection, useCollectionActions } from '@/hooks/useEntertainmentCollections';
import { itemCount } from '@/lib/entertainment-collections';
import type { LibraryEntry, MediaCollection, MediaCollectionDetail } from '@/types/entertainment';

type Dialog = 'edit' | 'remove' | null;

function CollectionMenu({ collection, onOpen }: { collection: MediaCollection; onOpen: (dialog: Dialog) => void }) {
  return (
    <DropdownMenu>
      <Tooltip>
        <TooltipTrigger asChild>
          <DropdownMenuTrigger asChild>
            <Button type="button" variant="ghost" size="icon" className="size-7" aria-label={`Mais ações da coleção ${collection.name}`}>
              <Ellipsis aria-hidden />
            </Button>
          </DropdownMenuTrigger>
        </TooltipTrigger>
        <TooltipContent>Mais ações</TooltipContent>
      </Tooltip>
      <DropdownMenuContent align="end">
        <DropdownMenuItem className="gap-2" onSelect={() => onOpen('edit')}><Pencil aria-hidden className="size-4" />Editar coleção</DropdownMenuItem>
        <DropdownMenuSeparator />
        <DropdownMenuItem className="gap-2 text-destructive focus:text-destructive" onSelect={() => onOpen('remove')}>
          <Trash2 aria-hidden className="size-4" />Excluir coleção
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function CollectionItems({ detail }: { detail: MediaCollectionDetail }) {
  const actions = useCollectionActions();
  const [busy, setBusy] = useState(false);
  const { collection, items } = detail;

  async function act(perform: () => Promise<unknown>) {
    setBusy(true);
    await perform();
    setBusy(false);
  }

  if (items.length === 0) return (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Layers2 aria-hidden /></EmptyMedia>
        <EmptyTitle>Nenhum item nesta coleção</EmptyTitle>
        <EmptyDescription>Abra um item da sua lista e escolha Adicionar à coleção em Mais ações.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button asChild><Link to="/entertainment/library"><Library aria-hidden />Ir para Minha lista</Link></Button></EmptyContent>
    </Empty>
  );
  return (
    <>
      <p className="mb-3 text-xs text-muted-foreground">Arraste ou use as setas para mudar a ordem. Tipos diferentes convivem na mesma coleção.</p>
      <CollectionOrderList items={items} busy={busy}
        onReorder={entryIds => void act(() => actions.reorder(detail, entryIds))}
        onRemove={(entry: LibraryEntry) => void act(() => actions.removeItem(collection, entry.id, entry.item.title))} />
    </>
  );
}

/** One collection: its name and description, then its items in the manual order, to reorder or take out. */
export default function EntertainmentCollectionPage() {
  const id = Number(useParams().collectionId);
  const query = useCollection(id);
  const navigate = useNavigate();
  const [dialog, setDialog] = useState<Dialog>(null);
  const collection = query.data?.collection;

  let body;
  if (query.isPending) body = <ListLoading label="Carregando a coleção…" rows={5} />;
  else if (query.isError && isNotFound(query.error)) body = (
    <Empty className="border border-dashed">
      <EmptyHeader>
        <EmptyMedia variant="icon"><Layers2 aria-hidden /></EmptyMedia>
        <EmptyTitle>Coleção não encontrada</EmptyTitle>
        <EmptyDescription>Ela pode ter sido excluída em outra sessão.</EmptyDescription>
      </EmptyHeader>
      <EmptyContent><Button asChild><Link to="/entertainment/collections"><Layers2 aria-hidden />Ver coleções</Link></Button></EmptyContent>
    </Empty>
  );
  else if (query.isError) body = <LoadError what="a coleção" onRetry={() => void query.refetch()} />;
  else body = (
    <>
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="text-base font-semibold leading-6 tracking-[-0.01em] [overflow-wrap:anywhere]">{query.data.collection.name}</h2>
          {query.data.collection.description && (
            <p className="mt-1 text-muted-foreground [overflow-wrap:anywhere]">{query.data.collection.description}</p>
          )}
        </div>
        <span className="text-xs tabular-nums text-muted-foreground">{itemCount(query.data.items.length)}</span>
      </div>
      <CollectionItems detail={query.data} />
    </>
  );

  return (
    <EntertainmentPage title={collection?.name ?? 'Coleção'}>
      {collection && <HeaderActions><CollectionMenu collection={collection} onOpen={setDialog} /></HeaderActions>}
      {body}
      {collection && dialog === 'edit' && <CollectionFormDialog collection={collection} onClose={() => setDialog(null)} />}
      {collection && dialog === 'remove' && (
        <RemoveCollectionDialog collection={collection} onClose={() => setDialog(null)}
          onRemoved={() => void navigate('/entertainment/collections')} />
      )}
    </EntertainmentPage>
  );
}
