import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import { Camera, Trash2 } from 'lucide-react';
import { DraftDialog } from '@/components/common/DraftDialog';
import { DeleteDialog } from '@/components/health/diet/DeleteDialog';
import { FoodCredits } from '@/components/health/diet/FoodCredits';
import { ItemsEditor } from '@/components/health/diet/ItemsEditor';
import { NameField } from '@/components/health/diet/NameField';
import { Notices } from '@/components/health/diet/Notices';
import { MealImage } from '@/components/health/diet/MealImage';
import { MacroLine } from '@/components/health/diet/Nutrients';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { toast } from '@/components/ui/sonner';
import { useDeleteMeal, useMealPhoto, useReread, useSaveMeal } from '@/hooks/useFoods';
import { photoError, useRefreshHealth, writeError } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { isConflict, isNotFound } from '@/hooks/useWorkoutSession';
import { draftContent, draftCredits, draftIntake, draftOfSavedItem, isReady, parseQuantity, type DraftItem } from '@/lib/diet';
import { formatInt } from '@/lib/health';
import { shake } from '@/lib/motion';
import { PHOTO_ACCEPT, preparePhoto } from '@/lib/photo';
import type { SavedMeal, SavedMealInput } from '@/types/health';

const draftsOf = (meal: SavedMeal | null) => meal?.items.map(draftOfSavedItem) ?? [];
/** A new photo still to send, or the removal of the saved one that was on screen. */
type PhotoChange = { url: string; file: File } | { removed: string };
/** What tells one saved photo from another: the rest of its address changes at each reading. */
const photoId = (meal: SavedMeal | null) => meal?.photo?.url.split('?')[0];

function PhotoField({ meal, change, loading, onPick, onRemove }: { meal: SavedMeal | null; change: PhotoChange | null; loading: boolean; onPick: (file: File) => void; onRemove: () => void }) {
  const input = useRef<HTMLInputElement>(null);
  const fresh = change && 'file' in change ? change : null;
  const saved = change ? null : meal?.photo ?? null;
  return (
    <div className="flex items-center gap-4">
      {fresh ? <img src={fresh.url} alt="" className="size-24 shrink-0 rounded-lg object-cover" /> : <MealImage photo={saved} className="size-24" />}
      <div className="flex min-w-0 flex-col items-start gap-1">
        <Input ref={input} type="file" accept={PHOTO_ACCEPT} aria-label="Foto da refeição" tabIndex={-1} className="sr-only"
          onChange={event => { const file = event.target.files?.[0]; event.target.value = ''; if (file) onPick(file); }} />
        <Button type="button" variant="outline" size="sm" disabled={loading} onClick={() => input.current?.click()}><Camera aria-hidden />{fresh || saved ? 'Trocar foto' : 'Adicionar foto'}</Button>
        {(fresh || saved) && <Button type="button" variant="ghost" size="sm" disabled={loading} onClick={onRemove}>Remover foto</Button>}
      </div>
    </div>
  );
}

/** The sum of the foods whose portion is known. */
function Total({ items }: { items: DraftItem[] }) {
  const intake = draftIntake(items.filter(({ gone }) => !gone));
  if (!intake.nutrition) return null;
  return (
    <div className="mt-3 border-t border-border/60 pt-3">
      <strong className="text-sm font-semibold tabular-nums">{formatInt(intake.nutrition.kcal)} kcal</strong>
      <MacroLine intake={intake} />
    </div>
  );
}

/**
 * Creates or edits a meal to add with one touch. The meal is saved first and its photo after it: when the photo fails,
 * the meal stays, and sending again only sends the photo.
 */
export function SavedMealDialog({ open, meal, onOpenChange }: { open: boolean; meal: SavedMeal | null; onOpenChange: (open: boolean) => void }) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [known, setKnown] = useState(meal);
  const [name, setName] = useState(meal?.name ?? '');
  const [items, setItems] = useState<DraftItem[]>(() => draftsOf(meal));
  const [photo, setPhoto] = useState<PhotoChange | null>(null);
  const [refused, setRefused] = useState(false);
  const [loading, setLoading] = useState(false);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const save = useSaveMeal();
  const sendPhoto = useMealPhoto();
  const remove = useDeleteMeal();
  const reread = useReread();
  const refresh = useRefreshHealth();
  const returnFocus = useReturnFocus(open);
  const locked = sending || save.uncertain;

  // The browser keeps a photo in memory until its address is given back.
  const urls = useRef(new Set<string>());
  useEffect(() => { const made = urls.current; return () => made.forEach(url => URL.revokeObjectURL(url)); }, []);

  const change = () => { save.change(); setNotice(null); };
  const pick = async (file: File) => {
    setNotice(null);
    setLoading(true);
    try {
      const ready = await preparePhoto(file);
      const url = URL.createObjectURL(ready);
      urls.current.add(url);
      setPhoto({ url, file: ready });
    } catch {
      setNotice('Não foi possível abrir essa foto. Use JPG, PNG ou WebP. O resto do que você preencheu continua aqui.');
    } finally {
      setLoading(false);
    }
  };

  /** What the person did not touch follows the newer version. */
  const adopt = (from: SavedMeal, latest: SavedMeal) => {
    setName(now => (now === from.name ? latest.name : now));
    setItems(now => (draftContent(now) === draftContent(draftsOf(from)) ? draftsOf(latest) : now));
    setKnown(latest);
  };
  const isDue = (of: SavedMeal) => photo !== null && ('file' in photo || photo.removed === photoId(of));
  const putPhoto = async (of: SavedMeal): Promise<SavedMeal> => {
    const file = photo && 'file' in photo ? photo.file : null;
    try {
      return await sendPhoto.mutateAsync({ meal: of, photo: file });
    } catch (error) {
      if (!isConflict(error)) throw error;
      const latest = await reread.meal(of.id);
      if (!latest) throw error;
      // The photo that the person chose goes over what is there now.
      return isDue(latest) ? sendPhoto.mutateAsync({ meal: latest, photo: file }) : latest;
    }
  };
  const gone = () => { setNotice('Esta refeição foi excluída em outro lugar. O que você montou continua aqui: salve de novo para criar outra.'); setKnown(null); };
  const recover = async (error: unknown) => {
    if (known && isNotFound(error)) { gone(); return; }
    if (!known || !isConflict(error)) { setNotice(writeError(error, 'Não foi possível confirmar a refeição. Tente de novo: ela não é criada duas vezes.')); return; }
    const latest = await reread.meal(known.id).catch(() => undefined);
    if (latest === null) { gone(); return; }
    if (!latest) { setNotice('Esta refeição mudou em outro lugar, e não foi possível ler como ela está. O que você montou continua aqui: tente de novo.'); return; }
    adopt(known, latest);
    setNotice('Esta refeição mudou em outro lugar. O que você mexeu continua aqui, e o resto veio de lá: confira e salve de novo.');
  };

  const changed = name.trim() !== (known?.name ?? '') || draftContent(items) !== draftContent(draftsOf(known));
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim() || !items.length || !isReady(items)) {
      setRefused(true);
      if (!name.trim() && nameRef.current) { nameRef.current.focus(); shake(nameRef.current); }
      return;
    }
    setNotice(null);
    setSending(true);
    try {
      let current = known;
      if (!known || changed) {
        const input: SavedMealInput = {
          name: name.trim(),
          items: items.map(({ source, originId, quantity, measure }) => ({
            source: source as SavedMealInput['items'][number]['source'], foodId: originId!, quantity: parseQuantity(quantity)!, ...(measure.portion !== null && { portion: measure.portion }),
          })),
        };
        current = await save.mutateAsync({ known, input });
        setKnown(current);
      }
      if (current && isDue(current)) {
        try {
          adopt(current, await putPhoto(current));
          setPhoto(null);
        } catch (error) {
          setNotice(`A refeição está salva, mas a foto não foi enviada. ${photoError(error)} Tente de novo, ou feche e adicione depois.`);
          return;
        } finally {
          void refresh();
        }
      }
      toast.success(meal ? 'Refeição salva' : 'Refeição criada');
      onOpenChange(false);
    } catch (error) {
      await recover(error);
    } finally {
      setSending(false);
    }
  };

  return (
    <>
      <DraftDialog open={open} onOpenChange={onOpenChange} dirty={photo !== null || changed} busy={sending} uncertain={save.uncertain} title={meal ? 'Editar refeição' : 'Nova refeição'}
        description="Entra no dia e no cardápio como um item só. Os dias já registrados não mudam." contentProps={{ onCloseAutoFocus: returnFocus }}
        footer={(
          <>
            {known && <Button type="button" variant="ghost" disabled={locked} onClick={() => setDeleting(true)} className="sm:order-first sm:mr-auto"><Trash2 aria-hidden />Excluir</Button>}
            <Button type="submit" form={id} disabled={sending || loading}>{sending ? 'Salvando…' : save.uncertain ? 'Repetir tentativa' : 'Salvar refeição'}</Button>
          </>
        )}>
        <form id={id} onSubmit={event => void submit(event)} noValidate>
          <fieldset disabled={locked} className="flex min-w-0 flex-col gap-5">
            <PhotoField meal={known} change={photo} loading={loading} onPick={file => void pick(file)}
              onRemove={() => { setNotice(null); const removed = photoId(known); setPhoto(removed ? { removed } : null); }} />
            <NameField ref={nameRef} id={`${id}-name`} label="Nome da refeição" value={name} missing={refused && 'Dê um nome para a refeição.'} placeholder="Ex.: Marmita de frango" onChange={next => { change(); setName(next); }} />
            <section aria-label="Alimentos da refeição" className="border-t border-border pt-3">
              <ItemsEditor title="Alimentos" items={items} withMeals={false} onChange={next => { change(); setItems(next); }} />
              {refused && !items.length && <p role="alert" className="mt-2 text-xs text-now">Adicione pelo menos um alimento.</p>}
              <Total items={items} />
            </section>
            <FoodCredits credits={draftCredits(known, items)} />
          </fieldset>
          <Notices messages={[refused && !isReady(items) && 'Confira a porção e a quantidade dos alimentos marcados acima.', notice]} />
        </form>
      </DraftDialog>
      {known && (
        <DeleteDialog open={deleting} onOpenChange={setDeleting} title="Excluir refeição?" name={known.name} done="Refeição excluída"
          description={<>“{known.name}” sai das suas refeições. Os dias e os cardápios que já a têm continuam como estão.</>}
          onDelete={() => remove.mutateAsync(known)} onReread={async () => { const latest = await reread.meal(known.id).catch(() => null); if (latest) setKnown(latest); }}
          onDeleted={() => onOpenChange(false)} />
      )}
    </>
  );
}
