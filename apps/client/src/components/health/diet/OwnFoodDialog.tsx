import { useId, useState } from 'react';
import { Trash2 } from 'lucide-react';
import { DraftDialog } from '@/components/common/DraftDialog';
import { DeleteDialog } from '@/components/health/diet/DeleteDialog';
import { FoodForm, type FoodDraft } from '@/components/health/diet/FoodForms';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { useDeleteFood, useReread, useSaveFood } from '@/hooks/useFoods';
import { writeError } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { isConflict, isNotFound } from '@/hooks/useWorkoutSession';
import { nutritionInput, nutritionText, readNutrition } from '@/lib/diet';
import type { CustomFood } from '@/types/health';

const draftOf = ({ name, portion, nutrition }: CustomFood): FoodDraft => ({ name, portion, values: nutritionText(nutrition) });
const contentOf = (draft: FoodDraft) => JSON.stringify({ name: draft.name.trim(), portion: draft.portion.trim(), values: readNutrition(draft.values) ?? draft.values });
/** What the person did not touch since `from` follows `latest`. */
const rebase = (draft: FoodDraft, from: FoodDraft, latest: FoodDraft): FoodDraft => {
  const pick = <T,>(mine: T, before: T, now: T) => (mine === before ? now : mine);
  const values = { ...draft.values };
  for (const key of ['kcal', 'proteinG', 'carbsG', 'fatG'] as const) values[key] = pick(draft.values[key], from.values[key], latest.values[key]);
  return { name: pick(draft.name, from.name, latest.name), portion: pick(draft.portion, from.portion, latest.portion), values };
};

/** Edits a food of the person. What was already recorded in a day does not change. */
export function OwnFoodDialog({ open, food, onOpenChange }: { open: boolean; food: CustomFood; onOpenChange: (open: boolean) => void }) {
  const id = useId();
  const [known, setKnown] = useState(food);
  const [draft, setDraft] = useState(() => draftOf(food));
  const [refused, setRefused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const save = useSaveFood();
  const remove = useDeleteFood();
  const reread = useReread();
  const returnFocus = useReturnFocus(open);

  const gone = () => setNotice('Este alimento foi excluído em outro lugar. Feche para voltar à busca.');
  const recover = async (error: unknown) => {
    if (isNotFound(error)) { gone(); return; }
    if (!isConflict(error)) { setNotice(writeError(error, 'Não foi possível salvar o alimento. O que você digitou continua aqui.')); return; }
    const latest = await reread.food(known.id).catch(() => undefined);
    if (latest === null) { gone(); return; }
    if (!latest) { setNotice('Este alimento mudou em outro lugar, e não foi possível ler como ele está. O que você digitou continua aqui: tente de novo.'); return; }
    setDraft(now => rebase(now, draftOf(known), draftOf(latest)));
    setKnown(latest);
    setNotice('Este alimento mudou em outro lugar. O que você digitou continua aqui, e o resto veio de lá: confira e salve de novo.');
  };
  const submit = async () => {
    const values = readNutrition(draft.values);
    if (!values || !draft.name.trim() || !draft.portion.trim()) { setRefused(true); return; }
    setNotice(null);
    // The form does not show the fiber, which stays as it is.
    const { fiberG } = nutritionInput(known.nutrition);
    try {
      await save.mutateAsync({ known, input: { name: draft.name.trim(), portion: draft.portion.trim(), nutrition: { ...values, ...(fiberG !== undefined && { fiberG }) } } });
      toast.success('Alimento salvo');
      onOpenChange(false);
    } catch (error) {
      await recover(error);
    }
  };
  return (
    <>
      <DraftDialog open={open} onOpenChange={onOpenChange} dirty={contentOf(draft) !== contentOf(draftOf(known))} busy={save.isPending} className="sm:max-w-md"
        title="Editar alimento" description="Vale para as próximas vezes e para as suas refeições salvas. Os dias já registrados não mudam." contentProps={{ onCloseAutoFocus: returnFocus }}
        footer={(
          <>
            <Button type="button" variant="ghost" disabled={save.isPending} onClick={() => setDeleting(true)} className="sm:order-first sm:mr-auto"><Trash2 aria-hidden />Excluir</Button>
            <Button type="submit" form={id} disabled={save.isPending}>{save.isPending ? 'Salvando…' : 'Salvar alimento'}</Button>
          </>
        )}>
        <FoodForm id={id} draft={draft} refused={refused} locked={save.isPending} error={notice} onSubmit={() => void submit()} onDraft={next => { setNotice(null); setDraft(next); }} />
      </DraftDialog>
      <DeleteDialog open={deleting} onOpenChange={setDeleting} title="Excluir alimento?" name={known.name} done="Alimento excluído"
        description={<>“{known.name}” sai da busca. Os dias em que você já comeu continuam como estão.</>}
        onDelete={() => remove.mutateAsync(known)} onReread={async () => { const latest = await reread.food(known.id).catch(() => null); if (latest) setKnown(latest); }}
        onDeleted={() => onOpenChange(false)} />
    </>
  );
}
