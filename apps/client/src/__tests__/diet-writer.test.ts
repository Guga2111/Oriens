import { afterEach, describe, expect, it, vi } from 'vitest';
import { mealOf, withMeal } from '@/lib/diet';
import { DietWriter, clearDietWriter, dietWriter, type DayWrite } from '@/lib/diet-writer';
import type { DietDay, MealSlot, MealStatus } from '@/types/health';
import { DIET_TODAY, fakeDiet } from '../../e2e/visual/diet-fixtures';
import { offline, refusal } from './workout-api';

const guarded = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));
const tick = () => new Promise(resolve => { setTimeout(resolve); });

/** A writer over the fake server, with the day that the screen would have in cache. */
function setup() {
  const server = fakeDiet();
  const cache = new Map<string, DietDay>([[DIET_TODAY, server.day(DIET_TODAY)]]);
  const read = vi.fn(async (date: string) => { const day = server.day(date); cache.set(date, day); return day; });
  const onUnseen = vi.fn();
  const onSettled = vi.fn();
  const writer = new DietWriter({ known: date => cache.get(date), read, keep: day => { cache.set(day.date, day); }, onUnseen, onSettled });
  const send = vi.fn(async (date: string, slot: MealSlot, status: MealStatus, version: number): Promise<DietDay> => {
    const answer = server.answer('PUT', `/diet/days/${date}/meals/${slot}/status`, new URLSearchParams(), { status }, version)!;
    if (answer.status >= 400) throw refusal(answer.status, answer.body);
    return answer.body as DietDay;
  });
  const answer = (slot: MealSlot, status: MealStatus, extra: Partial<DayWrite> = {}): DayWrite => ({
    date: DIET_TODAY, key: slot, failure: 'Não foi salva.', show: day => withMeal(day, slot, () => ({ status })),
    send: day => send(day.date, slot, status, mealOf(day, slot).version), done: day => mealOf(day, slot).status === status, ...extra,
  });
  return { server, cache, read, onUnseen, onSettled, writer, send, answer, status: (slot: MealSlot) => mealOf(server.day(DIET_TODAY), slot).status };
}
const open: DietWriter[] = [];
const start = () => { const all = setup(); open.push(all.writer); return all; };
afterEach(() => { open.splice(0).forEach(writer => writer.close()); clearDietWriter(); });

describe('fila de escrita do dia', () => {
  it('manda uma escrita por vez no mesmo dia, cada uma com a versão que a anterior deixou', async () => {
    const { writer, send, answer, status } = start();
    let release = () => {};
    const real = send.getMockImplementation()!;
    send.mockImplementationOnce(async (...args) => { await new Promise<void>(resolve => { release = resolve; }); return real(...args); });
    writer.put(answer('SNACK', 'EATEN'));
    await tick();
    writer.put(answer('SNACK', 'PENDING'));
    writer.put(answer('SNACK', 'SKIPPED'));
    await tick();
    expect(send).toHaveBeenCalledTimes(1);
    release();
    await tick();
    // The one in the middle was replaced before it left.
    expect(send.mock.calls.map(([, , sent, version]) => [sent, version])).toEqual([['EATEN', 0], ['SKIPPED', 1]]);
    expect(status('SNACK')).toBe('SKIPPED');
    expect(writer.getSnapshot()).toEqual([]);
  });

  it('o que falha fica guardado, segura a saída da página e vai quando a pessoa pede', async () => {
    const { writer, send, answer, status, onUnseen } = start();
    const stop = writer.watch();
    send.mockRejectedValueOnce(offline());
    writer.put(answer('SNACK', 'EATEN'));
    expect(guarded()).toBe(true);
    await tick();
    expect(writer.getSnapshot()).toMatchObject([{ state: 'failed', message: 'A conexão falhou.' }]);
    expect(guarded()).toBe(true);
    expect(onUnseen).not.toHaveBeenCalled();
    writer.retry(writer.getSnapshot()[0].id);
    await tick();
    expect([status('SNACK'), writer.getSnapshot().length, guarded()]).toEqual(['EATEN', 0, false]);
    stop();
  });

  it('avisa fora da Dieta o que não foi salvo, também ao sair dela', async () => {
    const { writer, send, answer, onUnseen, onSettled } = start();
    send.mockRejectedValue(offline());
    writer.put(answer('SNACK', 'EATEN'));
    await tick();
    expect(onUnseen).toHaveBeenCalledTimes(1);
    const stop = writer.watch();
    expect(onSettled).toHaveBeenCalledTimes(1);
    stop();
    expect(onUnseen).toHaveBeenCalledTimes(2);
  });

  it('depois de uma resposta perdida relê o dia antes de repetir, e não repete o que já chegou', async () => {
    const { writer, send, answer, read, status } = start();
    const real = send.getMockImplementation()!;
    send.mockImplementationOnce(async (...args) => { await real(...args); throw offline(); });
    writer.put(answer('SNACK', 'EATEN'));
    await tick();
    expect(writer.getSnapshot()).toHaveLength(1);
    writer.retryFailed();
    await tick();
    expect(read).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledTimes(1);
    expect([status('SNACK'), writer.getSnapshot().length]).toEqual(['EATEN', 0]);
  });

  it('um dia relido resolve sozinho o que já chegou', async () => {
    const { writer, server, send, answer } = start();
    const real = send.getMockImplementation()!;
    send.mockImplementationOnce(async (...args) => { await real(...args); throw offline(); });
    writer.put(answer('SNACK', 'EATEN'));
    await tick();
    writer.settle(server.day(DIET_TODAY));
    expect(writer.getSnapshot()).toEqual([]);
  });

  it('no conflito relê, não repete sozinho e só vai por cima quando a pessoa confirma', async () => {
    const { writer, server, send, answer, status } = start();
    server.answer('PUT', `/diet/days/${DIET_TODAY}/meals/SNACK/status`, new URLSearchParams(), { status: 'SKIPPED' }, 0);
    writer.put(answer('SNACK', 'EATEN'));
    await tick();
    expect(writer.getSnapshot()).toMatchObject([{ state: 'conflict' }]);
    expect(status('SNACK')).toBe('SKIPPED');
    // Back online is not a confirmation.
    writer.retryFailed();
    await tick();
    expect(send).toHaveBeenCalledTimes(1);
    writer.retry(writer.getSnapshot()[0].id);
    await tick();
    expect([status('SNACK'), writer.getSnapshot().length]).toEqual(['EATEN', 0]);
  });

  it('uma recusa mostra o motivo da API e pode ser descartada', async () => {
    const { writer, send, answer } = start();
    send.mockRejectedValueOnce(refusal(422, { code: 'MEAL_ITEM_LIMIT', detail: 'Uma refeição tem até 40 itens.' }));
    writer.put(answer('SNACK', 'EATEN'));
    await tick();
    const [pending] = writer.getSnapshot();
    expect(pending).toMatchObject({ state: 'refused', message: 'Uma refeição tem até 40 itens.' });
    writer.discard(pending.id);
    expect([writer.getSnapshot().length, guarded()]).toEqual([0, false]);
  });

  describe('a última resposta da pessoa vale', () => {
    /** Two answers to the same meal, the first one on its way when the second one comes, and then it fails. */
    const answerTwice = async (first: (real: () => Promise<DietDay>) => Promise<DietDay>, second: MealStatus) => {
      const all = start();
      let release = () => {};
      const real = all.send.getMockImplementation()!;
      all.send.mockImplementationOnce(async (...args) => { await new Promise<void>(resolve => { release = resolve; }); return first(() => real(...args)); });
      all.writer.put(all.answer('SNACK', 'EATEN'));
      await tick();
      all.writer.put(all.answer('SNACK', second));
      return { ...all, release: async () => { release(); await tick(); }, sent: () => all.send.mock.calls.map(([, , status, version]) => [status, version]) };
    };
    const back = async (writer: DietWriter) => { writer.retryFailed(); await tick(); };

    it('a antiga que falhou a caminho sai sem aviso e não volta por cima da nova', async () => {
      const { writer, release, status, onUnseen, sent } = await answerTwice(async () => { throw offline(); }, 'PENDING');
      await release();
      expect([writer.getSnapshot(), status('SNACK'), guarded()]).toEqual([[], 'PENDING', false]);
      expect(onUnseen).not.toHaveBeenCalled();
      await back(writer);
      expect([status('SNACK'), sent()]).toEqual(['PENDING', [['EATEN', 0]]]);
    });

    it('a antiga que chegou, com a resposta perdida: a nova relê o dia e vale', async () => {
      const { writer, release, status, read, sent } = await answerTwice(async real => { await real(); throw offline(); }, 'PENDING');
      await release();
      expect(read).toHaveBeenCalledTimes(1);
      expect([writer.getSnapshot(), status('SNACK'), sent()]).toEqual([[], 'PENDING', [['EATEN', 0], ['PENDING', 1]]]);
    });

    it('a antiga recusada também sai, e a nova vai', async () => {
      const { writer, release, status } = await answerTwice(async () => { throw refusal(422, { code: 'MEAL_EMPTY', detail: 'Refeição vazia.' }); }, 'SKIPPED');
      await release();
      expect([writer.getSnapshot(), status('SNACK')]).toEqual([[], 'SKIPPED']);
    });

    it('as duas sem conexão: só a última fica avisada, e só ela é enviada', async () => {
      const { writer, release, status, read, onUnseen, sent } = await answerTwice(async () => { throw offline(); }, 'SKIPPED');
      read.mockRejectedValueOnce(offline());
      const last = writer.getSnapshot()[1].id;
      await release();
      expect(writer.getSnapshot()).toMatchObject([{ id: last, state: 'failed' }]);
      expect(onUnseen.mock.calls.map(([{ id }]) => id)).toEqual([last]);
      await back(writer);
      expect([writer.getSnapshot(), status('SNACK'), sent()]).toEqual([[], 'SKIPPED', [['EATEN', 0], ['SKIPPED', 0]]]);
    });

    it('a mudança de outro aparelho, que a antiga encontrou, não é desfeita pela nova sem a pessoa confirmar', async () => {
      const { writer, server, release, status, sent } = await answerTwice(real => real(), 'EATEN');
      const last = writer.getSnapshot()[1].id;
      server.answer('PUT', `/diet/days/${DIET_TODAY}/meals/SNACK/status`, new URLSearchParams(), { status: 'SKIPPED' }, 0);
      await release();
      expect(writer.getSnapshot()).toMatchObject([{ id: last, state: 'conflict' }]);
      expect([status('SNACK'), sent()]).toEqual(['SKIPPED', [['EATEN', 0]]]);
      writer.retry(last);
      await tick();
      expect([writer.getSnapshot(), status('SNACK')]).toEqual([[], 'EATEN']);
    });

    it('se o outro aparelho já deixou o que a nova pede, não há o que confirmar', async () => {
      const { writer, server, release, status } = await answerTwice(real => real(), 'SKIPPED');
      server.answer('PUT', `/diet/days/${DIET_TODAY}/meals/SNACK/status`, new URLSearchParams(), { status: 'SKIPPED' }, 0);
      await release();
      expect([writer.getSnapshot(), status('SNACK')]).toEqual([[], 'SKIPPED']);
    });
  });

  it('dias diferentes não esperam um pelo outro', async () => {
    const { writer, send, answer } = start();
    send.mockImplementationOnce(() => new Promise(() => {}));
    writer.put(answer('SNACK', 'EATEN'));
    writer.put({ ...answer('SNACK', 'EATEN'), date: '2026-12-23' });
    await tick();
    expect(writer.getSnapshot().map(({ write }) => write.date)).toEqual([DIET_TODAY]);
  });

  it('é de uma conta só: trocar de conta ou sair esquece tudo, também o que ainda ia', async () => {
    const first = setup();
    const writer = dietWriter(7, () => first.writer);
    expect(dietWriter(7, () => { throw new Error('same account'); })).toBe(writer);
    const onSaved = vi.fn();
    first.send.mockRejectedValueOnce(offline());
    writer.put(first.answer('SNACK', 'EATEN'));
    await tick();
    writer.put(first.answer('DINNER', 'EATEN', { onSaved }));
    clearDietWriter();
    await tick();
    expect([writer.getSnapshot().length, guarded(), onSaved.mock.calls.length, first.onUnseen.mock.calls.length]).toEqual([0, false, 0, 1]);
    expect(dietWriter(8, () => setup().writer)).not.toBe(writer);
  });

  it('volta a tentar quando a conexão volta', async () => {
    const all = setup();
    const writer = dietWriter(7, () => all.writer);
    all.send.mockRejectedValueOnce(offline());
    writer.put(all.answer('SNACK', 'EATEN'));
    await tick();
    window.dispatchEvent(new Event('online'));
    await tick();
    expect(all.status('SNACK')).toBe('EATEN');
  });
});
