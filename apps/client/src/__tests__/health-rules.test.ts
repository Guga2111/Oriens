import { describe, expect, it } from 'vitest';
import { groupOutline } from '@/components/health/body/outline';
import { BODY_BACK } from '@/components/health/body/body-back';
import { BODY_FRONT } from '@/components/health/body/body-front';
import {
  MUSCLES, clampKg, compareWeights, dayGoals, describeDay, formatLiters, hoursToRecover, missingNote, niceTicks, parseKg, weekday, workoutToday,
} from '@/lib/health';
import { EMPTY_DRAFT, ageOn, draftPace, paceOptions, profileInput, refusedFields, stepErrors, type ProfileDraft } from '@/lib/health-profile';
import { blankHealth, restHealth, visualHealth } from '../../e2e/visual/health-fixtures';

const [saturday, sunday, monday] = visualHealth.days;
const today = visualHealth.days[6];
const finished = monday.workouts[0];
const next = visualHealth.nextWorkout!;

describe('treino de hoje', () => {
  const of = (rest: Partial<typeof visualHealth>) => workoutToday({ ...visualHealth, ...rest });
  const idle = [...visualHealth.days.slice(0, 6), { ...today, workouts: [] }];

  it('mostra a sessão aberta, mesmo a que começou ontem, antes de qualquer outra', () => {
    expect(of({})).toMatchObject({ state: 'LIVE', workout: { name: 'Pull B · Costas e Bíceps' } });
    const live = { ...finished, name: 'Virou a noite', status: 'IN_PROGRESS' as const };
    const days = [...visualHealth.days.slice(0, 5), { ...visualHealth.days[5], workouts: [live] }, { ...today, workouts: [finished] }];
    expect(of({ days })).toMatchObject({ state: 'LIVE', workout: { name: 'Virou a noite' } });
  });

  it('mostra o último feito hoje, o previsto para hoje, o da rotação e o próximo no descanso', () => {
    expect(of({ days: [...visualHealth.days.slice(0, 6), { ...today, workouts: [finished] }] })).toEqual({ state: 'DONE', workout: finished });
    expect(of({ days: idle, nextWorkout: { ...next, day: visualHealth.date } }).state).toBe('PLANNED');
    expect(of({ days: idle, nextWorkout: { ...next, day: null } }).state).toBe('PLANNED');
    expect(of({ days: idle, nextWorkout: { ...next, day: '2026-12-28' } }).state).toBe('LATER');
    expect(of({ days: idle, nextWorkout: null })).toEqual({ state: 'NONE' });
  });
});

describe('metas do dia', () => {
  it('usa os percentuais da API e diz o que não entra na média', () => {
    expect(dayGoals(saturday, false, next).map(goal => [goal.label, goal.percent, goal.value, goal.detail])).toEqual([
      ['Treino', null, 'Descanso', 'Não entra na média'],
      ['Proteína', 90, '148 g', 'Meta de 165 g'],
      ['Água', 83, '2,5 L', 'Meta de 3 L'],
    ]);
    expect(dayGoals(monday, false, next)[0]).toMatchObject({ percent: 100, value: 'Pernas A', detail: 'Feito' });
    expect(dayGoals(today, true, next)[0]).toMatchObject({ percent: 23, detail: '3 de 13 séries' });
    expect(dayGoals({ ...today, workouts: [], progress: { ...today.progress, workoutPercent: 0 } }, true, next)[0])
      .toMatchObject({ percent: 0, value: 'Pull B · Costas e Bíceps', detail: 'Previsto para hoje' });
  });

  it('não troca ausência por zero', () => {
    expect(dayGoals(sunday, false, null)[1]).toMatchObject({ value: 'Sem registro' });
    expect(dayGoals(blankHealth.days[6], true, null).map(goal => [goal.percent, goal.value, goal.detail])).toEqual([
      [null, 'Sem treino', 'Não entra na média'], [null, 'Sem registro', 'Sem meta'], [null, 'Sem registro', 'Sem meta'],
    ]);
  });

  it('descreve o dia em palavras, sem recalcular a média do descanso', () => {
    expect(describeDay(restHealth.days[6])).toBe('sexta-feira, 25 de dezembro: 79% das metas');
    expect(describeDay(monday)).toMatch(/^segunda-feira, 21 de dezembro: 99% das metas, treinou$/);
    expect(describeDay(blankHealth.days[0])).toBe('sábado, 19 de dezembro: sem metas para medir');
    expect(weekday('2026-12-19')).toBe('sáb');
  });

  it('avisa quais somas são parciais', () => {
    expect(missingNote([])).toBeNull();
    expect(missingNote(['PROTEIN', 'FIBER'])).toBe('Soma parcial de proteína, fibras: algum alimento não informa.');
    expect(formatLiters(1250)).toBe('1,25 L');
  });
});

describe('peso', () => {
  it('lê vírgula ou ponto e recusa o que sai da faixa', () => {
    expect([parseKg('80,85'), parseKg('80.8'), parseKg(' 30 '), parseKg('250')]).toEqual([80.85, 80.8, 30, 250]);
    expect([parseKg(''), parseKg('29,9'), parseKg('250,1'), parseKg('8,0,1')]).toEqual([null, null, null, null]);
    expect([clampKg(80.84), clampKg(10), clampKg(300)]).toEqual([80.8, 30, 250]);
  });

  it('compara com a última pesagem sem julgar', () => {
    expect(compareWeights(80.8, 79.8)).toBe('1,0 kg a mais que a última');
    expect(compareWeights(79.5, 79.8)).toBe('0,3 kg a menos que a última');
    expect(compareWeights(79.8, 79.8)).toBe('Igual à última, 79,8 kg');
    expect(compareWeights(null, 79.8)).toBe('Última: 79,8 kg');
    expect(compareWeights(80, null)).toBe('Sua primeira pesagem');
  });

  it('dá marcas redondas que cobrem os valores', () => {
    expect(niceTicks([80, 80.8], [0.5, 1, 2, 5], 5)).toEqual([80, 80.5, 81]);
    expect(niceTicks([80, 80], [0.5, 1, 2, 5], 5)).toEqual([80, 80.5]);
    expect(niceTicks([70, 86], [0.5, 1, 2, 5], 5)).toEqual([70, 75, 80, 85, 90]);
  });
});

describe('recuperação', () => {
  it('conta as horas até 100% a partir do instante do cálculo', () => {
    const [chest, , , , , quads] = visualHealth.recovery.muscles;
    expect(hoursToRecover(chest, visualHealth.recovery.calculatedAt)).toBe(54);
    expect(hoursToRecover(quads, visualHealth.recovery.calculatedAt)).toBe(0);
    expect(hoursToRecover(blankHealth.recovery.muscles[0], visualHealth.recovery.calculatedAt)).toBe(0);
  });

  it('desenha os 10 grupos nas duas figuras', () => {
    const drawn = [...groupOutline(BODY_FRONT).muscles, ...groupOutline(BODY_BACK).muscles].map(({ muscle }) => muscle);
    expect(new Set(drawn)).toEqual(new Set(Object.keys(MUSCLES)));
  });
});

describe('primeiros passos', () => {
  const draft: ProfileDraft = {
    sex: 'MALE', birthDate: '1995-06-15', height: '175', weight: '80,5', activityLevel: 'MODERATE', goal: 'LOSE', target: '76', pace: 0.5, kcal: null,
  };

  it('aponta o que falta em cada passo', () => {
    expect(Object.keys(stepErrors(0, EMPTY_DRAFT))).toEqual(['sex', 'birthDate', 'height', 'weight']);
    expect(Object.keys(stepErrors(1, EMPTY_DRAFT))).toEqual(['activityLevel']);
    expect(Object.keys(stepErrors(2, EMPTY_DRAFT))).toEqual(['goal']);
    expect(Object.keys(stepErrors(2, { ...EMPTY_DRAFT, goal: 'GAIN' }))).toEqual(['target']);
    expect(stepErrors(2, { ...EMPTY_DRAFT, goal: 'MAINTAIN' })).toEqual({});
    expect(Object.keys(stepErrors(3, { ...draft, kcal: '' }))).toEqual(['kcal']);
    expect([0, 1, 2, 3].map(step => stepErrors(step, draft))).toEqual([{}, {}, {}, {}]);
  });

  it('oferece ritmos de até 1% do peso', () => {
    expect(paceOptions('LOSE', 80)).toEqual([0.25, 0.5, 0.75]);
    expect(paceOptions('LOSE', 60)).toEqual([0.25, 0.5]);
    expect(paceOptions('GAIN', 45)).toEqual([0.1, 0.25]);
    expect(draftPace({ ...draft, weight: '60', pace: 0.75 })).toBe(0.25);
  });

  it('manda peso desejado e ritmo só para perder ou ganhar, e calorias só quando a pessoa mudou', () => {
    const base = { sex: 'MALE', birthDate: '1995-06-15', heightCm: 175, activityLevel: 'MODERATE', weightKg: 80.5 };
    expect(profileInput(draft)).toEqual({ ...base, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.5 });
    expect(profileInput({ ...draft, goal: 'MAINTAIN', kcal: '2100' })).toEqual({ ...base, goal: 'MAINTAIN', manualKcal: 2100 });
  });

  it('leva a recusa da API ao campo e ao primeiro passo que tem um', () => {
    expect(refusedFields([{ field: 'targetWeightKg', message: 'Meta baixa' }, { field: 'birthDate', message: 'Idade' }]))
      .toEqual({ step: 0, errors: { target: 'Meta baixa', birthDate: 'Idade' } });
    expect(refusedFields([{ field: 'outro', message: 'x' }])).toBeNull();
    expect(refusedFields([])).toBeNull();
  });

  it('conta a idade só depois do aniversário', () => {
    expect([ageOn('1995-06-15', '2026-06-14'), ageOn('1995-06-15', '2026-06-15')]).toEqual([30, 31]);
  });
});
