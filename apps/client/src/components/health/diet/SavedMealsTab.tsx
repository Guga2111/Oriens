import { Check, Pencil, Plus } from 'lucide-react';
import { WorkFeedback } from '@/components/common/WorkFeedback';
import { EmptyResult } from '@/components/health/EmptyResult';
import { FoodCredits } from '@/components/health/diet/FoodCredits';
import { MealImage } from '@/components/health/diet/MealImage';
import { Button } from '@/components/ui/button';
import { Skeleton } from '@/components/ui/skeleton';
import { useSavedMeals } from '@/hooks/useFoods';
import { MACROS, mealChoice, type Choice } from '@/lib/diet';
import { formatInt, missingNote } from '@/lib/health';
import { cn } from '@/lib/utils';
import type { SavedMeal } from '@/types/health';

/** The meals that the person saved. Each one goes in as one item. */
export function SavedMealsTab({ times, action, onAdd, onEdit, onCreate }: {
  times: (key: string) => number; action: 'Lançar' | 'Usar'; onAdd: (choice: Choice) => void; onEdit: (meal: SavedMeal) => void; onCreate: () => void;
}) {
  const { data: meals, isPending, isError, refetch } = useSavedMeals();
  if (isPending) return <div role="status" aria-label="Carregando refeições" className="flex flex-col gap-3">{[0, 1, 2].map(row => <Skeleton key={row} className="h-20 w-full" />)}</div>;
  if (isError && !meals) return <WorkFeedback error message="Não foi possível carregar as suas refeições." retry={() => void refetch()} retryLabel="Tentar de novo" />;
  if (!meals.length) return (
    <EmptyResult title="Nenhuma refeição salva" description="Monte uma vez, com foto, e lance de novo com um toque.">
      <Button type="button" size="sm" onClick={onCreate} className="max-md:min-h-11"><Plus aria-hidden />Nova refeição</Button>
    </EmptyResult>
  );
  const credits = [...new Map(meals.flatMap(meal => meal.attributions).map(credit => [credit.source, credit])).values()];
  return (
    <>
      <Button type="button" variant="outline" size="sm" onClick={onCreate} className="w-full border-dashed bg-transparent max-md:min-h-11"><Plus aria-hidden />Nova refeição</Button>
      <ul aria-label="Refeições salvas" className="divide-y divide-border/60">
        {meals.map(meal => {
          const choice = mealChoice(meal);
          const count = times(choice.key);
          const again = count > 1 ? ` ×${count}` : '';
          return (
            <li key={meal.id} className="flex gap-3 py-3.5">
              <MealImage photo={meal.photo} className="size-20" />
              <div className="flex min-w-0 flex-1 flex-col">
                <div className="flex items-baseline justify-between gap-2">
                  <h3 className="truncate text-sm font-semibold">{meal.name}</h3>
                  <span className="shrink-0 text-sm font-semibold tabular-nums">{formatInt(meal.nutrition.kcal)} <span className="text-xs font-normal text-muted-foreground">kcal</span></span>
                </div>
                <p className="mt-0.5 truncate text-xs text-muted-foreground">{meal.items.map(item => item.name).join(', ')}</p>
                {missingNote(meal.missing) && <p className="text-2xs text-muted-foreground">{missingNote(meal.missing)}</p>}
                <div className="mt-auto flex items-center justify-between gap-1 pt-1.5">
                  <span className="min-w-0 text-xs tabular-nums text-muted-foreground">
                    {MACROS.map(({ key, label }) => (
                      <span key={key} className="mr-1.5 inline-block"><span aria-hidden>{label[0]} </span><span className="sr-only">{label} </span>{meal.nutrition[key] === null ? '—' : `${formatInt(meal.nutrition[key]!)} g`}</span>
                    ))}
                  </span>
                  <span className="flex shrink-0 items-center gap-1">
                    <Button type="button" variant="ghost" size="icon" onClick={() => onEdit(meal)} aria-label={`Editar ${meal.name}`} className="max-md:size-11"><Pencil aria-hidden /></Button>
                    <Button type="button" variant="secondary" size="sm" onClick={() => onAdd(choice)} aria-label={`${count ? `Lançada${again}, lançar de novo` : action} ${meal.name}`}
                      className={cn('tabular-nums max-md:min-h-11', count > 0 && 'bg-positive/15 hover:bg-positive/20')}>
                      {count ? <Check aria-hidden /> : <Plus aria-hidden />}{count ? `Lançada${again}` : action}
                    </Button>
                  </span>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      <FoodCredits credits={credits} />
    </>
  );
}
