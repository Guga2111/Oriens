import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { clearLiveSessions } from '@/lib/live-session';
import HealthLiveWorkoutPage from '@/pages/HealthLiveWorkoutPage';
import type { SetValues, WorkoutSession } from '@/types/health';
import { freeSession, visualSession } from '../../e2e/visual/workout-fixtures';
import { mockWorkouts, offline, refusal } from './workout-api';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const SETS = /\/sets\/\d+$/;
let reducedMotion = false;
const media = window.matchMedia;

beforeEach(() => {
  reducedMotion = false;
  window.matchMedia = ((query: string) => ({ ...media(query), matches: query.includes('reduced-motion') && reducedMotion, addEventListener: vi.fn(), removeEventListener: vi.fn() })) as typeof window.matchMedia;
});
afterEach(() => {
  // A screen still open would begin another one, tied to the cache of this test.
  cleanup();
  clearLiveSessions();
  window.matchMedia = media;
  Reflect.deleteProperty(navigator, 'wakeLock');
  vi.useRealTimers();
});

const openRoute = (id: number | string) => renderWork(
  <><Routes><Route path="/health/workouts/live/:sessionId" element={<HealthLiveWorkoutPage />} /><Route path="*" element={<p>Outra tela</p>} /></Routes><Toaster /></>,
  `/health/workouts/live/${id}`,
);
async function open(session: WorkoutSession = visualSession()) {
  const api = mockWorkouts({ session });
  const view = openRoute(session.id);
  await screen.findByRole('button', { name: 'Minimizar treino ao vivo' });
  return { api, user: userEvent.setup(), ...view };
}
const weight = (position: number) => screen.getByLabelText<HTMLInputElement>(`Carga da série ${position} em kg`);
const mark = (position: number) => screen.getByRole('button', { name: `Marcar série ${position}` });
async function type(user: ReturnType<typeof userEvent.setup>, input: HTMLElement, text: string) {
  await user.clear(input);
  await user.type(input, text);
}
const unsaved = () => screen.queryAllByRole('alert').find(alert => alert.textContent?.includes('não foi salva'));

describe('marcar séries', () => {
  it('traz a carga da última vez, e um toque salva a série inteira e começa o descanso sem esperar a rede', async () => {
    const { api, user } = await open();
    expect(screen.getByText('75kg × 8')).toBeVisible();
    expect(weight(4)).toHaveValue('75');
    let answer = () => {};
    api.once('PUT', SETS, () => new Promise<undefined>(resolve => { answer = () => resolve(undefined); }));
    await user.click(mark(4));
    expect(screen.getByRole('timer', { name: 'Descanso entre séries' })).toBeVisible();
    await waitFor(() => expect(api.callsTo('PUT', SETS)).toHaveLength(1));
    const [call] = api.callsTo('PUT', SETS);
    expect(call.body).toEqual({ type: 'FAILURE', weightKg: 75, reps: 8, rir: null, done: true });
    expect(call.headers['If-Match']).toBe('"0"');
    await act(async () => answer());
    // The exercise stays on screen, and the next one is a touch away.
    expect(screen.getByRole('heading', { level: 2, name: 'Puxada frontal na polia' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Próximo: Remada curvada com barra' })).toBeVisible();
    expect(screen.getByText('4/13')).toBeInTheDocument();
  });

  it('mostra a série que não foi salva, guarda o digitado e salva uma vez só ao repetir', async () => {
    const { api, user } = await open();
    api.once('PUT', SETS, () => { throw offline(); });
    await type(user, weight(4), '72,5');
    await user.click(mark(4));
    await waitFor(() => expect(unsaved()).toBeVisible());
    expect(screen.getByRole('timer')).toBeVisible();
    const notice = unsaved()!;
    expect(notice).toHaveTextContent('Série 4 de Puxada frontal na polia não foi salva.');
    await user.click(within(notice).getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(api.fake.session!.exercises[0].sets[3]).toMatchObject({ weightKg: 72.5, done: true }));
    expect(unsaved()).toBeUndefined();
    expect(api.fake.session!.exercises[0].sets).toHaveLength(4);
    expect(weight(4)).toHaveValue('72,5');
  });

  it('não volta por um instante ao que era quando a resposta chega', async () => {
    const { api, user } = await open();
    await user.click(screen.getByRole('radio', { name: /^2, Remada/ }));
    const button = mark(1);
    const seen: (string | null)[] = [];
    const observer = new MutationObserver(() => seen.push(button.getAttribute('aria-pressed')));
    observer.observe(button, { attributes: true, attributeFilter: ['aria-pressed'] });
    fireEvent.click(button);
    await waitFor(() => expect(api.fake.session!.exercises[1].sets[0].done).toBe(true));
    await new Promise(resolve => setTimeout(resolve, 30));
    observer.disconnect();
    expect(seen).toEqual(['true']);
  });

  it('avisa antes de sair da página só enquanto há algo por salvar', async () => {
    const { api, user } = await open();
    const leaving = () => { const event = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(event); return event.defaultPrevented; };
    expect(leaving()).toBe(false);
    api.once('PUT', SETS, () => { throw offline(); });
    await user.click(mark(4));
    await waitFor(() => expect(unsaved()).toBeVisible());
    expect(leaving()).toBe(true);
    await user.click(within(unsaved()!).getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(unsaved()).toBeUndefined());
    expect(leaving()).toBe(false);
  });

  it('no conflito de versão mostra os dois valores e deixa a pessoa escolher', async () => {
    const { api, user } = await open();
    api.once('PUT', SETS, () => {
      const { session } = api.fake;
      const [first, ...rest] = session!.exercises;
      api.fake.session = { ...session!, version: session!.version + 1, exercises: [{ ...first, sets: first.sets.map((set, index) => (index === 3 ? { ...set, weightKg: 60, version: 1 } : set)) }, ...rest] };
      throw refusal(409, { code: 'VERSION_CONFLICT' });
    });
    await type(user, weight(4), '80');
    await user.click(mark(4));
    await user.click(within(await waitFor(() => { const alert = unsaved(); expect(alert).toBeDefined(); return alert!; })).getByRole('button', { name: 'Ver' }));
    expect(screen.getByText(/Lá está 60kg × 8/)).toBeVisible();
    expect(weight(4)).toHaveValue('80');
    await user.click(screen.getByRole('button', { name: 'Manter o meu' }));
    await waitFor(() => expect(api.fake.session!.exercises[0].sets[3]).toMatchObject({ weightKg: 80, done: true, version: 2 }));
  });

  it('pede a carga quando a série nunca teve uma', async () => {
    const session = visualSession();
    const [first] = session.exercises;
    const { api, user } = await open({ ...session, exercises: [{ ...first, last: null, sets: first.sets.map(set => ({ ...set, weightKg: null, done: false })) }] });
    await user.click(mark(1));
    expect(screen.getByText('Informe a carga. Sem carga, use 0.')).toBeVisible();
    expect(weight(1)).toHaveFocus();
    expect(api.callsTo('PUT', SETS)).toEqual([]);
  });

  it('usa teclado numérico nos campos', async () => {
    await open();
    expect(weight(4)).toHaveAttribute('inputmode', 'decimal');
    expect(screen.getByLabelText('Repetições da série 4')).toHaveAttribute('inputmode', 'numeric');
  });
});

describe('recordes', () => {
  const party = () => screen.queryByRole('dialog', { name: /^Parabéns, novo PR!/ });

  it('comemora a carga nova com o ganho, devolve o foco ao fechar e não repete ao desmarcar e marcar', async () => {
    const { user } = await open();
    await type(user, weight(4), '77,5');
    await user.click(mark(4));
    const dialog = await screen.findByRole('dialog', { name: /^Parabéns, novo PR!/ });
    expect(dialog).toHaveAccessibleDescription(/Puxada frontal na polia, 77,5 kg por 8 repetições:\s*\+2,5 kg sobre o recorde de 75 kg/);
    expect(within(dialog).getByRole('button', { name: 'Continuar treino' })).toHaveFocus();
    await user.keyboard('{Escape}');
    await waitFor(() => expect(party()).toBeNull());
    expect(document.activeElement).not.toBe(document.body);
    expect(screen.getByRole('timer')).toBeVisible();

    await user.click(mark(4));
    await waitFor(() => expect(mark(4)).toHaveAttribute('aria-pressed', 'false'));
    await user.click(mark(4));
    await waitFor(() => expect(mark(4)).toHaveAttribute('aria-pressed', 'true'));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); });
    expect(party()).toBeNull();
  });

  it('fecha sozinha depois de 5 segundos', async () => {
    await open();
    fireEvent.change(weight(4), { target: { value: '80' } });
    vi.useFakeTimers();
    fireEvent.click(mark(4));
    await act(() => vi.advanceTimersByTimeAsync(100));
    expect(party()).toBeVisible();
    await act(() => vi.advanceTimersByTimeAsync(5_500));
    expect(party()).toBeNull();
  });

  it('só avisa o recorde de 1RM, e nada no aquecimento nem na primeira vez', async () => {
    const session = visualSession();
    const debut = { ...session.exercises[1], bestBefore: null, last: null };
    const { user } = await open({ ...session, exercises: [session.exercises[0], debut] });
    await type(user, screen.getByLabelText('Repetições da série 4'), '12');
    await user.click(mark(4));
    expect(await screen.findByText('Novo PR em Puxada frontal na polia! 1RM estimado: 105,0 kg')).toBeVisible();

    await user.click(screen.getByRole('radio', { name: /^2, Remada/ }));
    await type(user, weight(1), '200');
    await user.click(mark(1));
    await type(user, weight(2), '220');
    await user.click(mark(2));
    await waitFor(() => expect(mark(2)).toHaveAttribute('aria-pressed', 'true'));
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); });
    expect(party()).toBeNull();
    expect(screen.queryByText(/Novo PR em Remada/)).toBeNull();
  });
});

describe('descanso', () => {
  it('conta pelo fim, ajusta, e avisa quando termina mesmo depois de um tempo parado', async () => {
    await open();
    vi.useFakeTimers();
    fireEvent.click(mark(4));
    const timer = screen.getByRole('timer');
    expect(timer).toHaveTextContent('01:30');
    fireEvent.click(screen.getByRole('button', { name: '+15 s no descanso' }));
    expect(timer).toHaveTextContent('01:45');
    fireEvent.click(screen.getByRole('button', { name: '−15 s no descanso' }));
    await act(() => vi.advanceTimersByTimeAsync(30_000));
    expect(timer).toHaveTextContent('01:00');
    vi.setSystemTime(Date.now() + 61_000);
    await act(() => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByText('Descanso terminado')).toBeInTheDocument();
  });

  it('continua ao minimizar e voltar, e não aparece em uma página recarregada', async () => {
    const { user, unmount } = await open();
    await user.click(mark(4));
    unmount();
    const back = openRoute(25);
    expect(await screen.findByRole('timer')).toBeVisible();
    back.unmount();
    act(clearLiveSessions);
    openRoute(25);
    await screen.findByRole('button', { name: 'Minimizar treino ao vivo' });
    expect(screen.queryByRole('timer')).toBeNull();
    expect(screen.getByText('4/13')).toBeInTheDocument();
  });
});

describe('encerrar', () => {
  const finish = async (user: ReturnType<typeof userEvent.setup>) => {
    await user.click(screen.getByRole('button', { name: 'Finalizar' }));
    await user.click(within(await screen.findByRole('dialog', { name: 'Encerrar com 10 séries pendentes?' })).getByRole('button', { name: 'Encerrar agora' }));
  };

  it('com movimento reduzido vai direto ao resultado', async () => {
    reducedMotion = true;
    const { user } = await open();
    await finish(user);
    expect(await screen.findByText('Exercícios realizados')).toBeVisible();
    expect(screen.queryByRole('heading', { name: 'Treino concluído' })).toBeNull();
    expect(screen.getByText('+75 kg')).toBeVisible();
    expect(screen.getByText('de 12')).toBeVisible();
  });

  it('comemora uma vez ao encerrar, e reaberto vai ao resultado', async () => {
    const { user, unmount } = await open();
    await finish(user);
    expect(await screen.findByRole('heading', { name: 'Treino concluído' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(await screen.findByText('Exercícios realizados')).toBeVisible();
    unmount();
    act(clearLiveSessions);
    openRoute(25);
    expect(await screen.findByText('Exercícios realizados')).toBeVisible();
    expect(screen.queryByText('de 12')).toBeNull();
  });

  it('não encerra por cima de uma série que não foi salva e diz qual é', async () => {
    const { api, user } = await open();
    api.always('PUT', SETS, () => { throw offline(); });
    await user.click(mark(4));
    await waitFor(() => expect(unsaved()).toBeVisible());
    await user.click(screen.getByRole('button', { name: 'Finalizar' }));
    await user.click(await screen.findByRole('button', { name: 'Encerrar agora' }));
    expect(await screen.findByText('O treino continua aberto: a série 4 de Puxada frontal na polia não foi salva.')).toBeVisible();
    expect(api.callsTo('POST', /\/finish$/)).toEqual([]);
    expect(weight(4)).toHaveValue('75');
  });

  it('corrige uma série do treino encerrado e pede confirmação para tirar', async () => {
    reducedMotion = true;
    const { api, user } = await open();
    await finish(user);
    await user.click(await screen.findByRole('button', { name: 'Editar sessão' }));
    await type(user, weight(2), '70');
    await user.tab();
    await waitFor(() => expect(api.fake.session!.exercises[0].sets[1]).toMatchObject({ weightKg: 70, done: true }));
    await user.click(screen.getByRole('button', { name: 'Remover série 3' }));
    const ask = await screen.findByRole('dialog', { name: 'Excluir a série 3?' });
    expect(api.callsTo('DELETE', SETS)).toEqual([]);
    await user.click(within(ask).getByRole('button', { name: 'Excluir série' }));
    await waitFor(() => expect(api.fake.session!.exercises[0].sets).toHaveLength(2));
  });
});

describe('exercícios do treino', () => {
  it('troca o exercício e mantém as séries feitas no anterior', async () => {
    const { api, user } = await open();
    await user.click(screen.getByRole('button', { name: 'Substituir ou tirar Puxada frontal na polia' }));
    const list = await screen.findByRole('list', { name: 'Exercícios para trocar' });
    await user.click(within(list).getByRole('button', { name: /Remada baixa/ }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Remada baixa na polia' })).toBeVisible();
    const [call] = api.callsTo('PUT', /\/exercises\/\d+$/);
    expect(call).toMatchObject({ body: { exercise: { source: 'CATALOG', id: 52 } }, headers: { 'If-Match': '"3"' } });
    expect(api.fake.session!.exercises[0].sets.every(({ done }) => done)).toBe(true);
  });

  it('adiciona na ordem escolhida ao treino livre vazio', async () => {
    const { api, user } = await open(freeSession());
    await user.click(screen.getByRole('button', { name: 'Adicionar exercícios' }));
    const list = within(await screen.findByRole('list', { name: 'Exercícios encontrados' }));
    await user.click(list.getByRole('button', { name: /Supino reto/ }));
    await user.click(list.getByRole('button', { name: /Agachamento livre/ }));
    await user.click(screen.getByRole('button', { name: 'Adicionar 2 exercícios' }));
    expect(await screen.findByRole('heading', { level: 2, name: 'Supino reto com barra' })).toBeVisible();
    const [call] = api.callsTo('POST', /\/exercises$/);
    expect(call.body).toEqual({ exercises: [{ source: 'CATALOG', id: 11 }, { source: 'CATALOG', id: 10 }] });
    expect(call.headers['Idempotency-Key']).toBeTruthy();
  });
});

describe('sair e abrir', () => {
  it('sair do treino livre vazio encerra a sessão, e o com exercícios fica aberto', async () => {
    const empty = await open(freeSession());
    await empty.user.click(screen.getByRole('button', { name: 'Minimizar treino ao vivo' }));
    await waitFor(() => expect(empty.api.callsTo('POST', /\/26\/finish$/)).toHaveLength(1));
    empty.unmount();

    const full = await open();
    await full.user.click(screen.getByRole('button', { name: 'Minimizar treino ao vivo' }));
    expect(screen.getByText('Outra tela')).toBeVisible();
    await act(async () => { await new Promise(resolve => setTimeout(resolve, 30)); });
    expect(full.api.callsTo('POST', /\/finish$/)).toEqual([]);
  });

  it('descartar duas vezes não é erro', async () => {
    const { api, user } = await open(freeSession());
    api.once('POST', /\/finish$/, () => { throw refusal(404); });
    await user.click(screen.getByRole('button', { name: 'Descartar' }));
    expect(await screen.findByText('Outra tela')).toBeVisible();
    expect(screen.getByText('Treino descartado. Nenhuma série foi feita.')).toBeVisible();
  });

  it.each(['99', 'abc'])('diz que o treino %s não existe', async id => {
    mockWorkouts();
    openRoute(id);
    expect(await screen.findByText('Este treino não existe')).toBeVisible();
    expect(screen.getByRole('link', { name: 'Ir para Treinos' })).toHaveAttribute('href', '/health/workouts');
  });

  it('sem Screen Wake Lock, ou com a recusa do aparelho, o treino segue', async () => {
    const first = await open();
    expect(screen.queryByRole('button', { name: 'Manter tela acesa' })).toBeNull();
    await first.user.click(mark(4));
    expect(screen.getByRole('timer')).toBeVisible();
    first.unmount();
    act(clearLiveSessions);

    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request: vi.fn().mockRejectedValue(new Error('denied')) } });
    const { api, user } = await open();
    expect(screen.getByRole('button', { name: 'Manter tela acesa' })).toBeVisible();
    await user.click(mark(4));
    await waitFor(() => expect((api.callsTo('PUT', SETS)[0].body as SetValues).done).toBe(true));
  });

  it('mantém a tela acesa só enquanto o treino está aberto', async () => {
    const release = vi.fn().mockResolvedValue(undefined);
    const request = vi.fn().mockResolvedValue({ released: false, release, addEventListener: vi.fn() });
    Object.defineProperty(navigator, 'wakeLock', { configurable: true, value: { request } });
    const { unmount } = await open();
    await waitFor(() => expect(request).toHaveBeenCalledWith('screen'));
    unmount();
    expect(release).toHaveBeenCalled();
  });
});
