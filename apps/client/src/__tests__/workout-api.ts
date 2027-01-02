import { AxiosError, AxiosHeaders } from 'axios';
import { vi } from 'vitest';
import api from '@/services/api';
import { fakeDiet, type DietOptions } from '../../e2e/visual/diet-fixtures';
import { fakeWorkouts, type FakeWorkouts } from '../../e2e/visual/workout-fixtures';
import { completeProfile, visualHealth } from '../../e2e/visual/health-fixtures';

type Method = 'GET' | 'POST' | 'PUT' | 'DELETE';
export interface Call { method: Method; path: string; body: unknown; headers: Record<string, string>; params?: Record<string, string>; signal?: AbortSignal }
type Handler = (call: Call) => unknown;
type Fake = { answer: (method: string, path: string, params: URLSearchParams, body: unknown, version: number, key?: string) => { status: number; body: unknown } | undefined };

export const refusal = (status: number, data: unknown = {}) =>
  new AxiosError('refused', String(status), undefined, undefined, { status, statusText: '', data, headers: {}, config: { headers: new AxiosHeaders() } });
export const offline = () => new AxiosError('Network Error', 'ERR_NETWORK');

/**
 * Answers the mocked `@/services/api` with the same fake of the screenshots. `next` takes over the calls of a route, once or
 * always: what it returns is the answer, what it throws is the failure, and undefined lets the fake answer.
 */
function mockApi(fake: Fake) {
  const calls: Call[] = [];
  const handlers: { method: Method; path: RegExp; run: Handler; once: boolean }[] = [];
  const request = async (method: Method, url: string, body: unknown, config: { params?: Record<string, string>; headers?: Record<string, string>; signal?: AbortSignal } = {}) => {
    const path = url.replace('/health', '');
    const call = { method, path, body, headers: config.headers ?? {}, params: config.params, signal: config.signal };
    calls.push(call);
    const at = handlers.findIndex(handler => handler.method === method && handler.path.test(path));
    if (at >= 0) {
      const { run, once } = handlers[at];
      if (once) handlers.splice(at, 1);
      const data = await run(call);
      if (data !== undefined) return { data };
    }
    if (path === '/summary') return { data: visualHealth };
    if (path === '/profile') return { data: completeProfile };
    const answer = fake.answer(method, path, new URLSearchParams(config.params), body, Number(call.headers['If-Match']?.replaceAll('"', '') ?? 0), call.headers['Idempotency-Key']);
    if (!answer) throw refusal(404);
    if (answer.status >= 400) throw refusal(answer.status, answer.body);
    return { data: answer.body };
  };
  vi.mocked(api.get).mockImplementation((url, config) => request('GET', url, undefined, config as never) as never);
  vi.mocked(api.delete).mockImplementation((url, config) => request('DELETE', url, undefined, config as never) as never);
  vi.mocked(api.post).mockImplementation((url, body, config) => request('POST', url, body, config as never) as never);
  vi.mocked(api.put).mockImplementation((url, body, config) => request('PUT', url, body, config as never) as never);
  const on = (method: Method, path: RegExp, run: Handler, once: boolean) => { handlers.push({ method, path, run, once }); };
  return {
    calls,
    callsTo: (method: Method, path: RegExp) => calls.filter(call => call.method === method && path.test(call.path)),
    once: (method: Method, path: RegExp, run: Handler) => on(method, path, run, true),
    always: (method: Method, path: RegExp, run: Handler) => on(method, path, run, false),
  };
}

export function mockWorkouts(options: Parameters<typeof fakeWorkouts>[0] = {}) {
  const fake: FakeWorkouts = fakeWorkouts(options);
  return { fake, ...mockApi(fake) };
}
export function mockDiet(options: DietOptions = {}) {
  const fake = fakeDiet(options);
  return { fake, ...mockApi(fake) };
}
