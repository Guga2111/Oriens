import { useState } from 'react';
import { useNavigate } from 'react-router';
import { Minus, Plus } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { Tooltip, TooltipContent, TooltipTrigger } from '@/components/ui/tooltip';
import { useCreationAttempt } from '@/hooks/useCreationAttempt';
import { useAddFromCatalog, useLibraryActions } from '@/hooks/useEntertainment';
import { workError } from '@/lib/work-form';
import type { ReleaseEvent } from '@/types/entertainment';
import { EntryStatus } from '../EntryStatus';

export function ReleaseActions({ event }: { event: ReleaseEvent }) {
  const { entry, release } = event;
  const navigate = useNavigate();
  const add = useAddFromCatalog(path => void navigate(path));
  const actions = useLibraryActions();
  const attempt = useCreationAttempt();
  const [adding, setAdding] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [failure, setFailure] = useState<unknown>(null);

  async function onAdd() {
    if (!release.ref) return;
    setAdding(true);
    try {
      const { key } = attempt.prepare(release.ref);
      const result = await add({ ref: release.ref, type: release.type, title: release.title }, key);
      if (result.ok) attempt.reset();
      else attempt.failed(result.error);
    } catch (error) {
      toast.error(workError(error));
    } finally {
      setAdding(false);
    }
  }

  if (!entry) return release.ref && (
    <Button type="button" variant="outline" size="sm" disabled={adding} className="max-md:px-2"
      aria-label={`Adicionar ${release.title} à lista`} onClick={() => void onAdd()}>
      <Plus aria-hidden />Adicionar
    </Button>
  );

  return (
    <>
      <EntryStatus entry={entry} className="min-w-0" />
      <Tooltip>
        <TooltipTrigger asChild>
          <Button type="button" variant="ghost" size="icon" className="size-7 shrink-0"
            aria-label={`Remover ${release.title} da lista`} onClick={() => { setFailure(null); setConfirm(true); }}>
            <Minus aria-hidden />
          </Button>
        </TooltipTrigger>
        <TooltipContent>Remover da lista</TooltipContent>
      </Tooltip>
      <ConfirmDialog open={confirm} onOpenChange={setConfirm} title="Remover da lista?" objectName={release.title}
        confirmLabel="Remover da lista" error={failure}
        description={<>Remover <strong>{release.title}</strong>{entry.item.type === 'BOOK' ? ', seus registros de consumo e suas citações' : ' e seus registros de consumo'} da sua lista?</>}
        onConfirm={async () => {
          const result = await actions.remove(entry);
          if (!result.ok) setFailure(result.error);
          return result.ok;
        }} />
    </>
  );
}
