import { describe, expect, it } from 'vitest';
import {
  clock, historyLine, lastSetFor, muscleSets, newestSession, offeredKg, recordLine, recordOf, recordsOf, setText, trainedAt, trainedOn, volumeGain, weekdayNames, withPending,
  workoutStatus,
} from '@/lib/workout';
import type { SessionExercise, WorkoutSet } from '@/types/health';
import { visualRoutines, visualSession } from '../../e2e/visual/workout-fixtures';

const session = visualSession();
const [pulldown] = session.exercises;
const warmup = pulldown.sets[0];
const marked = (record: WorkoutSet['record'], of: Partial<SessionExercise> = {}) => recordOf({ ...pulldown, ...of }, { ...pulldown.sets[1], weightKg: 80, reps: 9, record });

describe('recordes do treino ao vivo', () => {
  it('comemora a carga acima do recorde e só avisa o 1RM', () => {
    expect(marked({ type: 'WEIGHT', valueKg: 80, previousKg: 77.5 })).toEqual({
      celebrate: { setId: pulldown.sets[1].id, exercise: 'Puxada frontal na polia', weightKg: 80, reps: 9, previousKg: 77.5 },
    });
    expect(marked({ type: 'ESTIMATED_ONE_REP_MAX', valueKg: 104, previousKg: 100 })).toEqual({ oneRepMaxKg: 104 });
  });

  it('não diz nada na primeira vez, sem recorde e no aquecimento', () => {
    expect(marked({ type: 'FIRST', valueKg: 80, previousKg: null })).toBeNull();
    // In the debut session the second set may come as a record of weight over the first one.
    expect(marked({ type: 'WEIGHT', valueKg: 80, previousKg: 77.5 }, { bestBefore: null })).toBeNull();
    expect(marked(null)).toBeNull();
    expect(recordOf(pulldown, warmup)).toBeNull();
  });
});

describe('carga da última vez', () => {
  it('casa aquecimento com aquecimento e repete a última quando há séries a mais', () => {
    const last = pulldown.last!.sets;
    expect([0, 1, 2, 3].map(index => setText(lastSetFor(pulldown.sets, index, last)!))).toEqual(['45kg × 12', '75kg × 10', '75kg × 9', '75kg × 8']);
    const more = [...pulldown.sets, { ...pulldown.sets[1], id: 999 }];
    expect(setText(lastSetFor(more, 4, last)!)).toBe('75kg × 8');
    expect(lastSetFor([warmup], 0, last.slice(1))).toBeNull();
  });

  it('oferece a carga da série anterior a quem nunca teve uma', () => {
    const sets = [{ ...warmup, weightKg: null }, { ...warmup, weightKg: 32.5 }, { ...warmup, weightKg: null }];
    expect([0, 1, 2].map(index => offeredKg(sets, index))).toEqual([null, 32.5, 32.5]);
  });
});

describe('resultado do treino', () => {
  it('conta só as séries efetivas, com meia série nos músculos de apoio', () => {
    expect(muscleSets(session.exercises)).toEqual([{ muscle: 'BACK', sets: 2 }, { muscle: 'BICEPS', sets: 1 }]);
    // 75 × 10 and 75 × 10 now, over 75 × 10 and 75 × 9.
    expect(volumeGain(session.exercises)).toBe(75);
    expect(volumeGain([{ ...pulldown, last: null }])).toBeNull();
  });

  it('mostra o que ainda não foi salvo por cima do que a API tem', () => {
    const pending = new Map([[pulldown.sets[3].id, { edits: { weightKg: 77.5, done: true } }]]);
    expect(withPending(session, pending)[0].sets[3]).toMatchObject({ weightKg: 77.5, done: true, reps: 8 });
    expect(session.exercises[0].sets[3]).toMatchObject({ weightKg: 75, done: false });
  });
});

describe('respostas fora de ordem', () => {
  it('fica com a sessão mais nova e, nela, com a versão mais nova de cada série', () => {
    const newer = { ...session, version: session.version + 1 };
    expect(newestSession(newer, session)).toBe(newer);
    const saved = { ...pulldown.sets[0], version: 5, weightKg: 50 };
    const known = { ...session, exercises: [{ ...pulldown, sets: [saved, ...pulldown.sets.slice(1)] }] };
    expect(newestSession(known, session).exercises[0].sets[0]).toBe(saved);
    expect(newestSession({ ...session, id: 1 }, session)).toBe(session);
  });
});

describe('textos', () => {
  const now = new Date('2026-12-25T15:00:00Z');
  it('usa o dia de Recife', () => {
    expect(trainedOn('2026-12-25T03:10:00Z', now)).toBe('hoje');
    expect(trainedOn('2026-12-25T02:50:00Z', now)).toBe('ontem');
    expect(trainedOn('2026-12-20T15:00:00Z', now)).toBe('há 5 dias');
    expect(trainedOn('2026-11-10T15:00:00Z', now)).toBe('10 nov');
    expect(trainedAt('2026-12-25T01:10:00Z')).toBe('24 dez · 22:10');
  });

  it('resume a sessão e o recorde de carga antes do de 1RM', () => {
    const totals = { doneSets: 2, totalSets: 2, effectiveSets: 1, volumeKg: 1638 };
    const record = (type: 'WEIGHT' | 'ESTIMATED_ONE_REP_MAX', exerciseName: string) => ({ exerciseName, weightKg: 82.5, reps: 8, estimatedOneRepMaxKg: 104.5, record: { type, valueKg: 82.5, previousKg: 80 } });
    const done = { id: 1, version: 0, name: 'Push', startedAt: '2026-12-25T10:00:00Z', finishedAt: '2026-12-25T10:54:20Z', totals, records: [record('WEIGHT', 'Supino'), record('ESTIMATED_ONE_REP_MAX', 'Remada')] };
    expect(historyLine(done)).toBe('54 min · 1.638 kg · 1 série');
    expect(recordLine(done)).toBe('Supino: 82,5 kg × 8 (1RM 104,5 kg)');
    expect(recordLine({ ...done, records: [] })).toBeNull();
    expect([clock(1124), clock(4000)]).toEqual(['18:44', '1:06:40']);
    expect(weekdayNames([1, 4, 7])).toEqual(['Seg', 'Qui', 'Dom']);
  });

  it('diz a melhor série com as repetições do período', () => {
    const exercise = pulldown.exercise;
    const point = { date: '2026-12-20', sessionId: 1, weightKg: 75, volumeKg: 750, estimatedOneRepMaxKg: 100, sets: [{ weightKg: 75, reps: 9 }, { weightKg: 75, reps: 10 }] };
    const best = { weightKg: 75, estimatedOneRepMaxKg: 100 };
    expect(recordsOf([{ exercise, best, sessions: [point] }]).get('CATALOG:110')).toEqual({ ...best, reps: 10 });
    expect(recordsOf([{ exercise, best: { ...best, weightKg: 90 }, sessions: [point] }]).get('CATALOG:110')?.reps).toBeNull();
  });
});

describe('treino de hoje na ficha', () => {
  const now = new Date('2026-12-25T15:00:00Z');
  const [routine] = visualRoutines;
  const [push, pull] = routine.workouts;
  it('distingue em andamento, feito, hoje e próximo', () => {
    expect(workoutStatus(pull, routine, session, now)).toBe('LIVE');
    expect(workoutStatus(pull, routine, null, now)).toBe('TODAY');
    expect(workoutStatus(push, routine, null, now)).toBeNull();
    const doneToday = { ...routine, workouts: [{ ...push, lastStartedAt: '2026-12-25T10:00:00Z' }, pull] };
    expect(workoutStatus(doneToday.workouts[0], doneToday, null, now)).toBe('DONE');
    expect(workoutStatus(pull, doneToday, null, now)).toBe('NEXT');
    expect(workoutStatus(pull, { ...routine, next: { workoutId: 2, day: '2026-12-28' } }, null, now)).toBe('NEXT');
  });
});
