import { useId, useRef, useState, type FormEvent } from 'react';
import { Trash2 } from 'lucide-react';
import { DraftDialog } from '@/components/common/DraftDialog';
import { DeleteDialog } from '@/components/health/diet/DeleteDialog';
import { NameField } from '@/components/health/diet/NameField';
import { Notices } from '@/components/health/diet/Notices';
import { FoodCredits } from '@/components/health/diet/FoodCredits';
import { ItemsEditor } from '@/components/health/diet/ItemsEditor';
import { Button } from '@/components/ui/button';
import { toast } from '@/components/ui/sonner';
import { useDeleteMealPlan, useMealPlans, useReread, useSaveMealPlan } from '@/hooks/useFoods';
import { writeError } from '@/hooks/useHealth';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { isConflict, isNotFound } from '@/hooks/useWorkoutSession';
import { MEALS, WEEKDAYS, draftContent, draftCredits, draftInput, draftIntake, draftOfItem, isReady, relink, type DraftItem } from '@/lib/diet';
import { formatInt, missingNote } from '@/lib/health';
import { shake } from '@/lib/motion';
import { cn } from '@/lib/utils';
import type { MealPlan, MealSlot } from '@/types/health';

type PlanDraft = { name: string; weekdays: number[]; meals: Record<MealSlot, DraftItem[]> };
const itemsOf = (plan: MealPlan | null, slot: MealSlot) => plan?.meals.find(({ meal }) => meal === slot)?.items ?? [];
const draftOf = (plan: MealPlan | null): PlanDraft => ({
  name: plan?.name ?? '', weekdays: [...(plan?.weekdays ?? [])].sort(),
  meals: Object.fromEntries(MEALS.map(({ slot }) => [slot, itemsOf(plan, slot).map(draftOfItem)])) as PlanDraft['meals'],
});
const contentOf = ({ name, weekdays, meals }: PlanDraft) => JSON.stringify([name.trim(), weekdays, MEALS.map(({ slot }) => draftContent(meals[slot]))]);
/** What the person did not touch since `from` follows `latest`; each meal is one thing. */
const rebase = (draft: PlanDraft, from: PlanDraft, latest: MealPlan): PlanDraft => {
  const now = draftOf(latest);
  return {
    name: draft.name === from.name ? now.name : draft.name,
    weekdays: String(draft.weekdays) === String(from.weekdays) ? now.weekdays : draft.weekdays,
    meals: Object.fromEntries(MEALS.map(({ slot }) => [slot,
      draftContent(draft.meals[slot]) === draftContent(from.meals[slot]) ? now.meals[slot] : relink(draft.meals[slot], itemsOf(latest, slot))])) as PlanDraft['meals'],
  };
};

/** The days of the week, each one in a single plan. */
function Weekdays({ value, others, onChange }: { value: number[]; others: MealPlan[]; onChange: (weekdays: number[]) => void }) {
  const taken = others.flatMap(({ id, name, weekdays }) => {
    const days = WEEKDAYS.filter(({ day }) => weekdays.includes(day) && value.includes(day)).map(({ label }) => label);
    return days.length ? [{ id, text: `${days.join(', ')} ${days.length > 1 ? 'saem' : 'sai'} de “${name}”` }] : [];
  });
  return (
    <fieldset className="min-w-0">
      <legend className="text-sm font-medium">Dias da semana</legend>
      <div className="mt-2 grid grid-cols-7 gap-1">
        {WEEKDAYS.map(({ day, label }) => {
          const selected = value.includes(day);
          return (
            <Button key={day} type="button" size="sm" variant={selected ? 'secondary' : 'ghost'} aria-pressed={selected} className={cn('px-0 max-md:min-w-0', !selected && 'font-normal text-muted-foreground')}
              onClick={() => onChange(selected ? value.filter(one => one !== day) : [...value, day].sort())}>{label}</Button>
          );
        })}
      </div>
      {taken.length > 0 && <p role="status" className="mt-2 text-xs text-muted-foreground">{taken.map(({ text }) => text).join('; ')}.</p>}
    </fieldset>
  );
}

/** Creates or edits a plan. It changes today and the days to come that nobody answered, and never what was recorded. */
export function MealPlanDialog({ open, plan, goalKcal, onOpenChange }: { open: boolean; plan: MealPlan | null; goalKcal: number | null; onOpenChange: (open: boolean) => void }) {
  const id = useId();
  const nameRef = useRef<HTMLInputElement>(null);
  const [known, setKnown] = useState(plan);
  const [start, setStart] = useState(() => draftOf(plan));
  const [draft, setDraft] = useState(start);
  const [refused, setRefused] = useState(false);
  const [notice, setNotice] = useState<string | null>(null);
  const [deleting, setDeleting] = useState(false);
  const { data: plans = [] } = useMealPlans(open);
  const save = useSaveMealPlan();
  const remove = useDeleteMealPlan();
  const reread = useReread();
  const returnFocus = useReturnFocus(open);
  const all = MEALS.flatMap(({ slot }) => draft.meals[slot]);
  const intake = draftIntake(all);
  const locked = save.isPending || save.uncertain;

  const change = (next: Partial<PlanDraft>) => { save.change(); setNotice(null); setDraft(before => ({ ...before, ...next })); };
  const gone = () => {
    // Nothing of the plan can be kept by its id any more: what has a food is chosen again.
    setDraft(now => ({ ...now, meals: Object.fromEntries(MEALS.map(({ slot }) => [slot, relink(now.meals[slot], [])])) as PlanDraft['meals'] }));
    setKnown(null);
    setNotice('Este cardápio foi excluído em outro lugar. O que você montou continua aqui: salve de novo para criar outro.');
  };
  const recover = async (error: unknown) => {
    if (known && isNotFound(error)) { gone(); return; }
    if (!known || !isConflict(error)) { setNotice(writeError(error, 'Não foi possível confirmar o cardápio. Tente de novo: ele não é criado duas vezes.')); return; }
    const latest = await reread.plan(known.id).catch(() => undefined);
    if (latest === null) { gone(); return; }
    if (!latest) { setNotice('Este cardápio mudou em outro lugar, e não foi possível ler como ele está. O que você montou continua aqui: tente de novo.'); return; }
    setDraft(now => rebase(now, start, latest));
    setStart(draftOf(latest));
    setKnown(latest);
    setNotice('Este cardápio mudou em outro lugar. O que você mexeu continua aqui, e o resto veio de lá: confira e salve de novo.');
  };
  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (!draft.name.trim() || !isReady(all)) {
      setRefused(true);
      if (!draft.name.trim() && nameRef.current) { nameRef.current.focus(); shake(nameRef.current); }
      return;
    }
    setNotice(null);
    try {
      const saved = await save.mutateAsync({
        known, input: { name: draft.name.trim(), weekdays: draft.weekdays, meals: MEALS.map(({ slot }) => ({ meal: slot, items: draft.meals[slot].map(draftInput) })) },
      });
      toast.success(`Cardápio “${saved.name}” salvo`);
      onOpenChange(false);
    } catch (error) {
      await recover(error);
    }
  };
  return (
    <>
      <DraftDialog open={open} onOpenChange={onOpenChange} dirty={contentOf(draft) !== contentOf(start)} busy={save.isPending} uncertain={save.uncertain}
        title={plan ? 'Editar cardápio' : 'Novo cardápio'} description="Vale para hoje e para os próximos dias. O que você já marcou não muda." contentProps={{ onCloseAutoFocus: returnFocus }}
        footer={(
          <>
            {known && <Button type="button" variant="ghost" disabled={locked} onClick={() => setDeleting(true)} className="sm:order-first sm:mr-auto"><Trash2 aria-hidden />Excluir</Button>}
            <Button type="submit" form={id} disabled={save.isPending}>{save.isPending ? 'Salvando…' : save.uncertain ? 'Repetir tentativa' : 'Salvar cardápio'}</Button>
          </>
        )}>
        <form id={id} onSubmit={event => void submit(event)} noValidate>
          <fieldset disabled={locked} className="flex min-w-0 flex-col gap-4">
            <NameField ref={nameRef} id={`${id}-name`} label="Nome" value={draft.name} missing={refused && 'Dê um nome para o cardápio.'} placeholder="Ex.: Dia de treino" onChange={name => change({ name })} />
            <Weekdays value={draft.weekdays} others={plans.filter(other => other.id !== known?.id)} onChange={weekdays => change({ weekdays })} />
            <div className="border-t border-border pt-4">
              <div className="flex items-baseline justify-between gap-2 text-sm">
                <h3 className="font-semibold">Refeições</h3>
                <span role="status" className="text-xs tabular-nums text-muted-foreground"><strong className="font-semibold text-foreground">{formatInt(intake.nutrition?.kcal ?? 0)}</strong>{goalKcal !== null && ` de ${formatInt(goalKcal)}`} kcal</span>
              </div>
              {missingNote(intake.missing) && <p className="mt-1 text-xs text-muted-foreground">{missingNote(intake.missing)}</p>}
              <div className="divide-y divide-border/60">
                {MEALS.map(({ slot, name }) => (
                  <section key={slot} aria-label={`${name} do cardápio`} className="py-2">
                    <ItemsEditor title={name} items={draft.meals[slot]} withMeals onChange={items => change({ meals: { ...draft.meals, [slot]: items } })} />
                  </section>
                ))}
              </div>
            </div>
            <FoodCredits credits={draftCredits(known, all)} />
          </fieldset>
          <Notices messages={[refused && !isReady(all) && 'Confira a quantidade dos alimentos marcados acima.', notice]} />
        </form>
      </DraftDialog>
      {known && (
        <DeleteDialog open={deleting} onOpenChange={setDeleting} title="Excluir cardápio?" name={known.name} done="Cardápio excluído"
          description={<>“{known.name}” sai de hoje e dos próximos dias. Os dias já registrados continuam como estão.</>}
          onDelete={() => remove.mutateAsync(known)} onReread={async () => { const latest = await reread.plan(known.id).catch(() => null); if (latest) setKnown(latest); }}
          onDeleted={() => onOpenChange(false)} />
      )}
    </>
  );
}
