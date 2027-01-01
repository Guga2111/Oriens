import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router';
import { CalendarX2, ClipboardList, Plus, TriangleAlert, Zap } from 'lucide-react';
import { HeaderActions } from '@/components/common/HeaderActions';
import { AddFoodDialog, type AddTab } from '@/components/health/diet/AddFoodDialog';
import { DayMeals } from '@/components/health/diet/DayMeals';
import { DayStepper } from '@/components/health/diet/DayStepper';
import { DaySummary } from '@/components/health/diet/DaySummary';
import { EditItemDialog } from '@/components/health/diet/EditItemDialog';
import { FoodCredits } from '@/components/health/diet/FoodCredits';
import { MealPlanDialog } from '@/components/health/diet/MealPlanDialog';
import { MealPlansDialog } from '@/components/health/diet/MealPlansDialog';
import { OwnFoodDialog } from '@/components/health/diet/OwnFoodDialog';
import { PendingNotice } from '@/components/health/diet/PendingNotice';
import { SavedMealDialog } from '@/components/health/diet/SavedMealDialog';
import { Button } from '@/components/ui/button';
import { Empty, EmptyContent, EmptyDescription, EmptyHeader, EmptyMedia, EmptyTitle } from '@/components/ui/empty';
import { Skeleton } from '@/components/ui/skeleton';
import { toast } from '@/components/ui/sonner';
import { useAdditions } from '@/hooks/useAdditions';
import { useDayActions, useDietDay, useDietWriter, useHealthToday, usePendingWrites } from '@/hooks/useDiet';
import { useReread } from '@/hooks/useFoods';
import { writeError } from '@/hooks/useHealth';
import { useMediaQuery } from '@/hooks/useMediaQuery';
import { useReturnFocus } from '@/hooks/useReturnFocus';
import { freeSlot, readDay } from '@/lib/diet';
import { cn } from '@/lib/utils';
import type { CustomFood, DietDay, DietItem, MealPlan, MealSlot, SavedMeal } from '@/types/health';

/** `key` changes at each opening, so a form never starts with what another one left. */
type Opened<T> = T & { open: boolean; key: number };
type Editing = { slot: MealSlot; item: DietItem; index: number };
const COMPACT = 'relative size-7 px-0 after:absolute after:-inset-2.5 max-md:min-h-0 max-md:min-w-0';

function useOpened<T extends object>(first: T) {
  const [state, setState] = useState<Opened<T>>({ ...first, open: false, key: 0 });
  return {
    ...state,
    show: (next: T) => setState(before => ({ ...next, open: true, key: before.key + 1 })),
    onOpenChange: (open: boolean) => setState(before => ({ ...before, open })),
  };
}

function DaySkeleton() {
  return (
    <>
      <span role="status" className="sr-only">Carregando o dia…</span>
      <div aria-hidden className="flex flex-col gap-6"><Skeleton className="h-52 rounded-lg" /><Skeleton className="h-8 w-48" />{[0, 1, 2, 3, 4].map(row => <Skeleton key={row} className="h-12" />)}</div>
    </>
  );
}

/** A day that is open: its numbers, its meals and the forms that change them. */
function Day({ day, today, isMobile }: { day: DietDay; today: string; isMobile: boolean }) {
  const { date } = day;
  const isFuture = date > today;
  const actions = useDayActions(date);
  const additions = useAdditions(actions);
  const pending = usePendingWrites();
  const reread = useReread();
  const addButton = useRef<HTMLButtonElement>(null);
  const adding = useOpened<{ start: { slot: MealSlot; tab: AddTab }; replacing: Editing | null }>({ start: { slot: 'LUNCH', tab: 'search' }, replacing: null });
  const editing = useOpened<{ target: Editing | null }>({ target: null });
  const plans = useOpened({});
  const plan = useOpened<{ plan: MealPlan | null }>({ plan: null });
  const meal = useOpened<{ meal: SavedMeal | null }>({ meal: null });
  const food = useOpened<{ food: CustomFood | null }>({ food: null });
  const returnFromAdding = useReturnFocus(adding.open, addButton);
  const returnFromEditing = useReturnFocus(editing.open, addButton);

  const add = (slot: MealSlot, tab: AddTab = 'search', replacing: Editing | null = null) => { additions.start(); adding.show({ start: { slot, tab }, replacing }); };
  const openFood = async (id: number) => {
    try {
      const found = await reread.food(id);
      if (found) food.show({ food: found });
      else toast.error('Este alimento já foi excluído.');
    } catch (error) {
      toast.error(writeError(error, 'Não foi possível abrir o alimento. Tente de novo em instantes.'));
    }
  };
  const { target } = editing;
  const { replacing } = adding;
  return (
    <>
      {!isFuture && (
        <HeaderActions>
          <Button ref={addButton} type="button" size="sm" aria-label="Adicionar alimento" onClick={() => add(freeSlot(day))} className={cn(isMobile && COMPACT)}><Plus aria-hidden />{!isMobile && <span>Adicionar</span>}</Button>
        </HeaderActions>
      )}
      <DaySummary day={day} onWater={isFuture ? null : actions.addWater} actions={(
        <div className="grid shrink-0 grid-cols-2 gap-2 desktop:flex desktop:items-center desktop:gap-1">
          {!isFuture && <Button type="button" size="sm" variant="outline" onClick={() => add(freeSlot(day), 'quick')} className="max-md:min-h-11"><Zap aria-hidden />Rápido</Button>}
          <Button type="button" size="sm" variant="outline" onClick={() => plans.show({})} className="max-md:min-h-11 desktop:border-transparent desktop:bg-transparent desktop:hover:bg-accent"><ClipboardList aria-hidden />Cardápios</Button>
        </div>
      )} />
      <DayMeals day={day} actions={actions} pending={pending} readOnly={isFuture} onAdd={add} onEdit={(slot, item, index) => editing.show({ target: { slot, item, index } })}
        onPlan={() => plan.show({ plan: null })} />
      <FoodCredits credits={day.attributions} />

      <AddFoodDialog key={`add-${adding.key}`} open={adding.open} day={day} start={adding.start} replacing={replacing?.item ?? null} additions={additions}
        onSwap={(input, name) => replacing && actions.swap(replacing.slot, replacing.item, replacing.index, input, name)}
        onOpenChange={open => { if (!open) additions.finish(); adding.onOpenChange(open); }} onMeal={edited => meal.show({ meal: edited })} onEditFood={id => void openFood(id)} onCloseAutoFocus={returnFromAdding} />
      {target && (
        <EditItemDialog key={`edit-${editing.key}`} open={editing.open} slot={target.slot} item={target.item} onOpenChange={editing.onOpenChange} onCloseAutoFocus={returnFromEditing}
          onSave={quantity => actions.setQuantity(target.slot, target.item, target.index, quantity)} onRemove={() => actions.remove(target.slot, target.item, target.index)}
          onSwap={() => add(target.slot, 'search', target)} />
      )}
      <MealPlansDialog open={plans.open} onOpenChange={plans.onOpenChange} onOpenPlan={edited => plan.show({ plan: edited })} />
      <MealPlanDialog key={`plan-${plan.key}`} open={plan.open} plan={plan.plan} goalKcal={day.goal?.kcal ?? null} onOpenChange={plan.onOpenChange} />
      <SavedMealDialog key={`meal-${meal.key}`} open={meal.open} meal={meal.meal} onOpenChange={meal.onOpenChange} />
      {food.food && <OwnFoodDialog key={`food-${food.key}`} open={food.open} food={food.food} onOpenChange={food.onOpenChange} />}
    </>
  );
}

/** Dieta: what is left of today's goals, the meals of the plan to mark, and what was eaten out of it. */
export default function HealthNutritionPage() {
  const isMobile = useMediaQuery('(max-width: 767px)');
  const today = useHealthToday();
  const [params, setParams] = useSearchParams();
  const asked = params.get('date');
  const valid = asked === null ? today : readDay(asked, today);
  const date = valid ?? today;
  const writer = useDietWriter();
  const pending = usePendingWrites();
  const { day, isError, refetch } = useDietDay(date, valid !== null);
  useEffect(() => writer.watch(), [writer]);
  const open = (next: string) => setParams(next === today ? {} : { date: next }, { replace: true });

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-6">
      <h1 className="sr-only">Dieta</h1>
      <HeaderActions><DayStepper date={date} today={today} compact={isMobile} onDate={open} /></HeaderActions>
      <PendingNotice pending={pending} writer={writer} date={date} today={today} />
      {valid === null ? (
        <Empty className="border border-solid">
          <EmptyHeader>
            <EmptyMedia variant="icon"><CalendarX2 aria-hidden /></EmptyMedia>
            <EmptyTitle>Este dia não pode ser aberto</EmptyTitle>
            <EmptyDescription>A data do endereço não existe ou está a mais de um ano daqui.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button type="button" onClick={() => open(today)}>Ver hoje</Button></EmptyContent>
        </Empty>
      ) : day ? <Day key={date} day={day} today={today} isMobile={isMobile} /> : isError ? (
        <Empty role="alert" className="border border-solid">
          <EmptyHeader>
            <EmptyMedia variant="icon"><TriangleAlert aria-hidden /></EmptyMedia>
            <EmptyTitle>Não foi possível carregar o dia</EmptyTitle>
            <EmptyDescription>Seus registros estão salvos. Confira a conexão e tente de novo.</EmptyDescription>
          </EmptyHeader>
          <EmptyContent><Button type="button" onClick={() => void refetch()}>Tentar de novo</Button></EmptyContent>
        </Empty>
      ) : <DaySkeleton />}
    </div>
  );
}
