import { AxiosError, AxiosHeaders } from 'axios';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { SetSaver } from '@/lib/set-saver';
import type { SetValues, WorkoutSet } from '@/types/health';

const planned: WorkoutSet = { id: 5, version: 0, position: 0, type: 'WORKING', weightKg: 70, reps: 10, rir: null, done: false, estimatedOneRepMaxKg: null, record: null };
const refusal = (status: number, data: unknown = {}) => new AxiosError('refused', String(status), undefined, undefined, {
  status, statusText: '', data, headers: {}, config: { headers: new AxiosHeaders() },
});
const offline = () => new AxiosError('Network Error', 'ERR_NETWORK');
const guarded = () => !window.dispatchEvent(new Event('beforeunload', { cancelable: true }));

/** A server with one set and the rule of the API: another version is refused, unless the content is what it has. */
function setup() {
  let stored = planned;
  const send = vi.fn(async (_id: number, version: number, values: SetValues): Promise<WorkoutSet> => {
    const { id, position, version: current, estimatedOneRepMaxKg, record, ...have } = stored;
    if (JSON.stringify(have) === JSON.stringify(values)) return stored;
    if (version !== current) throw refusal(409);
    stored = { id, position, estimatedOneRepMaxKg, record, ...values, version: current + 1 };
    return stored;
  });
  const reread = vi.fn(async (): Promise<WorkoutSet | undefined> => stored);
  const onSaved = vi.fn();
  const onGone = vi.fn();
  const saver = new SetSaver({ send, reread, onSaved, onGone });
  return {
    saver, send, reread, onSaved, onGone, at: () => saver.getSnapshot().get(5), stored: () => stored,
    elsewhere: (change: Partial<SetValues>) => { stored = { ...stored, ...change, version: stored.version + 1 }; },
  };
}

const open: SetSaver[] = [];
afterEach(() => { open.splice(0).forEach(saver => saver.close()); });
const start = () => { const all = setup(); open.push(all.saver); return all; };

describe('fila de séries', () => {
  it('manda uma escrita por vez e junta o que mudou no meio, com a versão da resposta anterior', async () => {
    const { saver, send, stored } = start();
    let release = () => {};
    const real = send.getMockImplementation()!;
    send.mockImplementationOnce(async (...args) => { await new Promise<void>(resolve => { release = resolve; }); return real(...args); });
    saver.edit(planned, { weightKg: 72 });
    const first = saver.save(5);
    saver.edit(planned, { weightKg: 74 });
    void saver.save(5);
    saver.edit(planned, { weightKg: 75, done: true });
    void saver.save(5);
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
    release();
    await first;
    expect(send.mock.calls.map(([, version, values]) => [version, values.weightKg, values.done])).toEqual([[0, 72, false], [1, 75, true]]);
    expect(stored()).toMatchObject({ weightKg: 75, done: true, version: 2 });
    expect(saver.getSnapshot().size).toBe(0);
  });

  it('volta ao valor antigo mesmo com o novo já enviado', async () => {
    const { saver, send, stored } = start();
    let release = () => {};
    const real = send.getMockImplementation()!;
    send.mockImplementationOnce(async (...args) => { const saved = await real(...args); await new Promise<void>(resolve => { release = resolve; }); return saved; });
    saver.edit(planned, { done: true });
    const first = saver.save(5);
    await Promise.resolve();
    saver.edit(planned, { done: false });
    void saver.save(5);
    release();
    await first;
    expect(stored().done).toBe(false);
  });

  it('avisa que a série foi marcada uma vez só, e que mudou quando já estava feita', async () => {
    const { saver, onSaved, stored } = start();
    saver.edit(planned, { done: true });
    await saver.save(5);
    expect(onSaved).toHaveBeenLastCalledWith(stored(), { marked: true, corrected: false });
    saver.edit(stored(), { weightKg: 80 });
    await saver.save(5);
    expect(onSaved).toHaveBeenLastCalledWith(stored(), { marked: false, corrected: true });
  });

  it('guarda o que foi digitado quando a rede cai e reenvia sem duplicar', async () => {
    const { saver, send, at, stored } = start();
    send.mockRejectedValueOnce(offline());
    saver.edit(planned, { weightKg: 80, done: true });
    await saver.save(5);
    expect(at()).toMatchObject({ state: 'failed', edits: { weightKg: 80, done: true } });
    expect(guarded()).toBe(true);
    expect(await saver.flush()).toEqual([]);
    expect(stored()).toMatchObject({ weightKg: 80, done: true, version: 1 });
    expect(guarded()).toBe(false);
  });

  it('reconhece o próprio envio cuja resposta se perdeu, mesmo com outra edição por cima', async () => {
    const { saver, send, onSaved, at, stored } = start();
    const real = send.getMockImplementation()!;
    send.mockImplementationOnce(async (...args) => { await real(...args); throw offline(); });
    saver.edit(planned, { weightKg: 80, done: true });
    await saver.save(5);
    saver.edit(planned, { reps: 9 });
    await saver.save(5);
    expect(at()).toBeUndefined();
    expect(stored()).toMatchObject({ weightKg: 80, reps: 9, done: true, version: 2 });
    expect(onSaved).toHaveBeenCalledTimes(1);
    expect(onSaved.mock.calls[0][1].marked).toBe(true);
  });

  it.each([['mine', 80], ['theirs', 90]] as const)('mostra o conflito e guarda os dois lados: %s', async (choice, weightKg) => {
    const { saver, elsewhere, at, stored } = start();
    elsewhere({ weightKg: 90 });
    saver.edit(planned, { weightKg: 80 });
    await saver.save(5);
    expect(at()).toMatchObject({ state: 'conflict', edits: { weightKg: 80 } });
    expect(stored().weightKg).toBe(90);
    expect(await saver.flush()).toEqual([5]);
    saver.resolve(5, choice);
    expect(await saver.flush()).toEqual([]);
    expect(stored().weightKg).toBe(weightKg);
  });

  it('mostra a mensagem da API quando ela recusa o valor', async () => {
    const { saver, send, at } = start();
    send.mockRejectedValueOnce(refusal(400, { code: 'INVALID_REQUEST', detail: 'Informe a carga da série feita. Sem carga, use 0.' }));
    saver.edit(planned, { weightKg: null, done: true });
    await saver.save(5);
    expect(at()).toMatchObject({ state: 'failed', message: 'Informe a carga da série feita. Sem carga, use 0.' });
  });

  it('avisa quando a série deixou de existir', async () => {
    const { saver, send, reread, onGone } = start();
    send.mockRejectedValueOnce(refusal(404));
    reread.mockResolvedValueOnce(undefined);
    saver.edit(planned, { weightKg: 80 });
    await saver.save(5);
    expect(onGone).toHaveBeenCalledOnce();
    expect(saver.getSnapshot().size).toBe(0);
  });

  it('esquece tudo ao fechar, sem contar uma resposta que chega depois', async () => {
    const { saver, onSaved } = start();
    saver.edit(planned, { done: true });
    const saving = saver.save(5);
    saver.close();
    await saving;
    expect(onSaved).not.toHaveBeenCalled();
    expect(guarded()).toBe(false);
  });
});
