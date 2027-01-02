import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { Route, Routes, useLocation } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import HealthEvolutionPage from '@/pages/HealthEvolutionPage';
import api from '@/services/api';
import type { HealthEvolution, HealthProfile, HealthWeightHistory } from '@/types/health';
import { evolutionProfile, fakeEvolution } from '../../e2e/visual/evolution-fixtures';
import { dismissedProfile, visualHealth, visualPlan } from '../../e2e/visual/health-fixtures';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const put = vi.mocked(api.put);
const post = vi.mocked(api.post);
const remove = vi.mocked(api.delete);

type Options = { params?: Record<string, string>; headers?: Record<string, string> };
let server: ReturnType<typeof fakeEvolution>;
let profile: HealthProfile;
/** Changes what the API says about the evolution, for what the fixture does not have. */
let adjust: (evolution: HealthEvolution) => HealthEvolution;

function refusal(status: number, data: unknown = {}) {
  return new AxiosError('refused', String(status), undefined, undefined, { status, statusText: '', data, headers: {}, config: { headers: new AxiosHeaders() } });
}
const offline = () => new AxiosError('Network Error', 'ERR_NETWORK');

/** The same small API of the screenshots, which keeps the weighings. */
function ask(method: string, url: string, body?: unknown, { params = {}, headers = {} }: Options = {}) {
  const path = url.replace('/health', '');
  if (path === '/summary') return { data: visualHealth };
  if (path === '/profile' && method === 'GET') return { data: profile };
  if (path === '/profile/plan-preview') return { data: { ...visualPlan, kcal: (body as { manualKcal?: number }).manualKcal ?? visualPlan.kcal } };
  const answer = server.answer(method, path, new URLSearchParams(params), body, Number(headers['If-Match']?.replace(/"/g, '') ?? 0));
  if (!answer) throw new Error(`Unexpected ${method} ${url}`);
  if (answer.status >= 400) throw refusal(answer.status, answer.body);
  return { data: path === '/evolution' ? adjust(answer.body as HealthEvolution) : answer.body };
}
const reads = (path: string) => get.mock.calls.filter(([url]) => url === path).map(call => (call[1] as Options).params!);
const weightsNow = () => (server.answer('GET', '/weights', new URLSearchParams({ startDate: '2026-11-26', endDate: '2026-12-25' }), null, 0)!.body as HealthWeightHistory).weights;

beforeEach(() => {
  window.innerWidth = 1440;
  server = fakeEvolution();
  profile = evolutionProfile;
  adjust = evolution => evolution;
  get.mockImplementation(async (url, options) => ask('GET', url, undefined, options as Options));
  post.mockImplementation(async (url, body, options) => ask('POST', url, body, options as Options));
  put.mockImplementation(async (url, body, options) => ask('PUT', url, body, options as Options));
  remove.mockImplementation(async (url, options) => ask('DELETE', url, undefined, options as Options));
});

const Address = () => <output data-testid="address">{useLocation().search}</output>;
async function open(route = '/health/evolution', ready = () => screen.findByRole('slider', { name: /^Dia mostrado/ })) {
  const view = renderWork(<><Routes><Route path="/health/evolution" element={<HealthEvolutionPage />} /></Routes><Address /><Toaster /></>, route);
  await ready();
  return { user: userEvent.setup(), ...view };
}
const day = () => screen.getByRole('slider', { name: /^Dia mostrado/ });
const history = () => screen.getByRole('region', { name: 'Histórico de peso e meta física' });

describe('Evolução', () => {
  it('mostra números, síntese, gráfico, exercícios, músculos, mapa e pesagens com três consultas', async () => {
    const { container } = await open();
    await within(history()).findByText('25 dez (hoje)');
    for (const name of ['Números do período', 'Síntese do período', 'Força por exercício', 'Carga por treino', 'Séries por músculo', 'Consistência de treinos (52 semanas)']) {
      expect(screen.getByRole('region', { name })).toBeVisible();
    }
    expect(reads('/health/evolution').map(({ startDate }) => startDate).sort()).toEqual(['2025-12-26', '2026-11-26']);
    expect(reads('/health/weights')).toEqual([{ startDate: '2026-11-26', endDate: '2026-12-25' }]);
    expect(container.innerHTML).not.toMatch(/destructive|text-negative|bg-negative/);
  });

  it('percorre os dias pelo teclado e diz os três valores juntos', async () => {
    await open();
    expect(day()).toHaveAttribute('aria-valuetext', expect.stringMatching(/^sexta-feira, 25 de dezembro: tendência .+ kg; balança 80,8 kg; calorias 1\.010 kcal até agora, meta de 2\.200; sem treino$/));
    fireEvent.keyDown(day(), { key: 'Home' });
    expect(day()).toHaveAttribute('aria-valuenow', '0');
    expect(day()).toHaveAttribute('aria-valuetext', expect.stringContaining('quinta-feira, 26 de novembro'));
    fireEvent.keyDown(day(), { key: 'ArrowLeft' });
    expect(day()).toHaveAttribute('aria-valuenow', '0');
    fireEvent.keyDown(day(), { key: 'ArrowRight' });
    expect(day()).toHaveAttribute('aria-valuetext', expect.stringMatching(/27 de novembro.+treino .+, volume de/));
    fireEvent.keyDown(day(), { key: 'End' });
    expect(day()).toHaveAttribute('aria-valuenow', '29');
  });

  it('mostra o mesmo dia nas três faixas pelo ponteiro e diz a ausência, nunca zero', async () => {
    adjust = evolution => ({ ...evolution, points: evolution.points.map((point, index) => (index === 3 ? { ...point, weightKg: null, trendKg: null, volumeKg: null, intake: { nutrition: null, missing: [] } } : point)) });
    await open();
    for (let step = 0; step < 4; step++) fireEvent.keyDown(day(), { key: step === 0 ? 'Home' : 'ArrowRight' });
    const chart = screen.getByRole('region', { name: 'Peso, calorias e treino no período' });
    expect(within(chart).getAllByText('Sem registro')).toHaveLength(2);
    expect(within(chart).getByText('Sem treino')).toBeVisible();
    expect(chart).not.toHaveTextContent(/(^|\D)0 (kcal|kg)/);

    const lane = day().querySelector<HTMLElement>('.touch-pan-y')!;
    vi.spyOn(lane, 'getBoundingClientRect').mockReturnValue({ left: 0, width: 48 + 300 } as DOMRect);
    fireEvent.pointerMove(lane, { clientX: 44 + 5 * 10 + 5, pointerType: 'mouse' });
    expect(day()).toHaveAttribute('aria-valuenow', '5');
    fireEvent.pointerLeave(lane, { pointerType: 'mouse' });
    expect(day()).toHaveAttribute('aria-valuenow', '3');
    fireEvent.pointerDown(lane, { clientX: 44 + 8 * 10 + 5, pointerType: 'touch' });
    fireEvent.pointerLeave(lane, { pointerType: 'touch' });
    expect(day()).toHaveAttribute('aria-valuenow', '8');
  });

  it('compara hoje com a meta como dia em andamento, e um dia encerrado sem ressalva', async () => {
    await open();
    const chart = screen.getByRole('region', { name: 'Peso, calorias e treino no período' });
    expect(within(chart).getByText('Restam 1.190 kcal hoje')).toBeVisible();
    fireEvent.keyDown(day(), { key: 'ArrowLeft' });
    expect(within(chart).getByText(/^[\d.]+ kcal (abaixo|acima) da meta$/)).toBeVisible();
    expect(day()).toHaveAttribute('aria-valuetext', expect.not.stringContaining('até agora'));
  });

  it('usa a média da API e avisa a soma parcial', async () => {
    adjust = evolution => ({ ...evolution, average: { days: 29, loggedDays: 4, missing: ['PROTEIN'], nutrition: { kcal: 1987, proteinG: 91, carbsG: 210, fatG: 66, fiberG: 28 } } });
    await open();
    const numbers = screen.getByRole('region', { name: 'Números do período' });
    expect(within(numbers).getByText('4/29 dias')).toBeVisible();
    expect(within(numbers).getByText(/Proteína 91 g\/dia, parcial/)).toBeVisible();
    expect(screen.getByText('Média de 1.987 kcal em 4 de 29 dias. São poucos registros: a média vale só para esses dias.')).toBeVisible();
  });

  it('o período fica no endereço, e a resposta atrasada do anterior não entra no lugar', async () => {
    const late: (() => void)[] = [];
    const { user } = await open();
    get.mockImplementation((url, options) => new Promise((resolve, reject) => {
      const answer = () => { try { resolve(ask('GET', url, undefined, options as Options)); } catch (error) { reject(error as Error); } };
      if (url === '/health/evolution' && (options as Options).params!.startDate === '2026-09-27') late.push(answer);
      else answer();
    }));
    await user.click(screen.getByRole('radio', { name: '90d' }));
    expect(screen.getByTestId('address')).toHaveTextContent('?period=90d');
    expect(screen.queryByRole('slider', { name: /^Dia mostrado/ })).not.toBeInTheDocument();
    expect(screen.getByText('Carregando a evolução…')).toBeInTheDocument();
    await user.click(screen.getByRole('radio', { name: '14d' }));
    await waitFor(() => expect(day()).toHaveAttribute('aria-valuemax', '13'));
    await act(async () => late.forEach(answer => answer()));
    expect(day()).toHaveAttribute('aria-valuemax', '13');
    await user.click(screen.getByRole('radio', { name: '30d' }));
    expect(screen.getByTestId('address')).toBeEmptyDOMElement();
  });

  it('em um ano, o mapa aproveita a leitura da tela', async () => {
    await open('/health/evolution?period=1a');
    await screen.findByRole('grid', { name: /^Dias com treino/ });
    expect(reads('/health/evolution')).toHaveLength(1);
  });

  it('conta vazia: cada bloco diz o que falta, sem gráfico nem zero', async () => {
    server = fakeEvolution({ blank: true });
    profile = dismissedProfile;
    await open(undefined, () => screen.findByText('Nada registrado neste período'));
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    for (const text of ['Nenhuma pesagem registrada, então ainda não há tendência.', 'Sem séries com carga neste período', 'Nenhum treino neste período', 'Nenhum treino nas últimas 52 semanas']) {
      expect(await screen.findByText(text)).toBeVisible();
    }
    expect(await screen.findByText('Nenhuma pesagem neste período')).toBeVisible();
    expect(document.body).not.toHaveTextContent(/(^|\D)0 (g|kcal|kg)\b/);
    expect(screen.getAllByRole('button', { name: 'Definir metas' })).toHaveLength(2);
  });

  it('erro com nova tentativa; com dados na tela, só avisa que estão antigos', async () => {
    get.mockImplementation(async (url, options) => { if (url === '/health/evolution') throw refusal(400); return ask('GET', url, undefined, options as Options); });
    const { user, client } = await open(undefined, () => screen.findByText('Não foi possível carregar a evolução'));
    expect(screen.getByText('Não foi possível carregar o mapa de treinos.')).toBeVisible();
    expect(within(history()).getByText('25 dez (hoje)')).toBeVisible();
    // Without the trend, the form would take the account for one with no weighing and ask for the weight.
    expect(within(history()).getByRole('button', { name: 'Editar metas' })).toBeDisabled();
    get.mockImplementation(async (url, options) => ask('GET', url, undefined, options as Options));
    await user.click(screen.getAllByRole('button', { name: 'Tentar de novo' })[0]);
    await waitFor(() => expect(day()).toBeVisible());
    expect(within(history()).getByRole('button', { name: 'Editar metas' })).toBeEnabled();
    get.mockRejectedValue(refusal(400));
    await act(() => client.invalidateQueries());
    expect(await screen.findByText('Não foi possível atualizar. Os dados abaixo podem estar desatualizados.')).toBeVisible();
    expect(day()).toBeVisible();
  });

  it('no celular o mapa só é lido quando a aba Ritmo abre', async () => {
    window.innerWidth = 390;
    const { user } = await open();
    expect(reads('/health/evolution')).toHaveLength(1);
    expect(reads('/health/weights')).toHaveLength(0);
    await user.click(screen.getByRole('tab', { name: 'Ritmo' }));
    await screen.findByRole('grid', { name: /^Dias com treino/ });
    expect(reads('/health/evolution')).toHaveLength(2);
    expect(screen.getByRole('region', { name: 'Séries por músculo' })).toBeVisible();
  });
});

describe('exercícios e mapa', () => {
  it('procura um exercício, inclusive o próprio já excluído e o sem carga', async () => {
    const { user } = await open();
    const load = screen.getByRole('region', { name: 'Carga por treino' });
    expect(within(load).getByRole('button', { name: /^Escolher exercício/ })).not.toHaveTextContent('Prancha');
    await user.click(within(load).getByRole('button', { name: /^Escolher exercício/ }));
    const search = screen.getByRole('searchbox', { name: 'Buscar exercício ou músculo' });
    await user.type(search, 'remada do clube');
    await user.click(screen.getByRole('button', { name: /^Remada do clube \(antiga\)/ }));
    await waitFor(() => expect(within(load).getByRole('table', { name: 'Treinos de Remada do clube (antiga)' })).toBeVisible());
    await user.click(within(load).getByRole('button', { name: /^Escolher exercício/ }));
    await user.click(screen.getByRole('button', { name: /^Prancha/ }));
    expect(await within(load).findByText(/Exercício sem carga/)).toBeVisible();
    expect(within(load).getByRole('slider')).toHaveAttribute('aria-valuetext', expect.stringMatching(/repetições/));
    expect(load).not.toHaveTextContent(/(^|\D)0 kg/);
  });

  it('ordena os treinos pela carga', async () => {
    const { user } = await open();
    const table = within(screen.getByRole('region', { name: 'Carga por treino' })).getByRole('table');
    const loads = () => within(table).getAllByRole('row').slice(1).map(row => parseFloat(within(row).getAllByRole('cell')[0].textContent!.replace(',', '.')));
    await user.click(within(table).getByRole('button', { name: /^Carga/ }));
    expect(loads()).toEqual([...loads()].sort((a, b) => b - a));
  });

  describe('exercício feito ora com carga, ora sem', () => {
    const SQUAT = 'Agachamento livre com barra';
    /** Takes the load from some of the five workouts of the exercise, counted from the oldest. */
    const unload = (...indexes: number[]) => {
      adjust = evolution => ({ ...evolution, records: [], exercises: evolution.exercises.map(one => (one.exercise.name !== SQUAT ? one : {
        ...one, sessions: one.sessions.map((session, index) => (indexes.includes(index)
          ? { ...session, weightKg: 0, volumeKg: 0, estimatedOneRepMaxKg: 0, sets: session.sets.map(({ reps }) => ({ weightKg: 0, reps })) } : session)),
      })) });
    };
    const force = () => screen.getByRole('region', { name: 'Força por exercício' });
    const load = () => screen.getByRole('region', { name: 'Carga por treino' });
    const figure = (label: RegExp) => within(force()).getByText(label).nextElementSibling;
    /** What a screen reader hears in each workout of the chart. */
    const heard = (card: HTMLElement) => {
      const line = within(card).getByRole('slider');
      fireEvent.keyDown(line, { key: 'Home' });
      return Array.from({ length: Number(line.getAttribute('aria-valuemax')) + 1 }, () => {
        const text = line.getAttribute('aria-valuetext')!;
        fireEvent.keyDown(line, { key: 'ArrowRight' });
        return text;
      });
    };

    it.each([
      ['na primeira sessão', [0], '4 dez', '21 dez', '+2,5 kg desde 4 dez'], ['numa do meio', [2], '27 nov', '21 dez', '+5 kg desde 27 nov'], ['na última sessão', [4], '27 nov', '14 dez', '+2,5 kg desde 27 nov'],
    ])('sem carga %s, a sessão só fica na tabela', async (_, indexes, first, last, change) => {
      unload(...indexes);
      await open();
      expect(figure(/^Início/)!.previousElementSibling).toHaveTextContent(`Início (${first})`);
      expect(figure(/^Atual/)!.previousElementSibling).toHaveTextContent(`Atual (${last})`);
      expect(within(force()).getByText('Um treino sem carga não tem 1RM e ficou de fora.')).toBeVisible();
      expect(within(load()).getByText(change)).toBeVisible();
      for (const card of [force(), load()]) {
        const all = heard(card);
        expect(all).toHaveLength(4);
        expect(all.join()).not.toMatch(/ 0(,0)? kg/);
        expect(card).not.toHaveTextContent(/(^|[^\d,.])0(,0)? kg/);
      }
      const rows = within(load()).getAllByRole('row').slice(1);
      expect(rows).toHaveLength(5);
      const [weight, volume, reps] = within(rows[4 - indexes[0]]).getAllByRole('cell');
      expect([weight, volume].map(({ textContent }) => textContent)).toEqual(['—', '—']);
      expect(reps).toHaveTextContent(/^\d+ · \d+/);
    });

    it('só uma sessão com carga: mostra o valor dela, sem comparar', async () => {
      unload(0, 1, 3, 4);
      await open();
      expect(figure(/^Início/)!.previousElementSibling).toHaveTextContent('Início (9 dez)');
      expect(figure(/^Variação/)).toHaveTextContent('—');
      for (const card of [force(), load()]) {
        expect(heard(card)).toEqual([expect.stringContaining('9 dez')]);
        expect(card).not.toHaveTextContent(/desde/);
      }
      expect(within(force()).getByText('4 treinos sem carga não têm 1RM e ficaram de fora.')).toBeVisible();
      expect(within(load()).getAllByRole('row')).toHaveLength(6);
    });
  });

  it('o mapa tem uma parada de Tab, anda pelas setas e diz cada dia', async () => {
    const { user } = await open();
    const grid = await screen.findByRole('grid', { name: /^Dias com treino/ });
    const region = screen.getByRole('region', { name: 'Consistência de treinos (52 semanas)' });
    expect(within(grid).getAllByRole('gridcell').filter(cell => cell.tabIndex === 0)).toHaveLength(1);
    const today = within(grid).getByRole('gridcell', { name: 'sexta-feira, 25 de dezembro de 2026: Sem treino' });
    act(() => today.focus());
    await user.keyboard('{ArrowRight}{ArrowDown}');
    expect(today).toHaveFocus();
    await user.keyboard('{ArrowLeft}{ArrowLeft}{ArrowUp}{ArrowUp}{ArrowUp}{ArrowUp}{Home}{End}{ArrowUp}{ArrowUp}');
    expect(document.activeElement).toHaveAccessibleName(/^sexta-feira, 11 de dezembro de 2026: /);
    const twice = within(grid).getByRole('gridcell', { name: /^segunda-feira, 14 de dezembro/ });
    expect(twice).toHaveAccessibleName(/ e .*Core em casa|Core em casa e /);
    await user.click(twice);
    expect(region).toHaveTextContent(/14 dez · .*Core em casa/);
    fireEvent.pointerLeave(grid.parentElement!, { pointerType: 'mouse' });
    expect(region).toHaveTextContent(/treinos · média de .+ por semana desde/);
  });
});

describe('corrigir e excluir pesagem', () => {
  async function edit(text: string) {
    const view = await open();
    await within(history()).findByText('24 dez');
    await view.user.click(within(history()).getByRole('button', { name: 'Corrigir pesagem de 24 dez' }));
    const dialog = screen.getByRole('dialog', { name: 'Corrigir pesagem' });
    const field = within(dialog).getByLabelText('Peso na balança, em quilos');
    await view.user.clear(field);
    await view.user.type(field, text);
    return { ...view, dialog, field, save: within(dialog).getByRole('button', { name: 'Salvar correção' }) };
  }
  const yesterday = () => weightsNow().find(({ weighedOn }) => weighedOn === '2026-12-24')!;

  it('um duplo clique corrige uma vez, mantém a observação e relê gráfico, mapa, lista e Resumo', async () => {
    const before = yesterday();
    const { user, save, client } = await edit('79,25');
    client.setQueryData(['health', 7, 'summary'], visualHealth);
    get.mockClear();
    await user.dblClick(save);
    expect(await screen.findByText('Pesagem corrigida')).toBeVisible();
    expect(put).toHaveBeenCalledTimes(1);
    expect(put).toHaveBeenCalledWith(`/health/weights/${before.id}`, { weightKg: 79.25, note: 'Em jejum' }, { headers: { 'If-Match': '"0"' } });
    await waitFor(() => expect(within(history()).getByText('balança 79,25 kg')).toBeVisible());
    expect(reads('/health/evolution').length).toBeGreaterThan(0);
    expect(yesterday().trendKg).not.toBe(before.trendKg);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Corrigir pesagem de 24 dez' })).toHaveFocus());
  });

  it('no conflito mantém o que foi digitado, e o que não foi tocado segue a API', async () => {
    const { user, dialog, field, save } = await edit('79,3');
    server.answer('PUT', `/weights/${yesterday().id}`, new URLSearchParams(), { weightKg: 90, note: 'De outro lugar' }, 0);
    await user.click(save);
    expect(await within(dialog).findByText(/Esta pesagem mudou em outro lugar/)).toBeVisible();
    expect(field).toHaveValue('79,3');
    await user.click(save);
    await waitFor(() => expect(dialog).not.toBeInTheDocument());
    expect(yesterday()).toMatchObject({ weightKg: 79.3, note: 'De outro lugar', version: 2 });
  });

  it('se ela já foi excluída, diz e não deixa salvar', async () => {
    const { user, dialog, save } = await edit('79,3');
    server.answer('DELETE', `/weights/${yesterday().id}`, new URLSearchParams(), null, 0);
    await user.click(save);
    expect(await within(dialog).findByText(/já foi excluída em outro lugar/)).toBeVisible();
    expect(within(dialog).queryByRole('button', { name: 'Salvar correção' })).not.toBeInTheDocument();
    await user.click(within(dialog).getByRole('button', { name: 'Fechar', hidden: false }));
    await waitFor(() => expect(within(history()).queryByText('24 dez')).not.toBeInTheDocument());
  });

  it('numa queda nada parece salvo; um peso fora da faixa nem é enviado', async () => {
    const { user, dialog, field, save } = await edit('900');
    await user.click(save);
    expect(field).toHaveAttribute('aria-invalid', 'true');
    expect(put).not.toHaveBeenCalled();
    await user.clear(field);
    await user.type(field, '79,3');
    put.mockRejectedValueOnce(offline());
    await user.click(save);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent(/digitou continua aqui/);
    expect(field).toHaveValue('79,3');
    expect(save).toHaveTextContent('Salvar correção');
    expect(yesterday().weightKg).not.toBe(79.3);
  });

  it('pergunta antes de excluir; no conflito pede de novo, com a versão nova', async () => {
    const { user } = await open();
    await user.click(await screen.findByRole('button', { name: 'Excluir pesagem de 24 dez' }));
    const dialog = screen.getByRole('alertdialog', { name: 'Excluir pesagem?' });
    expect(remove).not.toHaveBeenCalled();
    const { id } = yesterday();
    server.answer('PUT', `/weights/${id}`, new URLSearchParams(), { weightKg: 90 }, 0);
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('Isto mudou em outro lugar');
    await user.click(within(dialog).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText('Pesagem excluída')).toBeVisible();
    expect(remove.mock.calls.map(call => (call[1] as Options).headers)).toEqual([{ 'If-Match': '"0"' }, { 'If-Match': '"1"' }]);
    await waitFor(() => expect(within(history()).queryByText('24 dez')).not.toBeInTheDocument());
  });
});

describe('o dia vira com um diálogo aberto', () => {
  /** The summary of the next day; `reading` is what the new period does. */
  let isNextDay: boolean;
  const turn = async (reading: 'late' | 'refused' | 'no day') => {
    isNextDay = true;
    get.mockImplementation(async (url, options) => {
      if (url === '/health/summary') { if (reading === 'no day') throw refusal(400); return { data: { ...visualHealth, date: '2026-12-26' } }; }
      if (url === '/health/evolution' && (options as Options).params!.endDate === '2026-12-26') { if (reading === 'refused') throw refusal(400); return new Promise(() => {}); }
      return ask('GET', url, undefined, options as Options);
    });
    vi.setSystemTime(new Date('2026-12-26T03:00:05Z'));
    await act(async () => { fireEvent.focus(window); });
    if (reading !== 'no day') await waitFor(() => expect(reads('/health/evolution').some(({ endDate }) => endDate === '2026-12-26')).toBe(true));
    else await waitFor(() => expect(get.mock.calls.filter(([url]) => url === '/health/summary')).toHaveLength(2));
    await act(async () => {});
  };
  beforeEach(() => { isNextDay = false; vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-26T02:59:00Z') }); });
  afterEach(() => { expect(isNextDay).toBe(true); vi.useRealTimers(); });

  it.each(['late', 'refused', 'no day'] as const)('Pesar mantém o que foi digitado e grava na data que mostra (%s)', async reading => {
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Pesar: registrar pesagem' }));
    const field = screen.getByLabelText('Peso na balança, em quilos');
    await user.clear(field);
    await user.type(field, '77,7');
    await turn(reading);
    const [date, shown] = reading === 'no day' ? ['2026-12-25', 'Hoje, 25 dez'] : ['2026-12-26', 'Hoje, 26 dez'];
    const dialog = screen.getByRole('dialog', { name: 'Registrar pesagem' });
    expect(dialog).toHaveTextContent(shown);
    expect(screen.getByLabelText('Peso na balança, em quilos')).toHaveValue('77,7');
    post.mockImplementation(async (url, body, options) => (url === '/health/weights' ? { data: {} } : ask('POST', url, body, options as Options)));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pesagem' }));
    await waitFor(() => expect(post.mock.calls.find(([url]) => url === '/health/weights')?.[1]).toEqual({ weightKg: 77.7, weighedOn: date }));
  });

  it.each(['late', 'refused', 'no day'] as const)('Editar metas continua no mesmo passo, sem pedir o peso (%s)', async reading => {
    const { user } = await open();
    await user.click(await screen.findByRole('button', { name: 'Editar metas' }));
    await user.clear(screen.getByLabelText('Altura'));
    await user.type(screen.getByLabelText('Altura'), '181');
    await turn(reading);
    expect(screen.getByRole('dialog', { name: 'Sobre você' })).toHaveTextContent('Perfil e metas · 1 de 4');
    expect(screen.getByLabelText('Altura')).toHaveValue('181');
    expect(screen.queryByLabelText('Peso de hoje')).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(screen.getByText(/^Tendência de hoje: 80,\d+ kg$/)).toBeVisible();
  });
});

describe('meta física', () => {
  it('a menos de 100 g da meta, não diz que faltam 0,0 kg', async () => {
    adjust = evolution => ({ ...evolution, weight: { ...evolution.weight, latest: { ...evolution.weight.latest!, trendKg: 76.04 } } });
    await open();
    expect(screen.getByText('Falta menos de 0,1 kg')).toBeVisible();
  });
});

describe('editar metas', () => {
  const next = (name = 'Continuar') => screen.getByRole('button', { name });
  async function toPlan(change: (user: ReturnType<typeof userEvent.setup>) => Promise<void> = async () => {}) {
    const view = await open();
    await view.user.click(await screen.findByRole('button', { name: 'Editar metas' }));
    await view.user.click(next());
    await view.user.click(next());
    await change(view.user);
    await view.user.click(next());
    await screen.findByRole('dialog', { name: 'Seu plano' });
    return view;
  }

  it('abre com o que está salvo, mostra o plano antes de salvar e não registra pesagem', async () => {
    profile = { ...evolutionProfile, version: 3, profile: { ...evolutionProfile.profile!, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: null } };
    put.mockResolvedValue({ data: profile });
    const { user } = await open();
    await user.click(await screen.findByRole('button', { name: 'Editar metas' }));
    expect(screen.getByRole('dialog', { name: 'Sobre você' })).toHaveTextContent('Perfil e metas · 1 de 4');
    expect(screen.getByLabelText('Altura')).toHaveValue(String(profile.profile!.heightCm));
    expect(screen.queryByLabelText('Peso de hoje')).not.toBeInTheDocument();
    await user.click(next());
    await user.click(next());
    expect(screen.getByText(/^Tendência de hoje: 80,\d+ kg$/)).toBeVisible();
    await user.clear(screen.getByLabelText('Peso desejado'));
    await user.type(screen.getByLabelText('Peso desejado'), '75');
    await user.click(next());
    expect(await screen.findByRole('dialog', { name: 'Seu plano' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Calorias por dia' })).toHaveValue('2.430');
    expect(put).not.toHaveBeenCalled();
    await user.click(next('Salvar metas'));
    expect(await screen.findByText('Metas salvas')).toBeVisible();
    const [, body, options] = put.mock.calls[0];
    expect(body).toEqual({ sex: profile.profile!.sex, birthDate: profile.profile!.birthDate, heightCm: profile.profile!.heightCm, activityLevel: profile.profile!.activityLevel, goal: 'LOSE', targetWeightKg: 75, weeklyPaceKg: 0.25 });
    expect(options).toEqual({ headers: { 'If-Match': '"3"' } });
  });

  it('respeita as calorias ajustadas à mão quando outra resposta muda', async () => {
    profile = { ...evolutionProfile, profile: { ...evolutionProfile.profile!, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: 2100 } };
    await toPlan(async user => { await user.click(screen.getByRole('radio', { name: '0,5 kg' })); });
    await waitFor(() => expect(screen.getByRole('textbox', { name: 'Calorias por dia' })).toHaveValue('2.100'));
    expect(screen.getByRole('button', { name: 'Voltar para 2.430 kcal' })).toBeVisible();
  });

  /** From the plan to the goal, another pace, and the plan again. */
  async function changePace(user: ReturnType<typeof userEvent.setup>) {
    await user.click(next('Voltar'));
    await user.click(screen.getByRole('radio', { name: '0,5 kg' }));
    await user.click(next());
    await screen.findByRole('dialog', { name: 'Seu plano' });
  }
  const calories = () => screen.getByRole('textbox', { name: 'Calorias por dia' });

  it('voltar para a sugestão vale também depois de mudar outra resposta', async () => {
    profile = { ...evolutionProfile, profile: { ...evolutionProfile.profile!, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: 2100 } };
    put.mockResolvedValue({ data: profile });
    const { user } = await toPlan();
    await user.click(screen.getByRole('button', { name: 'Voltar para 2.430 kcal' }));
    await changePace(user);
    expect(calories()).toHaveValue('2.430');
    await user.click(next('Salvar metas'));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(1));
    expect(put.mock.calls[0][1]).not.toHaveProperty('manualKcal');
  });

  it('as calorias digitadas agora valem mais que as salvas, também depois de mudar outra resposta', async () => {
    profile = { ...evolutionProfile, profile: { ...evolutionProfile.profile!, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: 2100 } };
    const { user } = await toPlan();
    fireEvent.change(calories(), { target: { value: '2300' } });
    await changePace(user);
    expect(calories()).toHaveValue('2.300');
  });

  it('a prévia atrasada não entra no lugar da mais nova', async () => {
    profile = { ...evolutionProfile, profile: { ...evolutionProfile.profile!, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: null } };
    const { user } = await toPlan();
    const late: (() => void)[] = [];
    post.mockImplementation((_, body) => new Promise(resolve => {
      const { manualKcal } = body as { manualKcal: number };
      const answer = () => resolve({ data: { ...visualPlan, kcal: manualKcal, proteinG: manualKcal === 2000 ? 111 : 222 } });
      if (manualKcal === 2000) late.push(answer); else answer();
    }));
    const kcal = screen.getByRole('textbox', { name: 'Calorias por dia' });
    fireEvent.change(kcal, { target: { value: '2000' } });
    await waitFor(() => expect(late).toHaveLength(1));
    fireEvent.change(kcal, { target: { value: '2300' } });
    await screen.findByText(/222/);
    await act(async () => late.forEach(answer => answer()));
    expect(screen.queryByText(/111/)).not.toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Voltar' }));
    expect(screen.getByRole('dialog', { name: 'Seu objetivo' })).toBeVisible();
  });

  it('no 409 mantém o que foi digitado e salva com a versão nova', async () => {
    profile = { ...evolutionProfile, version: 3, profile: { ...evolutionProfile.profile!, goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25, manualKcal: null } };
    const { user } = await toPlan(async user => {
      await user.clear(screen.getByLabelText('Peso desejado'));
      await user.type(screen.getByLabelText('Peso desejado'), '74,5');
    });
    put.mockImplementationOnce(async () => {
      profile = { ...profile, version: 4, profile: { ...profile.profile!, heightCm: 190 } };
      throw refusal(409, { code: 'VERSION_CONFLICT' });
    });
    put.mockImplementationOnce(async () => ({ data: profile }));
    await user.click(next('Salvar metas'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Seu perfil mudou desde que esta tela abriu');
    await user.click(next('Salvar metas'));
    await waitFor(() => expect(put).toHaveBeenCalledTimes(2));
    expect(put.mock.calls[1][1]).toMatchObject({ targetWeightKg: 74.5, heightCm: 190 });
    expect(put.mock.calls[1][2]).toEqual({ headers: { 'If-Match': '"4"' } });
  });

  it('sem nenhuma pesagem, pede o peso e mantém o resto preenchido', async () => {
    adjust = evolution => ({ ...evolution, weight: { latest: null, changeKg: null, weeklyPace: { status: 'INSUFFICIENT_DATA', changeKg: null } } });
    const { user } = await open();
    await user.click(await screen.findByRole('button', { name: 'Editar metas' }));
    expect(screen.getByLabelText('Peso de hoje')).toHaveValue('');
    expect(screen.getByLabelText('Altura')).toHaveValue(String(evolutionProfile.profile!.heightCm));
  });
});
