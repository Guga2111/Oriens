import { addDays, differenceInCalendarDays, format } from 'date-fns';
import { ptBR } from 'date-fns/locale';
import { parseLocalDate } from '@/lib/date';
import { toNumber } from '@/lib/health';
import type {
  CustomFood, DietDay, DietItem, DietItemInput, DietMeal, DietSource, Food, FoodCredit, FoodPortion, FoodUnit, Intake, MealPhoto, MealSlot, MealStatus, Nutrient, Nutrition,
  NutritionInput, SavedMeal, SavedMealItem,
} from '@/types/health';

export const MEALS: readonly { slot: MealSlot; name: string; short: string }[] = [
  { slot: 'BREAKFAST', name: 'Café da manhã', short: 'Café' },
  { slot: 'LUNCH', name: 'Almoço', short: 'Almoço' },
  { slot: 'SNACK', name: 'Lanche', short: 'Lanche' },
  { slot: 'DINNER', name: 'Jantar', short: 'Jantar' },
  { slot: 'SUPPER', name: 'Ceia', short: 'Ceia' },
];
export const mealName = (slot: MealSlot) => MEALS.find(meal => meal.slot === slot)!.name;
/** ISO days, 1 for Monday. */
export const WEEKDAYS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'].map((label, index) => ({ day: index + 1, label }));

export const SOURCES: Record<DietSource, string> = {
  CUSTOM: 'Meu alimento', TACO: 'TACO', OPEN_FOOD_FACTS: 'Open Food Facts', SAVED_MEAL: 'Minha refeição', QUICK: 'Lançamento rápido',
};
export const MACROS = [
  { key: 'proteinG', label: 'Proteína', short: 'Prot', dot: 'bg-chart-3', stroke: 'stroke-chart-3', kcalPerGram: 4 },
  { key: 'carbsG', label: 'Carboidrato', short: 'Carb', dot: 'bg-chart-4', stroke: 'stroke-chart-4', kcalPerGram: 4 },
  { key: 'fatG', label: 'Gordura', short: 'Gord', dot: 'bg-chart-5', stroke: 'stroke-chart-5', kcalPerGram: 9 },
] as const;

const decimal = new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 2 }).format;
export const formatQuantity = decimal;
/** A number to edit: as it is typed in Brazil, without the point of the thousands. */
export const typed = (value: number | null) => (value === null ? '' : String(value).replace('.', ','));

// ---- The math of the API: one decimal place, half up, always from the base -------------------------------------------------

const whole = (value: number, places: number) => BigInt(Math.round(value * 10 ** places));
const TWO = BigInt(2);
/** `value × quantity × portion ÷ base` in whole numbers, so that an exact half goes up as in the API and never by a binary rest. */
export function scaleValue(value: number, quantity: number, portion: number, base: number): number {
  const top = whole(value, 1) * whole(quantity, 2) * whole(portion, 2);
  const bottom = whole(1, 4) * whole(base, 0);
  return Number((top * TWO + bottom) / (bottom * TWO)) / 10;
}
const mapNutrition = (from: Nutrition, change: (value: number) => number): Nutrition => {
  const known = (value: number | null) => (value === null ? null : change(value));
  return { kcal: change(from.kcal), proteinG: known(from.proteinG), carbsG: known(from.carbsG), fatG: known(from.fatG), fiberG: known(from.fiberG) };
};
export const scaleNutrition = (base: Nutrition, quantity: number, portion: number, baseAmount: number) =>
  mapNutrition(base, value => scaleValue(value, quantity, portion, baseAmount));

const sumOf = (values: (number | null)[]) => {
  const known = values.filter(value => value !== null);
  return known.length ? known.reduce((sum, value) => sum + Math.round(value * 10), 0) / 10 : null;
};
const NUTRIENTS: readonly { nutrient: Nutrient; key: 'proteinG' | 'carbsG' | 'fatG' | 'fiberG' }[] = [
  { nutrient: 'PROTEIN', key: 'proteinG' }, { nutrient: 'CARBS', key: 'carbsG' }, { nutrient: 'FAT', key: 'fatG' }, { nutrient: 'FIBER', key: 'fiberG' },
];
/** What the values do not tell, which is not zero. */
export const missingOf = (nutrition: Nutrition) => NUTRIENTS.filter(({ key }) => nutrition[key] === null).map(({ nutrient }) => nutrient);
/** The sum of what is known, null when there is nothing to sum. `missing` names what some part does not tell. */
export function sumIntake(parts: { nutrition: Nutrition; missing?: readonly Nutrient[] }[]): Intake {
  if (!parts.length) return { nutrition: null, missing: [] };
  const sum = (key: keyof Nutrition) => sumOf(parts.map(({ nutrition }) => nutrition[key]));
  return {
    nutrition: { kcal: sum('kcal') ?? 0, proteinG: sum('proteinG'), carbsG: sum('carbsG'), fatG: sum('fatG'), fiberG: sum('fiberG') },
    missing: NUTRIENTS.map(({ nutrient }) => nutrient).filter(nutrient => parts.some(part => (part.missing ?? missingOf(part.nutrition)).includes(nutrient))),
  };
}

const MAX_QUANTITY = 9999.99;
/** A quantity typed, with up to two decimal places; null when it is not one. */
export function parseQuantity(text: string): number | null {
  const value = Math.round(toNumber(text) * 100) / 100;
  return value > 0 && value <= MAX_QUANTITY ? value : null;
}
/** The most the API takes in one value. */
export const MAX_NUTRIENT = 9999.9;
/** Calories or grams typed; null when it is empty, undefined when it is not a value. */
export function parseNutrient(text: string): number | null | undefined {
  if (!text.trim()) return null;
  const value = Math.round(toNumber(text) * 10) / 10;
  return value >= 0 && value <= MAX_NUTRIENT ? value : undefined;
}
export const nutritionInput = ({ kcal, proteinG, carbsG, fatG, fiberG }: Nutrition): NutritionInput => ({
  kcal, ...(proteinG !== null && { proteinG }), ...(carbsG !== null && { carbsG }), ...(fatG !== null && { fatG }), ...(fiberG !== null && { fiberG }),
});

/** As typed: an empty field stays empty, because what nobody told is not zero. */
export type NutritionText = Record<'kcal' | 'proteinG' | 'carbsG' | 'fatG', string>;
export const NO_NUTRITION: NutritionText = { kcal: '', proteinG: '', carbsG: '', fatG: '' };
export const nutritionText = ({ kcal, proteinG, carbsG, fatG }: Nutrition): NutritionText =>
  ({ kcal: typed(kcal), proteinG: typed(proteinG), carbsG: typed(carbsG), fatG: typed(fatG) });
/** What was typed, or null while it is not valid: the calories are required and the macros are not. */
export function readNutrition(text: NutritionText): NutritionInput | null {
  const kcal = parseNutrient(text.kcal);
  const macros = MACROS.map(({ key }) => [key, parseNutrient(text[key])] as const);
  if (kcal === null || kcal === undefined || macros.some(([, value]) => value === undefined)) return null;
  return { kcal, ...Object.fromEntries(macros.filter(([, value]) => value !== null)) };
}

// ---- What can be chosen ----------------------------------------------------------------------------------------------------

/** One way to count a food: a household portion or, with a null `portion`, its own unit. `amount` is in the unit. */
export type Measure = { portion: string | null; amount: number; label: string; start: number; step: number; presets: readonly number[] };
/** A food or a saved meal to add, whatever list it came from. */
export type Choice = {
  key: string; source: Exclude<DietSource, 'QUICK'>; originId: number; name: string; brand: string | null; unit: FoodUnit; photo: MealPhoto | null;
  base: Nutrition; baseAmount: number; missing: Nutrient[]; measures: Measure[];
  /** What its licences ask to show beside it. */
  credits: readonly FoodCredit[];
};

const PORTION_COUNT = { start: 1, step: 0.25, presets: [0.5, 1, 1.5, 2] } as const;
const UNITS = { G: { short: 'g', long: 'gramas' }, ML: { short: 'ml', long: 'mililitros' } } as const;
const unitMeasure = (unit: 'G' | 'ML'): Measure => ({ portion: null, amount: 1, label: UNITS[unit].long, start: 100, step: 10, presets: [50, 100, 150, 200] });
const WHOLE_MEAL: Measure = { portion: null, amount: 1, label: '1 refeição', ...PORTION_COUNT };
export const portionMeasure = (name: string, amount: number, unit: FoodUnit): Measure =>
  ({ portion: name, amount, label: unit === 'PORTION' ? name : `${name} (${decimal(amount)} ${UNITS[unit].short})`, ...PORTION_COUNT });
const measuresOf = (unit: FoodUnit, portions: readonly FoodPortion[]): Measure[] =>
  [...portions.map(({ name, amount }) => portionMeasure(name, amount, unit)), ...(unit === 'PORTION' ? [] : [unitMeasure(unit)])];
export const measureKey = ({ portion, amount }: Measure) => `${portion ?? ''}|${amount}`;

/** `attributions` are those of the answer that brought the food. */
export const foodChoice = ({ source, id, name, brand, unit, nutrition, baseAmount, portions }: Food, attributions: readonly FoodCredit[] = []): Choice => ({
  key: `${source}-${id}`, source, originId: id, name, brand, unit, photo: null, base: nutrition, baseAmount, missing: missingOf(nutrition), measures: measuresOf(unit, portions),
  credits: attributions.filter(credit => credit.source === source),
});
export const mealChoice = ({ id, name, photo, nutrition, missing, attributions }: SavedMeal): Choice => ({
  key: `SAVED_MEAL-${id}`, source: 'SAVED_MEAL', originId: id, name, brand: null, unit: 'PORTION', photo, base: nutrition, baseAmount: 1, missing, measures: [WHOLE_MEAL], credits: attributions,
});
export const customChoice = ({ id, name, portion, nutrition }: CustomFood): Choice =>
  foodChoice({ source: 'CUSTOM', id, name, brand: null, barcode: null, unit: 'PORTION', baseAmount: 1, nutrition, portions: [{ name: portion, amount: 1, origin: 'OWN' }] });
export const choiceInput = ({ source, originId }: Choice, quantity: number, { portion }: Measure): DietItemInput =>
  ({ source, originId, quantity, ...(portion !== null && { portion }) });

export const measureLabel = (quantity: number, measure: Measure, unit: FoodUnit) => {
  if (unit !== 'PORTION' && measure.portion === null) return `${decimal(quantity)} ${UNITS[unit].short}`;
  return quantity === 1 ? measure.label : `${decimal(quantity)}× ${measure.label}`;
};
/** What goes after the number of a quantity: "g", "ml" or "×". */
export const measureUnit = (measure: Measure, unit: FoodUnit) => (unit !== 'PORTION' && measure.portion === null ? UNITS[unit].short : '×');

export const MAX_NAME = 80;
/** The most that one meal takes. */
export const MAX_ITEMS = 40;

// ---- An item of a plan or of a saved meal while it is edited ---------------------------------------------------------------

export type DraftItem = Omit<Choice, 'originId' | 'source'> & {
  source: DietSource;
  /** Null when the person deleted the origin: it can be kept, and not chosen again. */
  originId: number | null;
  /** The item of the plan that this one keeps. */
  itemId: number | null;
  measure: Measure;
  /** As it is typed. */
  quantity: string;
  /** The food no longer has the portion this item was saved with: another one has to be chosen, as its calories may differ. */
  gone: boolean;
};

type Counted = Pick<DietItem, 'source' | 'portion' | 'portionAmount' | 'unit'>;
/** The only way of counting that a copy has: it does not know what other portions its food has. */
export function itemMeasure({ source, portion, portionAmount, unit }: Counted): Measure {
  if (portion !== null) return portionMeasure(portion, portionAmount ?? 1, unit);
  if (unit !== 'PORTION') return unitMeasure(unit);
  return source === 'QUICK' ? { ...WHOLE_MEAL, label: SOURCES.QUICK.toLowerCase() } : WHOLE_MEAL;
}
/** "150 g", "1 concha média (120 g)", "1,5× 1 concha média (120 g)". */
export const quantityLabel = (item: Counted & Pick<DietItem, 'quantity'>) => measureLabel(item.quantity, itemMeasure(item), item.unit);

export const draftOfChoice = (choice: Choice, measure = choice.measures[0], quantity = measure.start): DraftItem =>
  ({ ...choice, key: crypto.randomUUID(), itemId: null, measure, quantity: typed(quantity), gone: false });
export const draftOfItem = (item: DietItem): DraftItem => {
  const measure = itemMeasure(item);
  return {
    key: crypto.randomUUID(), source: item.source, originId: item.originId, itemId: item.id, name: item.name, brand: item.brand, unit: item.unit, photo: item.photo,
    base: item.baseNutrition, baseAmount: item.baseAmount, missing: item.missing, measures: [measure], measure, quantity: typed(item.quantity), gone: false, credits: [],
  };
};
export const draftOfSavedItem = (item: SavedMealItem): DraftItem => {
  const measures = measuresOf(item.unit, item.portions);
  const saved = item.portion === null ? null : portionMeasure(item.portion, item.portionAmount ?? 1, item.unit);
  const measure = measures.find(one => (saved ? measureKey(one) === measureKey(saved) : one.portion === null));
  return {
    key: crypto.randomUUID(), source: item.source, originId: item.foodId, itemId: null, name: item.name, brand: item.brand, unit: item.unit, photo: null,
    base: item.baseNutrition, baseAmount: item.baseAmount, missing: missingOf(item.baseNutrition), measures, measure: measure ?? saved!, quantity: typed(item.quantity),
    gone: !measure, credits: [],
  };
};
/** Null while the quantity is not a number that counts. */
export const draftNutrition = ({ base, baseAmount, measure, quantity }: Pick<DraftItem, 'base' | 'baseAmount' | 'measure' | 'quantity'>): Nutrition | null => {
  const amount = parseQuantity(quantity);
  return amount === null ? null : scaleNutrition(base, amount, measure.amount, baseAmount);
};
export const draftIntake = (items: readonly DraftItem[]): Intake =>
  sumIntake(items.flatMap(item => { const nutrition = draftNutrition(item); return nutrition ? [{ nutrition, missing: item.missing }] : []; }));
/** What to send: an item that stays is named by its id and keeps what it recorded. */
export const draftInput = ({ itemId, source, originId, quantity, measure }: DraftItem): DietItemInput => (itemId !== null
  ? { itemId, quantity: parseQuantity(quantity)! }
  : { source, originId: originId!, quantity: parseQuantity(quantity)!, ...(measure.portion !== null && { portion: measure.portion }) });
export const isReady = (items: readonly DraftItem[]) => items.every(({ gone, quantity }) => !gone && parseQuantity(quantity) !== null);
/**
 * The same items over a newer version of their plan, where each one has another id. One that is no longer there is chosen
 * again from its food, or leaves when the food is also gone.
 */
export function relink(items: readonly DraftItem[], latest: readonly DietItem[]): DraftItem[] {
  const left = [...latest];
  return items.flatMap(item => {
    if (item.itemId === null) return [item];
    const at = left.findIndex(one => one.source === item.source && one.originId === item.originId && one.name === item.name && one.portion === item.measure.portion);
    if (at < 0) return item.originId === null ? [] : [{ ...item, itemId: null }];
    return [{ ...item, itemId: left.splice(at, 1)[0].id }];
  });
}
/** What tells whether the person changed it. */
export const draftContent = (items: readonly DraftItem[]) =>
  JSON.stringify(items.map(({ source, originId, name, measure, quantity, base }) => [source, originId, name, measureKey(measure), parseQuantity(quantity), base.kcal]));

/** The credits of what was saved and of what was just chosen. */
export const draftCredits = (saved: { attributions: FoodCredit[] } | null, items: readonly DraftItem[]): FoodCredit[] =>
  [...(saved?.attributions ?? []), ...items.flatMap(({ credits }) => credits)];

// ---- The day ---------------------------------------------------------------------------------------------------------------

export const mealOf = (day: DietDay, slot: MealSlot) => day.meals.find(({ meal }) => meal === slot)!;
/** It can still be answered: a meal with foods that nobody marked. */
export const isPending = ({ status, items }: DietMeal) => status === 'PENDING' && items.length > 0;
/** Where a food out of the plan goes: a meal with nothing, so that none of the planned ones changes unasked. */
export const freeSlot = (day: DietDay): MealSlot => day.meals.find(({ items }) => items.length === 0)?.meal ?? 'SUPPER';

/** The day as it will be once a change of a meal is saved. Only what was eaten counts. */
export function withMeal(day: DietDay, slot: MealSlot, change: (meal: DietMeal) => Partial<DietMeal>): DietDay {
  const meals = day.meals.map(meal => {
    if (meal.meal !== slot) return meal;
    const changed = { ...meal, ...change(meal) };
    return { ...changed, intake: sumIntake(changed.items) };
  });
  return { ...day, meals, intake: sumIntake(meals.flatMap(meal => (meal.status === 'EATEN' ? meal.items : []))) };
}
export const withQuantity = (item: DietItem, quantity: number): DietItem =>
  ({ ...item, quantity, nutrition: scaleNutrition(item.baseNutrition, quantity, itemMeasure(item).amount, item.baseAmount) });

const sameFood = (a: DietItem, b: DietItem) => a.source === b.source && a.originId === b.originId && a.name === b.name && a.portion === b.portion && a.unit === b.unit
  && JSON.stringify(a.baseNutrition) === JSON.stringify(b.baseNutrition);
const sameItem = (a: DietItem, b: DietItem) => sameFood(a, b) && a.quantity === b.quantity;
export const sameItems = (a: readonly DietItem[], b: readonly DietItem[]) => a.length === b.length && a.every((item, index) => sameItem(item, b[index]));
/**
 * The place of an item that was on screen; -1 when it is not there. Each change of its meal gives it another id: with the
 * same one, only the quantity on screen can differ, when it was not saved.
 */
export function placeOf(items: readonly DietItem[], item: DietItem, index: number): number {
  const known = items.findIndex(one => one.id === item.id && sameFood(one, item));
  if (known >= 0) return known;
  return items[index] && sameItem(items[index], item) ? index : items.findIndex(one => sameItem(one, item));
}
export const keepItem = ({ id }: DietItem): DietItemInput => ({ itemId: id });
const mark = (source: DietSource, originId: number | null, name: string, kcal: number, quantity: number, portion: string | null) =>
  (source === 'QUICK' ? [name, kcal] : [source, originId, quantity, source === 'SAVED_MEAL' ? null : portion]).join('|');
/** What a list of items is about, to compare what was sent with what the day has. */
export const markItems = (items: readonly DietItem[]) =>
  JSON.stringify(items.map(({ source, originId, name, nutrition, quantity, portion }) => mark(source, originId, name, nutrition.kcal, quantity, portion)));
export const markInputs = (inputs: readonly DietItemInput[], now: readonly DietItem[]) => JSON.stringify(inputs.map(input => {
  const kept = now.find(({ id }) => id === input.itemId);
  const quantity = input.quantity ?? kept?.quantity ?? 1;
  if (kept) return mark(kept.source, kept.originId, kept.name, withQuantity(kept, quantity).nutrition.kcal, quantity, kept.portion);
  return mark(input.source!, input.originId ?? null, input.name ?? SOURCES.QUICK, input.nutrition?.kcal ?? 0, quantity, input.portion ?? null);
}));
/** The same food again. One whose origin was deleted comes back as its own values, with its name. */
const again = ({ source, originId, name, quantity, portion, nutrition }: DietItem): DietItemInput => (source === 'QUICK' || originId === null
  ? { source: 'QUICK', name: name.slice(0, MAX_NAME), nutrition: nutritionInput(nutrition) }
  : { source, originId, quantity, ...(portion !== null && source !== 'SAVED_MEAL' && { portion }) });
/** What to send for the meal to have `wanted` again: what is still there is kept, with the values it recorded. */
export function restoreInputs(wanted: readonly DietItem[], now: readonly DietItem[]): DietItemInput[] {
  const left = [...now];
  return wanted.map(item => {
    const at = left.findIndex(one => sameFood(one, item));
    if (at < 0) return again(item);
    const [kept] = left.splice(at, 1);
    return { itemId: kept.id, ...(kept.quantity !== item.quantity && { quantity: item.quantity }) };
  });
}

// ---- Dates -----------------------------------------------------------------------------------------------------------------

const toText = (date: Date) => format(date, 'yyyy-MM-dd');
export const shiftDay = (date: string, days: number) => toText(addDays(parseLocalDate(date)!, days));
export const FIRST_DAY = '1900-01-01';
/** How far the API opens a day, to plan it. */
const DAYS_AHEAD = 366;
export const lastDay = (today: string) => shiftDay(today, DAYS_AHEAD);
/** The day of the address, or null when it is not one that opens. */
export function readDay(text: string, today: string): string | null {
  const date = /^\d{4}-\d{2}-\d{2}$/.test(text) ? parseLocalDate(text) : undefined;
  if (!date || toText(date) !== text || text < FIRST_DAY) return null;
  return differenceInCalendarDays(date, parseLocalDate(today)!) <= DAYS_AHEAD ? text : null;
}
/** "Hoje · Sex, 25 dez", or "Hoje, 25" where there is little room. Another year says so. */
export function dayLabel(date: string, today: string, short: boolean): string {
  const day = parseLocalDate(date)!;
  const year = date.slice(0, 4) === today.slice(0, 4) ? '' : " yy";
  if (short) return date === today ? `Hoje, ${format(day, 'd')}` : format(day, `d MMM${year}`, { locale: ptBR });
  const label = `${WEEKDAYS[(day.getDay() + 6) % 7].label}, ${format(day, `d MMM${year}`, { locale: ptBR })}`;
  return date === today ? `Hoje · ${label}` : label;
}
