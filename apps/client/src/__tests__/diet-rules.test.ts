import { describe, expect, it } from 'vitest';
import {
  MEALS, choiceInput, dayLabel, draftInput, draftIntake, draftNutrition, draftOfChoice, draftOfItem, draftOfSavedItem, foodChoice, freeSlot, isReady, itemMeasure, markInputs,
  markItems, mealChoice, mealOf, parseNutrient, parseQuantity, placeOf, quantityLabel, readDay, readNutrition, relink, restoreInputs, scaleNutrition, scaleValue, sumIntake,
  withMeal, withQuantity,
} from '@/lib/diet';
import type { Nutrition } from '@/types/health';
import { DIET_TODAY, fakeDiet, visualFoods, visualMeals } from '../../e2e/visual/diet-fixtures';

const only = (kcal: number, proteinG: number | null = null): Nutrition => ({ kcal, proteinG, carbsG: null, fatG: null, fiberG: null });
const [tapioca, , chicken, , beans] = visualFoods;

describe('conta da prévia', () => {
  it('arredonda a metade exata para cima, como o HALF_UP da API', () => {
    // Each one is an exact half in decimal that binary numbers put just below it.
    expect(scaleValue(0.5, 0.1, 1, 1)).toBe(0.1);
    expect(scaleValue(1.5, 0.7, 1, 1)).toBe(1.1);
    expect(scaleValue(2.5, 1.02, 1, 1)).toBe(2.6);
    expect(scaleValue(4.1, 150, 1, 100)).toBe(6.2);
    expect(scaleValue(8.3, 0.5, 1, 1)).toBe(4.2);
    expect(scaleValue(1.1, 1.5, 1, 1)).toBe(1.7);
    expect(scaleValue(114.5, 0.1, 1, 1)).toBe(11.5);
  });

  it('bate com a conta decimal exata em todo o intervalo de quantidades de tela', () => {
    for (const value of [0.1, 1.3, 7.7, 128, 884, 9999.9]) for (const portion of [1, 2.5, 30, 133.33]) for (const base of [1, 100]) {
      for (let cents = 1; cents <= 400; cents += 7) {
        const tenThousandths = BigInt(Math.round(value * 10)) * BigInt(cents) * BigInt(Math.round(portion * 100));
        const divisor = BigInt(10_000) * BigInt(base);
        const whole = tenThousandths / divisor;
        const expected = Number(whole + (BigInt(2) * (tenThousandths % divisor) >= divisor ? BigInt(1) : BigInt(0))) / 10;
        expect(scaleValue(value, cents / 100, portion, base)).toBe(expected);
      }
    }
  });

  it('parte sempre da base e mantém desconhecido o que a fonte não informa', () => {
    expect(scaleNutrition({ kcal: 159, proteinG: 32, carbsG: null, fatG: 2.5, fiberG: 0 }, 1.5, 150, 100)).toEqual({ kcal: 357.8, proteinG: 72, carbsG: null, fatG: 5.6, fiberG: 0 });
    const item = mealOf(fakeDiet().day(DIET_TODAY), 'LUNCH').items[0];
    const back = withQuantity(withQuantity(item, 0.01), item.quantity);
    expect(back.nutrition).toEqual(item.nutrition);
  });

  it('soma o que é conhecido, diz o que falta e não troca vazio por zero', () => {
    expect(sumIntake([])).toEqual({ nutrition: null, missing: [] });
    expect(sumIntake([{ nutrition: only(100.1, 10.2) }, { nutrition: only(50.2) }])).toEqual({
      nutrition: { kcal: 150.3, proteinG: 10.2, carbsG: null, fatG: null, fiberG: null }, missing: ['PROTEIN', 'CARBS', 'FAT', 'FIBER'],
    });
  });

  it('lê números digitados à brasileira e recusa o que não conta', () => {
    expect([parseQuantity('1,5'), parseQuantity('0'), parseQuantity('-1'), parseQuantity('abc'), parseQuantity(''), parseQuantity('10000')]).toEqual([1.5, null, null, null, null, null]);
    expect([parseNutrient(''), parseNutrient('0'), parseNutrient('12,34'), parseNutrient('x'), parseNutrient('10000')]).toEqual([null, 0, 12.3, undefined, undefined]);
    expect(readNutrition({ kcal: '300', proteinG: '', carbsG: '0', fatG: '' })).toEqual({ kcal: 300, carbsG: 0 });
    expect(readNutrition({ kcal: '', proteinG: '1', carbsG: '', fatG: '' })).toBeNull();
  });
});

describe('porções', () => {
  it('oferece a porção caseira primeiro e a unidade do alimento depois; o próprio só tem a dele', () => {
    expect(foodChoice(chicken).measures.map(({ label }) => label)).toEqual(['1 filé médio (150 g)', 'gramas']);
    expect(foodChoice(tapioca).measures.map(({ label }) => label)).toEqual(['1 unidade (140 g)']);
    const choice = foodChoice(chicken);
    expect(choiceInput(choice, 2, choice.measures[0])).toEqual({ source: 'TACO', originId: 1, quantity: 2, portion: '1 filé médio' });
    expect(choiceInput(choice, 180, choice.measures[1])).toEqual({ source: 'TACO', originId: 1, quantity: 180 });
    expect(choiceInput(mealChoice(visualMeals()[0]), 1, mealChoice(visualMeals()[0]).measures[0])).toEqual({ source: 'SAVED_MEAL', originId: 1, quantity: 1 });
  });

  it('descreve a quantidade como a pessoa a conta', () => {
    const base = { source: 'TACO', unit: 'G', portion: null, portionAmount: null } as const;
    expect(quantityLabel({ ...base, quantity: 150 })).toBe('150 g');
    expect(quantityLabel({ ...base, portion: '1 concha média', portionAmount: 120, quantity: 1 })).toBe('1 concha média (120 g)');
    expect(quantityLabel({ ...base, portion: '1 concha média', portionAmount: 120, quantity: 1.5 })).toBe('1,5× 1 concha média (120 g)');
    expect(quantityLabel({ source: 'SAVED_MEAL', unit: 'PORTION', portion: null, portionAmount: null, quantity: 1 })).toBe('1 refeição');
  });

  it('trocar a porção de um item salvo recalcula da base', () => {
    const draft = draftOfSavedItem(visualMeals()[0].items[2]);
    expect(draftNutrition(draft)).toEqual({ kcal: 91.2, proteinG: 5.8, carbsG: 16.3, fatG: 0.6, fiberG: 10.2 });
    expect(draftNutrition({ ...draft, measure: draft.measures[1], quantity: '50' })).toEqual({ kcal: 38, proteinG: 2.4, carbsG: 6.8, fatG: 0.3, fiberG: 4.3 });
  });

  it('porção salva que não existe mais: avisa, guarda a quantidade e não escolhe outra sozinha', () => {
    const [item] = visualMeals()[0].items;
    const renamed = { ...item, quantity: 2, portions: [{ name: '1 filé grande', amount: 200, origin: 'ORIENS' as const }] };
    const draft = draftOfSavedItem(renamed);
    expect(draft).toMatchObject({ gone: true, quantity: '2', measure: { portion: '1 filé médio' } });
    expect(draft.measures.map(({ portion }) => portion)).toEqual(['1 filé grande', null]);
    expect(isReady([draft])).toBe(false);
    // The same name with another weight is another portion.
    expect(draftOfSavedItem({ ...item, portions: [{ name: item.portion!, amount: 120, origin: 'ORIENS' }] }).gone).toBe(true);
    expect(draftOfSavedItem(item).gone).toBe(false);
  });
});

describe('itens de um dia', () => {
  const day = () => fakeDiet().day(DIET_TODAY);

  it('acha o item pelo conteúdo depois que a refeição muda de ids', () => {
    const { items } = mealOf(day(), 'LUNCH');
    const again = items.map(item => ({ ...item, id: item.id + 1000 }));
    expect(placeOf(items, items[2], 2)).toBe(2);
    expect(placeOf(again, items[2], 2)).toBe(2);
    expect(placeOf(again.slice(1), items[2], 2)).toBe(1);
    expect(placeOf(again.slice(0, 2), items[2], 2)).toBe(-1);
    // A second line of the same food, with the old id now in another item.
    expect(placeOf([{ ...again[1], id: items[2].id }, again[2]], items[2], 1)).toBe(1);
  });

  it('desfazer mantém o que ficou, devolve a quantidade e recria o que saiu', () => {
    const { items } = mealOf(day(), 'LUNCH');
    const now = [{ ...items[0], id: 900, quantity: 90 }, { ...items[3], id: 901 }];
    expect(restoreInputs(items, now)).toEqual([
      { itemId: 900, quantity: 180 }, { source: 'TACO', originId: 2, quantity: 150 }, { source: 'TACO', originId: 3, quantity: 1, portion: '1 concha média' }, { itemId: 901 },
    ]);
    expect(restoreInputs([{ ...items[0], originId: null }], [])).toEqual([{ source: 'QUICK', name: items[0].name, nutrition: items[0].nutrition }]);
  });

  it('reconhece no dia relido o que foi enviado', () => {
    const { items } = mealOf(day(), 'LUNCH');
    const inputs = [{ itemId: items[0].id, quantity: 90 }, { itemId: items[1].id }, { source: 'QUICK' as const, nutrition: { kcal: 200 } }];
    const quick = { ...items[0], source: 'QUICK' as const, originId: null, name: 'Lançamento rápido', nutrition: only(200), quantity: 1, portion: null };
    expect(markInputs(inputs, items)).toBe(markItems([withQuantity(items[0], 90), items[1], quick]));
    expect(markInputs(inputs, items)).not.toBe(markItems(items));
  });

  it('só o que foi marcado conta no total do dia', () => {
    const start = day();
    const marked = withMeal(start, 'SNACK', () => ({ status: 'EATEN' }));
    expect(marked.intake.nutrition!.kcal).toBeCloseTo(start.intake.nutrition!.kcal + mealOf(start, 'SNACK').intake.nutrition!.kcal, 5);
    expect(withMeal(marked, 'SNACK', () => ({ status: 'PENDING' })).intake).toEqual(start.intake);
    expect(freeSlot(start)).toBe('SUPPER');
    expect(MEALS).toHaveLength(5);
  });
});

describe('itens de um cardápio', () => {
  const plan = fakeDiet().plans[0];
  const lunch = plan.meals.find(({ meal }) => meal === 'LUNCH')!.items;

  it('o que fica vai pelo id, o que entra vai pela origem', () => {
    const drafts = [...lunch.map(draftOfItem), draftOfChoice(foodChoice(beans))];
    expect(drafts.map(draftInput)).toEqual([
      ...lunch.map(({ id, quantity }) => ({ itemId: id, quantity })), { source: 'TACO', originId: 3, quantity: 1, portion: '1 concha média' },
    ]);
    expect(draftIntake(lunch.map(draftOfItem)).nutrition).toEqual(plan.meals.find(({ meal }) => meal === 'LUNCH')!.intake.nutrition);
    expect(itemMeasure(lunch[0])).toMatchObject({ portion: null, step: 10 });
  });

  it('sobre outra versão, liga cada item ao novo id, escolhe de novo o que sumiu e larga o que perdeu a origem', () => {
    const drafts = lunch.map(draftOfItem);
    drafts[3] = { ...drafts[3], originId: null };
    const latest = [{ ...lunch[2], id: 800 }, { ...lunch[0], id: 801, quantity: 10 }];
    expect(relink(drafts, latest).map(draftInput)).toEqual([{ itemId: 801, quantity: 180 }, { source: 'TACO', originId: 2, quantity: 150 }, { itemId: 800, quantity: 1 }]);
  });
});

describe('datas', () => {
  it('abre de 1900 a um ano daqui e recusa o que não é um dia', () => {
    expect(readDay('2026-12-24', DIET_TODAY)).toBe('2026-12-24');
    expect(readDay('2027-12-26', DIET_TODAY)).toBe('2027-12-26');
    for (const wrong of ['2027-12-27', '1899-12-31', '2026-02-30', '2026-2-3', 'ontem', '']) expect(readDay(wrong, DIET_TODAY)).toBeNull();
  });

  it('diz que dia é, e o ano quando é outro', () => {
    expect([dayLabel(DIET_TODAY, DIET_TODAY, false), dayLabel(DIET_TODAY, DIET_TODAY, true)]).toEqual(['Hoje · Sex, 25 dez', 'Hoje, 25']);
    expect([dayLabel('2026-12-24', DIET_TODAY, false), dayLabel('2027-01-02', DIET_TODAY, true)]).toEqual(['Qui, 24 dez', '2 jan 27']);
  });
});
