import { useState } from 'react';
import { MealRow } from '@/components/health/diet/MealRow';
import { EmptyResult } from '@/components/health/EmptyResult';
import { Button } from '@/components/ui/button';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import type { DayActions } from '@/hooks/useDiet';
import { useMealPlans } from '@/hooks/useFoods';
import { isPending } from '@/lib/diet';
import type { PendingWrite } from '@/lib/diet-writer';
import type { DietDay, DietItem, MealSlot } from '@/types/health';

const NO_PLAN = 'none';

/** The plan of the day and its meals, with what the person answered of each one. */
export function DayMeals({ day, actions, pending, readOnly, onAdd, onEdit, onPlan }: {
  day: DietDay;
  actions: DayActions;
  pending: readonly PendingWrite[];
  /** A day that has not come takes another plan and nothing else. */
  readOnly: boolean;
  onAdd: (slot: MealSlot) => void;
  onEdit: (slot: MealSlot, item: DietItem, index: number) => void;
  /** Creates the first plan. */
  onPlan: () => void;
}) {
  const [expanded, setExpanded] = useState<MealSlot | null>(null);
  const { data: plans } = useMealPlans();
  const choices = [...(plans ?? [])].map(({ id, name }) => ({ id, name }));
  // A plan that was deleted still is the one of an earlier day.
  if (day.plan && !choices.some(({ id }) => id === day.plan!.id)) choices.push(day.plan);
  const planned = day.meals.filter(({ items, status }) => items.length > 0 || status === 'SKIPPED');
  const failed = (slot: MealSlot) => pending.some(({ write, state }) => write.date === day.date && write.slot === slot && state !== 'waiting');
  const choose = (value: string) => {
    const plan = choices.find(({ id }) => String(id) === value);
    actions.choosePlan(plan?.id ?? null, plan?.name ?? null);
  };
  return (
    <section aria-label="Refeições do dia">
      <div className="flex items-center justify-between gap-3 border-b border-border pb-3">
        <Select value={day.plan ? String(day.plan.id) : NO_PLAN} onValueChange={choose}>
          <SelectTrigger aria-label="Cardápio deste dia" className="-ml-2 w-auto min-w-0 max-w-56 gap-1.5 border-0 bg-transparent px-2 font-semibold hover:bg-accent max-md:min-h-11"><SelectValue /></SelectTrigger>
          <SelectContent>
            {choices.map(({ id, name }) => <SelectItem key={id} value={String(id)}>{name}</SelectItem>)}
            <SelectItem value={NO_PLAN}>Sem cardápio</SelectItem>
          </SelectContent>
        </Select>
        {planned.length > 0 && !readOnly && (
          <span role="status" className="shrink-0 text-xs tabular-nums text-muted-foreground">{planned.filter(meal => !isPending(meal)).length} de {planned.length} marcadas</span>
        )}
      </div>
      {readOnly && <p className="pt-3 text-xs text-muted-foreground">Este dia ainda não chegou. Você pode trocar o cardápio dele; marcar e ajustar as refeições, só no dia.</p>}
      {plans?.length === 0 && planned.length === 0 && (
        <EmptyResult title="Nenhum cardápio ainda" description="Monte as refeições que se repetem e, no dia, marque cada uma com um toque.">
          <Button type="button" size="sm" onClick={onPlan} className="max-md:min-h-11">Montar cardápio</Button>
        </EmptyResult>
      )}
      <div className="divide-y divide-border/60">
        {day.meals.map(meal => (
          <MealRow key={meal.meal} meal={meal} failed={failed(meal.meal)} readOnly={readOnly} expanded={expanded === meal.meal}
            onExpand={() => setExpanded(expanded === meal.meal ? null : meal.meal)} onAnswer={(status, at) => actions.answer(meal.meal, status, at)}
            onAdd={() => onAdd(meal.meal)} onEdit={(item, index) => onEdit(meal.meal, item, index)} onRemove={(item, index) => actions.remove(meal.meal, item, index)} />
        ))}
      </div>
    </section>
  );
}
