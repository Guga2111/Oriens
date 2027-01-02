import { describe, expect, it } from 'vitest';
import {
  chartDays, compareWithGoal, describeChartDay, describeMapDay, goalProgress, isAlone, mapDays, mapRange, periodRange, periodStory, progressEntries, readPeriod, trainingWeeks,
} from '@/lib/evolution';
import { draftOf, paceOptions, profileInput } from '@/lib/health-profile';
import { intervalDays } from '@/lib/statistics';
import type { EvolutionPoint, EvolutionSession, HealthEvolution, RecordPoint } from '@/types/health';
import { completeProfile } from '../../e2e/visual/health-fixtures';

const point = (date: string, values: Partial<EvolutionPoint> = {}): EvolutionPoint =>
  ({ date, weightKg: null, trendKg: null, waterMl: null, intake: { nutrition: null, missing: [] }, goalKcal: null, volumeKg: null, ...values });
const ate = (kcal: number) => ({ nutrition: { kcal, proteinG: 100, carbsG: 200, fatG: 60, fiberG: 20 }, missing: [] });
const session = (date: string, volumeKg: number, sessionId = 1, name = 'Push A'): EvolutionSession => ({ sessionId, date, name, effectiveSets: 10, volumeKg });
const record = (source: 'CATALOG' | 'CUSTOM', id: number, sessionId: number): RecordPoint =>
  ({ date: '2026-12-20', sessionId, source, id, record: { exerciseName: 'Remada', weightKg: 50, reps: 8, estimatedOneRepMaxKg: 63.3, record: { type: 'WEIGHT', valueKg: 50, previousKg: 45 } } });
const goal = (startsOn: string, kcal: number) => ({ startsOn, kcal, proteinG: 150, carbsG: 250, fatG: 70, fiberG: 30, waterMl: 2500 }) as unknown as HealthEvolution['goals'][number];

const blank: HealthEvolution = {
  startDate: '2026-12-24', endDate: '2026-12-25', points: [point('2026-12-24'), point('2026-12-25')], goals: [], records: [], sessions: [], muscles: [], exercises: [],
  average: { days: 1, loggedDays: 0, nutrition: null, missing: [] },
  weight: { latest: null, changeKg: null, weeklyPace: { status: 'INSUFFICIENT_DATA', changeKg: null } },
};
const latest = { id: 1, version: 0, weighedOn: '2026-12-25', weightKg: 80.5, trendKg: 80.26, note: null };
const story = (changes: Partial<HealthEvolution>) => Object.fromEntries(periodStory({ ...blank, ...changes }).map(({ key, text }) => [key, text]));
const weighed = (changeKg: number | null, pace: HealthEvolution['weight']['weeklyPace'], first: number | null = 81) =>
  story({ points: [point('2026-12-24', { trendKg: first }), point('2026-12-25', { trendKg: 80.26 })], weight: { latest, changeKg, weeklyPace: pace } }).weight;
const AVAILABLE = { status: 'AVAILABLE', changeKg: -0.3 } as const;
const food = (loggedDays: number, days: number, goals: HealthEvolution['goals'] = []) =>
  story({ goals, average: { days, loggedDays, missing: [], nutrition: ate(2050).nutrition } }).food;

describe('períodos', () => {
  it('contam os dias até o dia da API, com os dois extremos', () => {
    const days = (period: Parameters<typeof periodRange>[0], today: string) => intervalDays(periodRange(period, today)).length;
    expect([days('14d', '2026-12-25'), days('30d', '2026-12-25'), days('90d', '2026-12-25')]).toEqual([14, 30, 90]);
    expect(periodRange('6m', '2026-12-25')).toEqual({ startDate: '2026-06-26', endDate: '2026-12-25' });
    expect(periodRange('6m', '2026-08-31')).toEqual({ startDate: '2026-03-01', endDate: '2026-08-31' });
  });

  it('um ano nunca passa dos 366 dias que a API lê, nem com 29 de fevereiro', () => {
    for (const [today, startDate, days] of [
      ['2026-12-25', '2025-12-26', 365], ['2028-02-28', '2027-03-01', 365], ['2028-02-29', '2027-03-01', 366], ['2028-12-25', '2027-12-26', 366], ['2029-02-28', '2028-02-29', 366],
    ] as const) {
      expect(periodRange('1a', today)).toEqual({ startDate, endDate: today });
      expect(intervalDays(periodRange('1a', today))).toHaveLength(days);
    }
  });

  it('o mapa tem 52 semanas desde uma segunda e cabe sempre no ano já lido', () => {
    expect(mapRange('2026-12-25')).toEqual({ startDate: '2025-12-29', endDate: '2026-12-25' });
    for (let day = 0; day < 1500; day++) {
      const today = new Date(Date.UTC(2026, 0, 1 + day)).toISOString().slice(0, 10);
      expect(mapRange(today).startDate >= periodRange('1a', today).startDate).toBe(true);
    }
  });

  it('aceita só os da tela', () => {
    expect([readPeriod('1a'), readPeriod('7d'), readPeriod(null)]).toEqual(['1a', '30d', '30d']);
  });
});

describe('dias do gráfico', () => {
  it('separa ausência de um dia registrado com zero', () => {
    const [none, zero] = chartDays({ points: [point('2026-12-24'), point('2026-12-25', { intake: ate(0), goalKcal: 2200, trendKg: 80.26, weightKg: 80.5, volumeKg: 900 })], sessions: [session('2026-12-25', 400), session('2026-12-25', 500, 2, 'Core')] });
    expect(none.kcal).toBeNull();
    expect(describeChartDay(none)).toBe('quinta-feira, 24 de dezembro: tendência sem registro; balança sem registro; calorias sem registro, sem meta; sem treino');
    expect(describeChartDay(zero)).toBe('sexta-feira, 25 de dezembro: tendência 80,26 kg; balança 80,5 kg; calorias 0 kcal, meta de 2.200; treino Push A e Core, volume de 900 kg');
  });

  it('compara com a meta um dia encerrado e o de hoje, que ainda não acabou', () => {
    const compare = (kcal: number | null, goalKcal: number | null, isToday: boolean) => compareWithGoal({ ...point('2026-12-25', { goalKcal }), kcal, sessions: [] }, isToday);
    expect([1000, 2000, 2150].map(kcal => compare(kcal, 2000, false))).toEqual(['1.000 kcal abaixo da meta', 'Na meta', '150 kcal acima da meta']);
    expect([1000, 2000, 2150].map(kcal => compare(kcal, 2000, true))).toEqual(['Restam 1.000 kcal hoje', 'Na meta até agora', '150 kcal acima até agora']);
    expect([compare(null, 2000, true), compare(1000, null, true)]).toEqual([null, null]);
  });

  it('acha o dia que nenhuma linha mostraria', () => {
    const values = [5, null, 0, null, 3, 4];
    expect(values.map((_, index) => isAlone(values, index))).toEqual([true, false, true, false, false, false]);
  });
});

describe('síntese', () => {
  it('diz as mesmas palavras para os mesmos dados', () => {
    expect(periodStory(blank)).toEqual(periodStory(structuredClone(blank)));
  });

  it('peso: sem pesagem, começo dentro do período, parado, mudança e ritmo sem dados', () => {
    expect(story({}).weight).toBe('Nenhuma pesagem registrada, então ainda não há tendência.');
    expect(story({ weight: { ...blank.weight, latest } }).weight).toBe('Nenhuma pesagem até o fim deste período.');
    expect(weighed(null, { status: 'INSUFFICIENT_DATA', changeKg: null }, null))
      .toBe('A tendência começou em 25 dez, depois do início do período, e está em 80,26 kg. Ainda faltam pesagens para calcular o ritmo da semana.');
    expect(weighed(0, AVAILABLE, 80.26)).toMatch(/^A tendência terminou igual ao começo, em 80,26 kg\. Na última semana, .0,30 kg\.$/);
    expect(weighed(-0.74, AVAILABLE)).toMatch(/^A tendência foi de 81,00 kg para 80,26 kg \(.0,74 kg\)\. Na última semana, .0,30 kg\.$/);
  });

  it('comida: sem registro, poucos dias, sem meta, meta única e meta que mudou', () => {
    expect(story({}).food).toBe('Nenhum dia encerrado com refeição confirmada, então não há média.');
    expect(food(3, 13, [goal('2026-12-01', 2200)])).toBe('Média de 2.050 kcal em 3 de 13 dias. São poucos registros: a média vale só para esses dias.');
    expect(food(7, 13)).toBe('Média de 2.050 kcal em 7 de 13 dias com registro, sem meta definida.');
    expect(food(7, 13, [goal('2026-12-01', 2200), goal('2026-12-10', 2200)])).toBe('Média de 2.050 kcal em 7 de 13 dias com registro, 150 kcal abaixo da meta de 2.200.');
    expect(food(7, 13, [goal('2026-12-01', 1900)])).toContain('150 kcal acima da meta de 1.900.');
    expect(food(7, 13, [goal('2026-12-01', 2050)])).toContain('igual à meta de 2.050.');
    expect(food(7, 13, [goal('2026-12-01', 2300), goal('2026-12-10', 2200)])).toContain('A meta mudou no período, de 2.300 para 2.200 kcal.');
  });

  it('treino: nenhum, sem recorde e com o músculo de mais séries', () => {
    expect(story({}).workout).toBe('Nenhum treino concluído no período.');
    const sessions = [session('2026-12-24', 850)];
    expect(story({ sessions }).workout).toBe('1 treino concluído, 850 kg de volume e nenhum recorde.');
    const muscles: HealthEvolution['muscles'] = [{ muscle: 'CHEST', primarySets: 8, equivalentSets: 8 }, { muscle: 'BACK', primarySets: 7, equivalentSets: 9.5 }, { muscle: 'TRICEPS', primarySets: 0, equivalentSets: 9.5 }];
    expect(story({ sessions: [...sessions, session('2026-12-25', 9150, 2)], muscles, records: [record('CATALOG', 1, 1)] }).workout)
      .toBe('2 treinos concluídos, 10,0 t de volume e 1 recorde. Mais séries: Costas e Tríceps (9,5).');
  });
});

describe('exercícios', () => {
  it('casa o recorde pela origem e pelo id, não pelo nome', () => {
    const exercise = (source: 'CATALOG' | 'CUSTOM', id: number, name: string) => ({ source, id, name, primaryMuscle: 'BACK' as const, secondaryMuscles: [], equipment: 'MACHINE' as const, thumbnailUrl: null });
    const own = (sessionId: number, weightKg: number) => [{ sessionId, date: '2026-12-20', weightKg, volumeKg: weightKg * 15, estimatedOneRepMaxKg: weightKg, sets: [{ weightKg, reps: 7 }, { weightKg, reps: 8 }] }];
    const entries = progressEntries({
      exercises: [{ exercise: exercise('CUSTOM', 5, 'Remada nova'), best: null, sessions: own(1, 50) }, { exercise: exercise('CATALOG', 5, 'Remada'), best: null, sessions: own(2, 0) }],
      records: [record('CUSTOM', 5, 1)],
    });
    expect(entries.map(({ records, hasLoad, sessions }) => [records.length, hasLoad, sessions[0].isRecord, sessions[0].maxReps])).toEqual([[1, true, true, 8], [0, false, false, 8]]);
    expect(new Set(entries.map(({ key }) => key)).size).toBe(2);
  });
});

describe('semanas e mapa de treinos', () => {
  it('conta as semanas desde o primeiro treino, e menos de uma vale uma', () => {
    expect(trainingWeeks([], '2026-12-25')).toBeNull();
    expect(trainingWeeks([session('2026-12-24', 1)], '2026-12-25')).toEqual({ since: '2026-12-24', weeks: 1 });
    expect(trainingWeeks([session('2026-12-20', 1), session('2026-12-05', 1)], '2026-12-25')).toEqual({ since: '2026-12-05', weeks: 3 });
  });

  it('o tom vem do quarto do dia de maior volume, somando os treinos do dia', () => {
    const map = mapDays([
      session('2026-12-01', 1000), session('2026-12-02', 1001), session('2026-12-03', 3000), session('2026-12-04', 1500, 4), session('2026-12-04', 2500, 5, 'Core'), session('2026-12-05', 0), session('2025-01-01', 99_000),
    ], { startDate: '2026-12-01', endDate: '2026-12-25' });
    expect([...map.days].map(([date, { level }]) => [date.slice(8), level])).toEqual([['01', 1], ['02', 2], ['03', 3], ['04', 4], ['05', 1]]);
    expect([map.greatestKg, map.sessions.length]).toEqual([4000, 6]);
    expect(describeMapDay(map.days.get('2026-12-04'))).toBe('Push A e Core · 4,0 t de volume');
    expect(describeMapDay(map.days.get('2026-12-05'))).toBe('Push A · sem carga');
    expect(describeMapDay(undefined)).toBe('Sem treino');
  });

  it('só com treinos sem carga, os dias ainda aparecem', () => {
    const { days, greatestKg } = mapDays([session('2026-12-01', 0)], { startDate: '2026-12-01', endDate: '2026-12-25' });
    expect([days.get('2026-12-01')?.level, greatestKg]).toEqual([1, 0]);
  });
});

describe('meta física', () => {
  const profile = { ...completeProfile, profile: { ...completeProfile.profile!, goal: 'LOSE' as const, targetWeightKg: 76 }, plan: { ...completeProfile.plan!, weightKg: 84 } };
  it('mede o caminho a partir do peso do plano, sem passar dos extremos', () => {
    expect(goalProgress(profile, 80)).toEqual({ percent: 50, movedKg: -4, missingKg: 4 });
    expect(goalProgress(profile, 85)).toMatchObject({ percent: 0, missingKg: 9 });
    expect(goalProgress(profile, 76.04)?.percent).toBe(99);
    expect(goalProgress(profile, 75)).toMatchObject({ percent: 100, missingKg: 0 });
    expect(goalProgress({ ...profile, profile: { ...profile.profile, goal: 'GAIN', targetWeightKg: 88 } }, 85)).toMatchObject({ percent: 25, missingKg: 3 });
    expect(goalProgress({ ...profile, profile: { ...profile.profile, goal: 'MAINTAIN', targetWeightKg: null } }, 85)).toBeNull();
  });

  it('ao editar, parte do que está salvo e não manda a tendência como pesagem', () => {
    const saved = { ...completeProfile.profile!, goal: 'LOSE' as const, targetWeightKg: 76, weeklyPaceKg: 0.4, manualKcal: 2100 };
    const draft = { ...draftOf(saved), weight: '80,26' };
    expect(paceOptions('LOSE', 80, saved)).toEqual([0.25, 0.4, 0.5, 0.75]);
    expect(paceOptions('GAIN', 80, saved)).toEqual([0.1, 0.25, 0.5]);
    expect(profileInput(draft, saved)).toEqual({
      sex: saved.sex, birthDate: saved.birthDate, heightCm: saved.heightCm, activityLevel: saved.activityLevel, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.4, manualKcal: 2100,
    });
    expect(profileInput(draft, saved, true).weightKg).toBe(80.26);
  });
});
