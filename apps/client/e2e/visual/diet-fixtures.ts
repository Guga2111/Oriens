import type { Page } from "@playwright/test";
import type {
  CustomFood, CustomFoodInput, DietDay, DietItem, DietItemInput, Food, FoodCredit, FoodSearch, Intake, MealPlan, MealPlanInput, MealSlot, MealStatus, Nutrition,
  SavedMeal, SavedMealInput, SavedMealItem,
} from "../../src/types/health";
import { routeHealth, visualHealth } from "./health-fixtures";

const SLOTS: { meal: MealSlot; endsAt: string }[] = [
  { meal: "BREAKFAST", endsAt: "09:00" }, { meal: "LUNCH", endsAt: "14:00" }, { meal: "SNACK", endsAt: "17:30" }, { meal: "DINNER", endsAt: "21:30" }, { meal: "SUPPER", endsAt: "23:59" },
];
export const DIET_TODAY = "2026-12-25";
const YESTERDAY = "2026-12-24";

const values = (kcal: number, proteinG: number | null, carbsG: number | null, fatG: number | null, fiberG: number | null): Nutrition => ({ kcal, proteinG, carbsG, fatG, fiberG });
const food = (id: number, source: Food["source"], name: string, portion: [name: string, amount: number], nutrition: Nutrition, unit: Food["unit"] = "G", brand: string | null = null): Food => ({
  id, source, name, brand, barcode: null, unit, baseAmount: unit === "PORTION" ? 1 : 100, nutrition,
  portions: [{ name: portion[0], amount: portion[1], origin: source === "CUSTOM" ? "OWN" : source === "TACO" ? "ORIENS" : "OPEN_FOOD_FACTS" }],
});
const tapioca = food(1, "CUSTOM", "Tapioca com queijo coalho", ["1 unidade (140 g)", 1], values(339, 11.8, 47.9, 10.9, 0.6), "PORTION");
const cuscuz = food(2, "CUSTOM", "Cuscuz de milho cozido", ["1 fatia média (120 g)", 1], values(135.2, 2.6, 30.4, 0.8, 2.5), "PORTION");
const chicken = food(1, "TACO", "Peito de frango grelhado", ["1 filé médio", 150], values(159, 32, 0, 2.5, 0));
const rice = food(2, "TACO", "Arroz branco cozido", ["4 colheres de sopa", 100], values(128, 2.5, 28.1, 0.2, 1.6));
const beans = food(3, "TACO", "Feijão carioca cozido", ["1 concha média", 120], values(76, 4.8, 13.6, 0.5, 8.5));
const egg = food(4, "TACO", "Ovo de galinha mexido", ["2 unidades", 100], values(149, 10.8, 1.5, 11, 0));
const bread = food(5, "TACO", "Pão francês", ["1 unidade", 50], values(300, 8, 58.6, 3.1, 2.3));
const banana = food(6, "TACO", "Banana prata", ["1 unidade média", 70], values(98, 1.3, 26, 0.1, 2));
const oil = food(7, "TACO", "Azeite de oliva extravirgem", ["1 colher de sopa", 10], values(884, 0, 0, 100, 0));
const whey = food(1, "OPEN_FOOD_FACTS", "Whey Protein Concentrado Baunilha", ["1 porção", 30], values(400, 76.7, 10, 5, null), "G", "Growth");
const milk = food(2, "OPEN_FOOD_FACTS", "Leite desnatado", ["1 porção", 200], values(34, 3.2, 4.9, 0.2, null), "ML", "Piracanjuba");
export const visualFoods = [tapioca, cuscuz, chicken, rice, beans, egg, bread, banana, oil, whey, milk];

const credits: FoodCredit[] = [{
  source: "TACO", title: "Tabela Brasileira de Composição de Alimentos (TACO), 4ª edição revisada e ampliada, 2011", author: "NEPA – UNICAMP",
  url: "https://nepa.unicamp.br/publicacoes/tabela-taco-excel/", license: "Reprodução permitida com citação da fonte", licenseUrl: "https://nepa.unicamp.br/publicacoes/tabela-taco-pdf/",
  changes: "Alimentos sem calorias ou macros publicados ficaram de fora. As porções não vêm da TACO.",
}, {
  source: "OPEN_FOOD_FACTS", title: "Open Food Facts", author: "Colaboradores do Open Food Facts", url: "https://openfoodfacts.org", license: "Open Database License (ODbL) 1.0",
  licenseUrl: "https://opendatacommons.org/licenses/odbl/1-0/",
  changes: "Contém dados do Open Food Facts, disponíveis sob a Open Database License. Só produtos do Brasil com calorias e macros, com valores arredondados.",
}];

const round = (value: number) => Math.round(value * 10 + 1e-6) / 10;
const KEYS = ["kcal", "proteinG", "carbsG", "fatG", "fiberG"] as const;
const mapValues = (from: Nutrition, change: (value: number) => number) => Object.fromEntries(KEYS.map((key) => [key, from[key] === null ? null : change(from[key]!)])) as unknown as Nutrition;
const MISSING = [["PROTEIN", "proteinG"], ["CARBS", "carbsG"], ["FAT", "fatG"], ["FIBER", "fiberG"]] as const;
const missingOf = (nutrition: Nutrition) => MISSING.filter(([, key]) => nutrition[key] === null).map(([nutrient]) => nutrient);
const sum = (parts: { nutrition: Nutrition; missing: Intake["missing"] }[]): Intake => ({
  nutrition: parts.length === 0 ? null : Object.fromEntries(KEYS.map((key) => {
    const known = parts.map(({ nutrition }) => nutrition[key]).filter((value) => value !== null);
    return [key, known.length ? round(known.reduce((total, value) => total + value, 0)) : null];
  })) as unknown as Nutrition,
  missing: MISSING.map(([nutrient]) => nutrient).filter((nutrient) => parts.some(({ missing }) => missing.includes(nutrient))),
});
const creditsOf = (sources: string[]) => credits.filter(({ source }) => sources.includes(source));

let nextId = 100;
type Kept = DietItem & { credits: string[] };
const withQuantity = (item: Kept, quantity: number): Kept =>
  ({ ...item, quantity, nutrition: mapValues(item.baseNutrition, (value) => round((value * quantity * (item.portionAmount ?? 1)) / item.baseAmount)) });
const ofFood = (from: Food, quantity: number, portion: string | null): Kept => withQuantity({
  id: nextId++, source: from.source, originId: from.id, name: from.name, brand: from.brand, unit: from.unit, quantity, portion,
  portionAmount: portion === null ? null : from.portions.find(({ name }) => name === portion)!.amount, nutrition: from.nutrition, missing: missingOf(from.nutrition),
  baseAmount: from.baseAmount, baseNutrition: from.nutrition, photo: null, credits: [from.source],
}, quantity);
const portion = (from: Food, quantity = 1) => ofFood(from, quantity, from.portions[0].name);
const quick = (name: string, nutrition: Nutrition): Kept => ({
  id: nextId++, source: "QUICK", originId: null, name, brand: null, unit: "PORTION", quantity: 1, portion: null, portionAmount: null, nutrition, missing: missingOf(nutrition),
  baseAmount: 1, baseNutrition: nutrition, photo: null, credits: [],
});
const ofMeal = (meal: SavedMeal, quantity: number): Kept => withQuantity({
  id: nextId++, source: "SAVED_MEAL", originId: meal.id, name: meal.name, brand: null, unit: "PORTION", quantity, portion: null, portionAmount: null, nutrition: meal.nutrition,
  missing: meal.missing, baseAmount: 1, baseNutrition: meal.nutrition, photo: meal.photo, credits: meal.attributions.map(({ source }) => source),
}, quantity);

const savedItem = (from: Food, quantity: number, name: string | null, id = nextId++): SavedMealItem => {
  const { nutrition, portionAmount } = ofFood(from, quantity, name);
  return { id, source: from.source, foodId: from.id, name: from.name, brand: from.brand, unit: from.unit, quantity, portion: name, portionAmount, nutrition, baseAmount: from.baseAmount, baseNutrition: from.nutrition, portions: from.portions };
};
const savedMeal = (id: number, name: string, items: SavedMealItem[], photo: SavedMeal["photo"] = null, version = 0): SavedMeal => {
  const total = sum(items.map(({ nutrition }) => ({ nutrition, missing: missingOf(nutrition) })));
  return { id, version, name, photo, nutrition: total.nutrition!, missing: total.missing, items, attributions: creditsOf(items.map(({ source }) => source)) };
};
const usual = (from: Food, quantity = 1) => savedItem(from, quantity, from.portions[0].name);
export const visualMeals = (): SavedMeal[] => [
  savedMeal(1, "PF Clássico", [usual(chicken), usual(rice, 1.5), usual(beans), usual(oil)]),
  savedMeal(2, "Café Nordestino", [usual(cuscuz), usual(egg), usual(milk, 0.75)]),
  savedMeal(3, "Shake Pós-Treino", [usual(whey), usual(banana), usual(milk)]),
];

type PlanRecord = { id: number; version: number; name: string; weekdays: number[]; meals: Record<MealSlot, Kept[]> };
const planRecord = (id: number, name: string, weekdays: number[], meals: Partial<Record<MealSlot, Kept[]>>): PlanRecord =>
  ({ id, version: 0, name, weekdays, meals: { BREAKFAST: [], LUNCH: [], SNACK: [], DINNER: [], SUPPER: [], ...meals } });
const visualPlans = (): PlanRecord[] => [
  planRecord(1, "Dia de treino", [1, 2, 4, 5], {
    BREAKFAST: [portion(cuscuz), portion(egg), portion(milk)], LUNCH: [ofFood(chicken, 180, null), ofFood(rice, 150, null), portion(beans), portion(oil)],
    SNACK: [portion(whey), portion(banana), portion(tapioca)], DINNER: [portion(chicken), portion(rice), portion(beans), portion(oil)],
  }),
  planRecord(2, "Descanso", [3], { BREAKFAST: [portion(bread), portion(egg)], LUNCH: [portion(chicken), portion(rice), portion(beans)], SNACK: [portion(whey), portion(banana)], DINNER: [portion(tapioca), portion(milk)] }),
  planRecord(3, "Fim de semana", [6, 7], { BREAKFAST: [portion(tapioca), portion(milk)], LUNCH: [portion(chicken), portion(rice), portion(beans), portion(oil)], SNACK: [portion(banana)], DINNER: [portion(bread), portion(egg)] }),
];

/** `items` is null while the meal follows the plan. */
type MealRecord = { version: number; status: MealStatus; adjusted: boolean; items: Kept[] | null };
type DayRecord = { plan: number | null | undefined; meals: Record<MealSlot, MealRecord>; water: { id: number; amountMl: number; loggedAt: string }[] };
const meals = (change: (slot: MealSlot) => Partial<MealRecord>) =>
  Object.fromEntries(SLOTS.map(({ meal }) => [meal, { version: 0, status: "PENDING", adjusted: false, items: null, ...change(meal) }])) as DayRecord["meals"];
const water = (...amounts: number[]): DayRecord["water"] => amounts.map((amountMl) => ({ id: nextId++, amountMl, loggedAt: "2026-12-25T12:00:00Z" }));
const visualDays = (plans: PlanRecord[], saved: SavedMeal[]): Record<string, DayRecord> => {
  const eaten: Partial<Record<MealSlot, Kept[]>> = {
    BREAKFAST: [portion(bread), portion(egg, 1.5)], LUNCH: [ofMeal(saved[0], 1)], SNACK: [ofMeal(saved[2], 1)], DINNER: [quick("Ceia de Natal", values(1140, 56, 128, 44, 7))],
  };
  return {
    [DIET_TODAY]: { plan: undefined, water: water(500, 500, 250, 500), meals: meals((slot) => (slot === "BREAKFAST" || slot === "LUNCH" ? { version: 1, status: "EATEN", items: plans[0].meals[slot] } : {})) },
    [YESTERDAY]: { plan: undefined, water: water(2750), meals: meals((slot) => (eaten[slot] ? { version: 2, status: "EATEN", adjusted: true, items: eaten[slot] } : {})) },
  };
};

export interface DietOptions {
  plans?: PlanRecord[];
  saved?: SavedMeal[];
  days?: Record<string, DayRecord>;
  foods?: Food[];
  goal?: DietDay["goal"];
  /** Open Food Facts does not answer. */
  partial?: boolean;
}
type Answer = { status: number; body: unknown };
const problem = (status: number, code: string, detail?: string): Answer => ({ status, body: { code, detail, errors: [] } });
const ok = (body: unknown, status = 200): Answer => ({ status, body });
const conflict = () => problem(409, "VERSION_CONFLICT", "Os dados mudaram.");
const weekdayOf = (date: string) => new Date(`${date}T12:00:00Z`).getUTCDay() || 7;

/** A new account: no plan, no food of its own and nothing recorded. */
export const blankDiet = (): DietOptions => ({ plans: [], saved: [], days: {}, goal: null, foods: visualFoods.filter(({ source }) => source !== "CUSTOM") });

/** What the API answers about the diet, with its rules of versions, answers and copies, small enough for a screen. */
export function fakeDiet({ plans = visualPlans(), saved = visualMeals(), days = visualDays(plans, saved), foods = [...visualFoods], goal = visualHealth.days[6].goal, partial = false }: DietOptions = {}) {
  const customVersions = new Map<number, number>();
  const repeated = new Map<string, Answer>();
  const dayOf = (date: string): DayRecord => (days[date] ??= { plan: undefined, water: [], meals: meals(() => ({})) });
  const planOf = (date: string, day: DayRecord) => plans.find(({ id, weekdays }) => (day.plan === undefined ? weekdays.includes(weekdayOf(date)) : id === day.plan)) ?? null;
  const shown = (date: string, slot: MealSlot) => { const day = dayOf(date); return day.meals[slot].items ?? planOf(date, day)?.meals[slot] ?? []; };
  const bare = (items: Kept[]): DietItem[] => items.map(({ credits: _credits, ...item }) => item);
  const dayView = (date: string): DietDay => {
    const day = dayOf(date);
    const plan = planOf(date, day);
    const list = SLOTS.map(({ meal, endsAt }) => ({ meal, endsAt, items: shown(date, meal), version: day.meals[meal].version, status: day.meals[meal].status, adjusted: day.meals[meal].adjusted }));
    return structuredClone({
      date, version: list.reduce((total, { version }) => total + version, 0), plan: plan && { id: plan.id, name: plan.name, chosen: day.plan !== undefined }, goal,
      intake: sum(list.flatMap(({ status, items }) => (status === "EATEN" ? items : []))),
      meals: list.map(({ items, ...meal }) => ({ ...meal, intake: sum(items), items: bare(items) })),
      water: { totalMl: day.water.length ? day.water.reduce((total, { amountMl }) => total + amountMl, 0) : null, logs: day.water },
      attributions: creditsOf(list.flatMap(({ items }) => items.flatMap((item) => item.credits))),
    }) as DietDay;
  };
  const planView = ({ id, version, name, weekdays, meals: list }: PlanRecord): MealPlan => structuredClone({
    id, version, name, weekdays, intake: sum(SLOTS.flatMap(({ meal }) => list[meal])),
    meals: SLOTS.map(({ meal, endsAt }) => ({ meal, endsAt, intake: sum(list[meal]), items: bare(list[meal]) })), attributions: creditsOf(SLOTS.flatMap(({ meal }) => list[meal].flatMap((item) => item.credits))),
  }) as MealPlan;
  const foodOf = (source: string, id: number) => foods.find((one) => one.source === source && one.id === id);
  const resolve = (inputs: DietItemInput[], current: Kept[]): Kept[] => inputs.map((input) => {
    if (input.itemId) {
      const kept = current.find(({ id }) => id === input.itemId);
      if (!kept) throw problem(404, "NOT_FOUND", "Este item não está mais na refeição. Recarregue antes de salvar.");
      return { ...withQuantity(kept, input.quantity ?? kept.quantity), id: nextId++ };
    }
    if (input.source === "QUICK") return quick(input.name ?? "Lançamento rápido", { ...values(0, null, null, null, null), ...input.nutrition } as Nutrition);
    if (input.source === "SAVED_MEAL") {
      const meal = saved.find(({ id }) => id === input.originId);
      if (!meal) throw problem(404, "NOT_FOUND", "Refeição não encontrada.");
      return ofMeal(meal, input.quantity!);
    }
    const from = foodOf(input.source!, input.originId!);
    if (!from) throw problem(404, "NOT_FOUND", "Alimento não encontrado.");
    return ofFood(from, input.quantity!, input.portion ?? null);
  });
  const put = (date: string, slot: MealSlot, next: Partial<MealRecord>) => { const day = dayOf(date); day.meals[slot] = { ...day.meals[slot], ...next, version: day.meals[slot].version + 1 }; };
  const change = (date: string, slot: MealSlot, items: Kept[]) => {
    const { status } = dayOf(date).meals[slot];
    const ate = status === "SKIPPED" || shown(date, slot).length === 0;
    put(date, slot, { items, adjusted: true, status: items.length === 0 ? "SKIPPED" : ate ? "EATEN" : status });
  };

  const inDay = (method: string, date: string, rest: string, body: unknown, version: number): Answer => {
    if (method === "GET") return ok(dayView(date));
    const day = dayOf(date);
    if (rest === "/plan") {
      if (version !== dayView(date).version) return conflict();
      const { planId } = body as { planId: number | null };
      const weekday = plans.find(({ weekdays }) => weekdays.includes(weekdayOf(date)))?.id ?? null;
      day.plan = planId === weekday ? undefined : planId;
      SLOTS.forEach(({ meal }) => put(date, meal, day.meals[meal].status === "PENDING" ? { items: null, adjusted: false } : {}));
      return ok(dayView(date));
    }
    if (rest === "/water") {
      const log = { id: nextId++, amountMl: (body as { amountMl: number }).amountMl, loggedAt: "2026-12-25T15:00:00Z" };
      day.water = [...day.water, log];
      return ok(log, 201);
    }
    const [, , slot, action] = rest.split("/") as [string, string, MealSlot, string | undefined];
    const meal = day.meals[slot];
    if (action === "items") { change(date, slot, [...(meal.status === "SKIPPED" ? [] : shown(date, slot)), ...resolve([body as DietItemInput], [])]); return ok(dayView(date), 201); }
    if (action === "status") {
      const { status } = body as { status: MealStatus };
      if (status === meal.status) return ok(dayView(date));
      if (version !== meal.version) return conflict();
      const back = status === "PENDING" && !(meal.adjusted && meal.items?.length);
      put(date, slot, back ? { status, items: null, adjusted: false } : { status, items: shown(date, slot) });
      return ok(dayView(date));
    }
    if (version !== meal.version) return conflict();
    change(date, slot, resolve((body as { items: DietItemInput[] }).items, shown(date, slot)));
    return ok(dayView(date));
  };
  const inPlans = (method: string, id: number | null, body: unknown, version: number): Answer => {
    if (method === "GET") return ok(plans.map(planView));
    const known = plans.find((plan) => plan.id === id);
    if (id !== null && !known) return problem(404, "NOT_FOUND", "Cardápio não encontrado.");
    if (known && known.version !== version) return conflict();
    if (method === "DELETE") { plans = plans.filter((plan) => plan !== known); return ok(null, 204); }
    const input = body as MealPlanInput;
    const next = planRecord(known?.id ?? nextId++, input.name, input.weekdays ?? [], Object.fromEntries((input.meals ?? []).map(({ meal, items }) => [meal, resolve(items, known?.meals[meal] ?? [])])));
    next.version = known ? known.version + 1 : 0;
    plans = [...plans.map((plan) => (plan === known ? next : plan.weekdays.some((day) => next.weekdays.includes(day)) ? { ...plan, version: plan.version + 1, weekdays: plan.weekdays.filter((day) => !next.weekdays.includes(day)) } : plan)), ...(known ? [] : [next])];
    return ok(planView(next), known ? 200 : 201);
  };
  const inMeals = (method: string, id: number | null, photo: boolean, body: unknown, version: number): Answer => {
    const known = saved.find((meal) => meal.id === id);
    if (method === "GET" && id === null) return ok({ content: saved, number: 0, size: 100, totalElements: saved.length, totalPages: 1, last: true });
    if (id !== null && !known) return problem(404, "NOT_FOUND", "Refeição não encontrada.");
    if (method === "GET") return ok(known);
    if (known && known.version !== version) return conflict();
    if (method === "DELETE" && !photo) { saved = saved.filter((meal) => meal !== known); return ok(null, 204); }
    const input = body as SavedMealInput;
    const next = photo ? { ...known!, version: known!.version + 1, photo: method === "DELETE" ? null : { url: `/health/meals/photos/content/${nextId++}?signature=visual`, contentType: "image/jpeg", expiresAt: "2026-12-25T15:05:00Z" } }
      : savedMeal(known?.id ?? nextId++, input.name, input.items.map(({ source, foodId, quantity, portion: name }) => savedItem(foodOf(source, foodId)!, quantity, name ?? null)), known?.photo ?? null, known ? known.version + 1 : 0);
    saved = known ? saved.map((meal) => (meal === known ? next : meal)) : [...saved, next];
    return ok(next, known ? 200 : 201);
  };
  const ownFood = (from: Food): CustomFood => ({ id: from.id, version: customVersions.get(from.id) ?? 0, name: from.name, portion: from.portions[0].name, nutrition: from.nutrition });
  const inFoods = (method: string, id: number | null, body: unknown, version: number): Answer => {
    const known = id === null ? undefined : foodOf("CUSTOM", id);
    if (id !== null && !known) return problem(404, "NOT_FOUND", "Alimento não encontrado.");
    if (method === "GET") return ok(ownFood(known!));
    if (known && ownFood(known).version !== version) return conflict();
    if (method === "DELETE") {
      if (saved.some(({ items }) => items.some(({ source, foodId }) => source === "CUSTOM" && foodId === id))) return problem(422, "FOOD_IN_USE", "Este alimento está em uma refeição salva. Tire-o dela antes de excluir.");
      foods = foods.filter((one) => one !== known);
      return ok(null, 204);
    }
    const input = body as CustomFoodInput;
    const next = food(known?.id ?? nextId++, "CUSTOM", input.name, [input.portion, 1], { ...values(0, null, null, null, null), ...input.nutrition } as Nutrition, "PORTION");
    customVersions.set(next.id, known ? version + 1 : 0);
    foods = known ? foods.map((one) => (one === known ? next : one)) : [next, ...foods];
    return ok(ownFood(next), known ? 200 : 201);
  };
  const plain = (text: string) => text.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
  const search = (params: URLSearchParams): FoodSearch => {
    const text = plain(params.get("q") ?? "");
    const external = params.get("external") === "true";
    const found = foods.filter(({ name }) => plain(name).includes(text));
    return {
      meals: saved.filter(({ name }) => plain(name).includes(text)), foods: found, partial: external && partial,
      notice: external && partial ? "O Open Food Facts não respondeu. Mostrando o que já está no Oriens." : null, attributions: creditsOf(found.map(({ source }) => source)),
    };
  };
  const route = (method: string, path: string, params: URLSearchParams, body: unknown, version: number): Answer | undefined => {
    const day = /^\/diet\/days\/(\d{4}-\d{2}-\d{2})(.*)$/.exec(path);
    if (day) return inDay(method, day[1], day[2], body, version);
    const drop = /^\/diet\/water\/(\d+)$/.exec(path);
    if (drop) { Object.values(days).forEach((one) => { one.water = one.water.filter(({ id }) => id !== Number(drop[1])); }); return ok(null, 204); }
    const plan = /^\/diet\/plans(?:\/(\d+))?$/.exec(path);
    if (plan) return inPlans(method, plan[1] ? Number(plan[1]) : null, body, version);
    const meal = /^\/meals(?:\/(\d+)(\/photo)?)?$/.exec(path);
    if (meal) return inMeals(method, meal[1] ? Number(meal[1]) : null, Boolean(meal[2]), body, version);
    if (path === "/foods") return ok(search(params));
    if (path === "/foods/recent") return ok({ meals: saved.slice(0, 1), foods: foods.slice(0, 9), attributions: creditsOf(foods.map(({ source }) => source)) });
    const own = /^\/foods\/custom(?:\/(\d+))?$/.exec(path);
    return own ? inFoods(method, own[1] ? Number(own[1]) : null, body, version) : undefined;
  };

  return {
    day: dayView,
    get plans() { return plans.map(planView); },
    get saved() { return saved; },
    get foods() { return foods; },
    set foods(next: Food[]) { foods = next; },
    /** `path` comes after `/health`; undefined for what is not about the diet. A key already seen repeats its answer. */
    answer(method: string, path: string, params: URLSearchParams, body: unknown, version: number, key?: string): Answer | undefined {
      const known = key && repeated.get(key);
      if (known) return known;
      try {
        const answer = route(method, path, params, body, version);
        if (key && answer && answer.status < 300) repeated.set(key, answer);
        return answer;
      } catch (refusal) {
        return refusal as Answer;
      }
    },
  };
}
export type FakeDiet = ReturnType<typeof fakeDiet>;

interface RouteOptions extends DietOptions {
  /** Every request about the diet waits for ever. */
  hold?: boolean;
  /** Every request about the diet loses the connection. */
  fail?: boolean;
}

/** Saúde with its diet. Give the answer `drop = true` to lose the next changes, as in a tunnel. */
export async function routeDiet(page: Page, { hold = false, fail = false, ...options }: RouteOptions = {}) {
  await routeHealth(page);
  const api = fakeDiet(options);
  const network = { drop: false, api };
  await page.route("**/visual-api/health/**", async (route) => {
    const request = route.request();
    const url = new URL(request.url());
    const path = url.pathname.replace("/visual-api/health", "");
    if (!/^\/(diet|foods|meals)(\/|$)/.test(path)) return route.fallback();
    if (hold) return;
    if (fail || (network.drop && request.method() !== "GET")) return route.abort("connectionfailed");
    const headers = request.headers();
    const multipart = headers["content-type"]?.startsWith("multipart/");
    const answer = api.answer(request.method(), path, url.searchParams, multipart ? null : request.postDataJSON(), Number(headers["if-match"]?.replaceAll('"', "") ?? 0), headers["idempotency-key"]);
    return answer ? route.fulfill({ status: answer.status, json: answer.body ?? undefined }) : route.fallback();
  });
  return network;
}
