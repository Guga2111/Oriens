import { useId, useState } from 'react';
import { Plus, Zap } from 'lucide-react';
import { ConfirmDialog } from '@/components/common/ConfirmDialog';
import { ResponsiveDialog } from '@/components/common/ResponsiveDialog';
import { EmptyResult } from '@/components/health/EmptyResult';
import { FoodFinder } from '@/components/health/diet/FoodFinder';
import { FoodForm, QuickForm, type FoodDraft, type QuickDraft } from '@/components/health/diet/FoodForms';
import { FoodRow, MacroColumns } from '@/components/health/diet/FoodRow';
import { PortionPicker } from '@/components/health/diet/PortionPicker';
import { SavedMealsTab } from '@/components/health/diet/SavedMealsTab';
import { SlotPicker } from '@/components/health/diet/SlotPicker';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import type { Additions } from '@/hooks/useAdditions';
import { writeError } from '@/hooks/useHealth';
import { useSaveFood } from '@/hooks/useFoods';
import {
  MAX_NAME, NO_NUTRITION, SOURCES, choiceInput, customChoice, isPending, mealName, mealOf, readNutrition, scaleNutrition, type Choice, type Measure,
} from '@/lib/diet';
import { formatInt } from '@/lib/health';
import type { DietDay, DietItem, DietItemInput, MealSlot, SavedMeal } from '@/types/health';

const TABS = [['search', 'Buscar'], ['meals', 'Refeições'], ['quick', 'Rápido'], ['create', 'Criar']] as const;
export type AddTab = (typeof TABS)[number][0];
const isBlank = ({ name, values }: QuickDraft) => !name.trim() && Object.values(values).every(value => !value.trim());

/** `picked` is the food whose portion is open, in the place of the list. */
type Search = { query: string; picked: Choice | null };

function SearchTab({ query, picked, action, times, onSearch, onAdd, onEditFood, onQuick, onCreate }: Search & {
  action: string; times: (key: string) => number; onSearch: (search: Search) => void; onAdd: (choice: Choice, quantity: number, measure: Measure) => void;
  onEditFood: (id: number) => void; onQuick: (name: string) => void; onCreate: (name: string) => void;
}) {
  const back = () => onSearch({ query, picked: null });
  if (picked) return (
    <PortionPicker key={picked.key} choice={picked} action={action} onBack={back} onEdit={picked.source === 'CUSTOM' ? () => { onEditFood(picked.originId); back(); } : undefined}
      onAdd={(quantity, measure) => { onAdd(picked, quantity, measure); back(); }} />
  );
  return (
    <FoodFinder query={query} onQuery={text => onSearch({ query: text, picked: null })} withMeals columns={<MacroColumns />}
      empty={text => (
        <EmptyResult title={`Nenhum alimento para “${text}”`} description="Lance só as calorias agora ou cadastre o alimento para usar de novo.">
          <Button type="button" size="sm" variant="outline" className="max-md:min-h-11" onClick={() => onQuick(text.slice(0, MAX_NAME))}><Zap aria-hidden />Lançar rápido</Button>
          <Button type="button" size="sm" variant="outline" className="max-md:min-h-11" onClick={() => onCreate(text.slice(0, MAX_NAME))}><Plus aria-hidden />Cadastrar alimento</Button>
        </EmptyResult>
      )}>
      {choice => <FoodRow key={choice.key} choice={choice} times={times(choice.key)} onPick={() => onSearch({ query, picked: choice })} onAdd={() => onAdd(choice, choice.measures[0].start, choice.measures[0])} />}
    </FoodFinder>
  );
}

const createLabel = ({ isPending: sending, uncertain }: { isPending: boolean; uncertain: boolean }, swap: boolean) =>
  (sending ? 'Salvando…' : uncertain ? 'Repetir tentativa' : swap ? 'Cadastrar e trocar' : 'Cadastrar e adicionar');

function AddedSummary({ added, empty, where, done, onDone }: { added: { kcal: number }[]; empty: string; where: string; done: string; onDone: () => void }) {
  return (
    <div className="flex w-full items-center justify-between gap-3">
      <div role="status" className="min-w-0 text-xs tabular-nums text-muted-foreground">
        {added.length === 0 ? empty : (
          <>
            <strong className="block text-sm font-semibold text-foreground">{added.length} {added.length === 1 ? 'item' : 'itens'} · {formatInt(added.reduce((sum, { kcal }) => sum + kcal, 0))} kcal</strong>
            <span className="block truncate">{where}</span>
          </>
        )}
      </div>
      <Button type="button" onClick={onDone} className="shrink-0 max-sm:min-h-11 max-sm:px-6">{done}</Button>
    </div>
  );
}

/** Adds foods to a meal of the day, or puts one in the place of `replacing`. It stays open to build a whole meal. */
export function AddFoodDialog({ open, day, start, replacing, additions, onSwap, onOpenChange, onMeal, onEditFood, onCloseAutoFocus }: {
  open: boolean;
  day: DietDay;
  start: { slot: MealSlot; tab: AddTab };
  replacing: DietItem | null;
  additions: Additions;
  onSwap: (input: DietItemInput, name: string) => void;
  onOpenChange: (open: boolean) => void;
  /** Creates a saved meal, or edits one. */
  onMeal: (meal: SavedMeal | null) => void;
  onEditFood: (id: number) => void;
  onCloseAutoFocus: (event: Event) => void;
}) {
  const id = useId();
  const [slot, setSlot] = useState(start.slot);
  const [tab, setTab] = useState<AddTab>(start.tab);
  const [search, setSearch] = useState<Search>({ query: '', picked: null });
  const [quick, setQuick] = useState<QuickDraft>({ name: '', values: NO_NUTRITION });
  const [food, setFood] = useState<FoodDraft>({ name: '', portion: '', values: NO_NUTRITION });
  const [refused, setRefused] = useState(false);
  const [discarding, setDiscarding] = useState(false);
  const create = useSaveFood();
  const locked = create.isPending || create.uncertain;
  const name = mealName(slot);
  const here = additions.of(slot);
  const note = isPending(mealOf(day, slot)) ? ' · conta ao marcar' : '';
  const times = (key: string) => here.filter(added => added.choice === key).length;

  const finish = () => onOpenChange(false);
  const send = (input: DietItemInput, label: string, kcal: number, choice: string) => {
    if (replacing) { onSwap(input, label); finish(); return; }
    additions.add(slot, input, { name: label, kcal, choice });
  };
  const add = (choice: Choice, quantity: number, measure: Measure) =>
    send(choiceInput(choice, quantity, measure), choice.name, scaleNutrition(choice.base, quantity, measure.amount, choice.baseAmount).kcal, choice.key);
  const addUsual = (choice: Choice) => add(choice, choice.measures[0].start, choice.measures[0]);
  const openTab = (next: AddTab) => { setTab(next); setRefused(false); };

  const saveQuick = () => {
    const nutrition = readNutrition(quick.values);
    if (!nutrition) { setRefused(true); return; }
    const label = quick.name.trim();
    send({ source: 'QUICK', nutrition, ...(label && { name: label }) }, label || SOURCES.QUICK, nutrition.kcal, 'quick');
    finish();
  };
  const saveFood = async () => {
    const nutrition = readNutrition(food.values);
    if (!nutrition || !food.name.trim() || !food.portion.trim()) { setRefused(true); return; }
    try {
      addUsual(customChoice(await create.mutateAsync({ known: null, input: { name: food.name.trim(), portion: food.portion.trim(), nutrition } })));
      finish();
    } catch {
      // The form stays and says it.
    }
  };

  const dirty = (tab === 'quick' && !isBlank(quick)) || (tab === 'create' && (!isBlank(food) || Boolean(food.portion.trim())));
  const close = () => { if (create.isPending) return; if (dirty) setDiscarding(true); else finish(); };
  const submitLabel = tab === 'quick' ? (replacing ? 'Trocar' : `Salvar em ${name}`) : createLabel(create, replacing !== null);
  const footer = tab === 'quick' || tab === 'create' ? (
    <>
      <Button type="button" variant="ghost" disabled={create.isPending} onClick={close} className="max-sm:min-h-11">Cancelar</Button>
      <Button type="submit" form={`${id}-${tab}`} disabled={create.isPending} className="max-sm:min-h-11 max-sm:flex-1">{submitLabel}</Button>
    </>
  ) : <AddedSummary added={here} empty={tab === 'search' ? 'Toque no alimento para ajustar a porção' : 'Cada refeição entra como um item só'} where={`em ${name}${note}`} done={replacing ? 'Cancelar' : 'Concluir'} onDone={finish} />;

  return (
    <>
      <ResponsiveDialog open={open} onOpenChange={next => { if (!next) close(); }} className="max-sm:h-[88dvh]" contentProps={{ onCloseAutoFocus }}
        title={replacing ? `Trocar ${replacing.name}` : `Adicionar em ${name}`} footer={footer}
        description="Alimentos da TACO, produtos, suas refeições e lançamento rápido">
        {open && (
          <Tabs value={tab} onValueChange={next => openTab(next as AddTab)} className="flex flex-col gap-3">
            {!replacing && <SlotPicker slot={slot} onSlot={setSlot} />}
            <TabsList aria-label="Como adicionar" indicatorClassName="bg-card" className="grid h-auto w-full grid-cols-4 gap-1 max-md:h-auto">
              {TABS.map(([value, label]) => <TabsTrigger key={value} value={value} disabled={locked && value !== tab} className="h-8 px-1 text-xs max-md:h-11">{label}</TabsTrigger>)}
            </TabsList>
            <TabsContent value="search" className="mt-0">
              <SearchTab {...search} action={replacing ? 'Trocar' : `Adicionar em ${name}`} times={times} onSearch={setSearch} onAdd={add} onEditFood={onEditFood}
                onQuick={text => { setQuick({ ...quick, name: text }); openTab('quick'); }} onCreate={text => { setFood({ ...food, name: text }); openTab('create'); }} />
            </TabsContent>
            <TabsContent value="meals" className="mt-0 flex flex-col gap-1">
              <SavedMealsTab times={times} action={replacing ? 'Usar' : 'Lançar'} onAdd={addUsual} onEdit={onMeal} onCreate={() => onMeal(null)} />
            </TabsContent>
            <TabsContent value="quick" className="mt-0"><QuickForm id={`${id}-quick`} draft={quick} refused={refused} onDraft={setQuick} onSubmit={saveQuick} /></TabsContent>
            <TabsContent value="create" className="mt-0">
              <FoodForm id={`${id}-create`} draft={food} refused={refused} locked={locked} onSubmit={() => void saveFood()}
                onDraft={next => { create.change(); setFood(next); }}
                error={create.error && writeError(create.error, 'Não foi possível confirmar o cadastro. Tente de novo: o alimento não é criado duas vezes.')} />
            </TabsContent>
          </Tabs>
        )}
      </ResponsiveDialog>
      <ConfirmDialog open={discarding} onOpenChange={setDiscarding} title="Descartar o que você digitou?" objectName="rascunho" confirmLabel="Descartar" onConfirm={finish}
        description={create.uncertain ? 'O cadastro ainda não foi confirmado e pode ter sido salvo. Confira em Buscar antes de cadastrar de novo.' : 'Nada disso foi salvo ainda.'} />
    </>
  );
}
