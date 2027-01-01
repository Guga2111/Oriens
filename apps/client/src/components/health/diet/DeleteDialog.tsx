import { useState, type ReactNode } from 'react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { toast } from '@/components/ui/sonner';
import { writeError } from '@/hooks/useHealth';
import { isConflict, isNotFound } from '@/hooks/useWorkoutSession';

/** Confirms that something of the person leaves, and says why when it cannot. What was already deleted counts as done. */
export function DeleteDialog({ open, onOpenChange, title, name, description, done, onDelete, onReread, onDeleted }: {
  open: boolean; onOpenChange: (open: boolean) => void; title: string; name: string; description: ReactNode; done: string;
  onDelete: () => Promise<unknown>;
  /** Takes the version that is there now, so that confirming again goes over it. */
  onReread: () => Promise<unknown>;
  onDeleted: () => void;
}) {
  const [refusal, setRefusal] = useState<string | null>(null);
  const confirm = async () => {
    setRefusal(null);
    try {
      await onDelete();
    } catch (error) {
      if (isConflict(error)) {
        await onReread();
        setRefusal('Isto mudou em outro lugar. Confirme de novo para excluir mesmo assim.');
        return false;
      }
      if (!isNotFound(error)) {
        setRefusal(writeError(error, 'Não foi possível excluir. Tente de novo em instantes.'));
        return false;
      }
    }
    toast.success(done);
    onDeleted();
    return true;
  };
  return (
    <ConfirmDialog open={open} onOpenChange={next => { setRefusal(null); onOpenChange(next); }} title={title} objectName={name} confirmLabel="Excluir" onConfirm={confirm}
      description={<>{description}{refusal && <span role="alert" className="mt-2 block text-now">{refusal}</span>}</>} />
  );
}
