import { act, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Toaster } from '@/components/ui/sonner';
import { HEALTH_TABS } from '@/lib/health';
import HealthSummaryPage from '@/pages/HealthSummaryPage';
import api from '@/services/api';
import type { HealthProfile, HealthSummary } from '@/types/health';
import { blankHealth, completeProfile, dismissedProfile, newProfile, restHealth, visualHealth, visualPlan } from '../../e2e/visual/health-fixtures';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));

const get = vi.mocked(api.get);
const put = vi.mocked(api.put);
const post = vi.mocked(api.post);
const remove = vi.mocked(api.delete);
const TOUR_KEY = 'oriens.health.tour.v1';

let summary: HealthSummary;
let profile: HealthProfile;

function refusal(status: number, data: unknown = {}) {
  return new AxiosError('refused', String(status), undefined, undefined, {
    status, statusText: '', data, headers: {}, config: { headers: new AxiosHeaders() },
  });
}
const offline = () => new AxiosError('Network Error', 'ERR_NETWORK');
const keyOf = (call: unknown[]) => (call[2] as { headers: Record<string, string> }).headers['Idempotency-Key'];
const callsTo = (path: string) => post.mock.calls.filter(([url]) => String(url).endsWith(path));
const summaryReads = () => get.mock.calls.filter(([url]) => url === '/health/summary').length;

beforeEach(() => {
  window.innerWidth = 1440;
  summary = visualHealth;
  profile = completeProfile;
  get.mockImplementation(async url => ({ data: url === '/health/summary' ? summary : profile }));
  post.mockImplementation(async (url, body) => {
    if (url === '/health/weights/preview') return { data: { weighedOn: summary.date, trendKg: 80.03, previous: { ...visualHealth.latestWeight!, weighedOn: '2026-12-24', weightKg: 79.8, trendKg: 80 } } };
    if (url === '/health/profile/plan-preview') return { data: { ...visualPlan, kcal: (body as { manualKcal?: number }).manualKcal ?? visualPlan.kcal } };
    return { data: { id: 91 } };
  });
  put.mockImplementation(async url => {
    profile = String(url).endsWith('/invite-dismissal') ? dismissedProfile : completeProfile;
    return { data: profile };
  });
  remove.mockResolvedValue({ data: undefined });
});

async function open() {
  const view = renderWork(<><HealthSummaryPage /><Toaster /></>, '/health');
  await screen.findByText('Alimentos de hoje');
  return { user: userEvent.setup(), ...view };
}

describe('Resumo da Saúde', () => {
  it('mostra o dia com uma única consulta ao resumo', async () => {
    await open();
    expect(screen.getByRole('heading', { name: 'Pull B · Costas e Bíceps' })).toBeVisible();
    expect(screen.getByText('Em andamento')).toBeVisible();
    expect(screen.getByText('3 de 13 séries feitas')).toBeVisible();
    expect(screen.getByRole('img', { name: '1.010 de 2.200 kcal consumidas hoje (46%)' })).toBeVisible();
    expect(screen.getByText('5 de 6 dias com comida registrada, sem contar hoje.')).toBeVisible();
    expect(screen.getByText('Meta 76,0 kg · faltam 4,1 kg')).toBeVisible();
    expect(get.mock.calls.map(([url]) => url).sort()).toEqual(['/health/profile', '/health/summary']);
  });

  it('não leva a telas que ainda não existem, e leva quando existirem', async () => {
    const first = await open();
    expect(screen.queryAllByRole('link')).toEqual([]);
    first.unmount();
    Object.assign(HEALTH_TABS, { workouts: '/health/workouts', diet: '/health/diet', evolution: '/health/evolution' });
    try {
      await open();
      expect(screen.getByRole('link', { name: 'Continuar' })).toHaveAttribute('href', '/health/workouts');
      expect(screen.getByRole('link', { name: 'Abrir diário alimentar' })).toHaveAttribute('href', '/health/diet');
      expect(screen.getByRole('link', { name: 'Ver evolução' })).toHaveAttribute('href', '/health/evolution');
    } finally {
      Object.assign(HEALTH_TABS, { workouts: null, diet: null, evolution: null });
    }
  });

  it('diz "sem registro" para a conta vazia, nunca zero', async () => {
    summary = blankHealth;
    profile = dismissedProfile;
    await open();
    expect(screen.getByText('Nenhum treino para hoje')).toBeVisible();
    expect(screen.getByText(/Nenhuma pesagem ainda/)).toBeVisible();
    expect(screen.getByText('Nenhum alimento registrado hoje.')).toBeVisible();
    expect(screen.getAllByText('Sem registro').length).toBeGreaterThan(3);
    expect(document.body).not.toHaveTextContent(/\b0 (g|ml|kcal|L)\b/);
    expect(screen.queryByRole('slider')).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Definir metas' })).toBeVisible();
  });

  it('no descanso usa a média da API, avisa a soma parcial e não pune o excesso', async () => {
    summary = restHealth;
    const { container } = await open();
    expect(screen.getByText('Hoje é descanso')).toBeVisible();
    expect(screen.getByText(/^Próximo: Push B, seg, 28 dez/)).toBeVisible();
    expect(screen.getByText('79%')).toBeVisible();
    expect(screen.getByText('260 kcal').parentElement).toHaveTextContent('260 kcal acima da meta');
    expect(screen.getByText(/Soma parcial de gordura, fibras/)).toBeVisible();
    expect(container.innerHTML).not.toMatch(/destructive|text-negative|bg-negative/);
  });

  it.each([
    ['LOSE', 81, 'Meta alcançada · 81,0 kg'],
    ['LOSE', 80.08, 'Meta alcançada · 80,1 kg'],
    ['LOSE', 76, 'Meta 76,0 kg · faltam 4,1 kg'],
    ['GAIN', 79, 'Meta alcançada · 79,0 kg'],
    ['GAIN', 80.08, 'Meta alcançada · 80,1 kg'],
    ['GAIN', 84, 'Meta 84,0 kg · faltam 3,9 kg'],
  ] as const)('com objetivo %s e meta de %d kg, diz "%s"', async (goal, targetWeightKg, text) => {
    profile = { ...completeProfile, profile: { ...completeProfile.profile!, goal, targetWeightKg } };
    await open();
    expect(screen.getByText(text)).toBeVisible();
  });

  it('troca o dia das metas pela semana', async () => {
    const { user } = await open();
    const week = screen.getByRole('group', { name: 'Últimos 7 dias' });
    await user.click(within(week).getByRole('button', { name: /quinta-feira, 24 de dezembro/ }));
    expect(screen.getByRole('img', { name: 'Metas de quinta-feira, 24 de dezembro' })).toBeVisible();
    expect(screen.getByText('+180 kcal')).toBeVisible();
    expect(screen.getByText('Push A')).toBeVisible();
  });

  it('percorre a tendência do peso pelo teclado', async () => {
    const { user } = await open();
    const chart = screen.getByRole('slider', { name: /Tendência do peso/ });
    expect(chart).toHaveAttribute('aria-valuetext', '25 dez: tendência 80,08 kg, balança 80,8 kg');
    act(() => chart.focus());
    await user.keyboard('{ArrowLeft}');
    expect(chart).toHaveAttribute('aria-valuetext', '24 dez: tendência 80,00 kg');
    await user.keyboard('{Escape}');
    expect(chart).toHaveAttribute('aria-valuenow', '6');
  });

  it('mostra carregando, erro com nova tentativa e mantém os dados se só a atualização falhar', async () => {
    get.mockRejectedValue(refusal(404));
    const { client } = renderWork(<HealthSummaryPage />, '/health');
    expect(screen.getByRole('status')).toHaveTextContent('Carregando o resumo…');
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível carregar o resumo');
    get.mockImplementation(async url => ({ data: url === '/health/summary' ? summary : profile }));
    fireEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByText('Alimentos de hoje')).toBeVisible();
    get.mockRejectedValue(refusal(404));
    await act(() => client.invalidateQueries());
    expect(await screen.findByRole('alert')).toHaveTextContent('Os dados abaixo podem estar desatualizados');
    expect(screen.getByText('Alimentos de hoje')).toBeVisible();
  });
});

describe('boneco', () => {
  it('alcança cada músculo pelo teclado, uma vez, com nome, percentual e faixa', async () => {
    const { user } = await open();
    const front = screen.getByRole('group', { name: 'Músculos de frente' });
    const back = screen.getByRole('group', { name: 'Músculos de costas' });
    const stops = [...within(front).getAllByRole('button'), ...within(back).getAllByRole('button')];
    expect(stops).toHaveLength(10);
    stops.forEach(stop => expect(stop).toHaveAttribute('tabindex', '0'));
    expect(stops.map(stop => stop.getAttribute('aria-label'))).toEqual(expect.arrayContaining([
      'Peito: 25% recuperado, fatigado', 'Ombros: 44% recuperado, em recuperação', 'Glúteos: 100% recuperado, pronto',
    ]));
    // It opens at the most tired muscle.
    expect(within(front).getByRole('button', { pressed: true })).toHaveAccessibleName(/^Peito/);
    act(() => within(back).getByRole('button', { name: /^Glúteos/ }).focus());
    await user.keyboard('{Enter}');
    expect(screen.getByRole('heading', { name: 'Glúteos' })).toBeVisible();
    expect(screen.getByText('Pronto · 100%')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Ombros 44%, em recuperação' }));
    expect(screen.getByText('Em recuperação · 44%')).toBeVisible();
  });
});

describe('água', () => {
  const button = (ml: number) => screen.getByRole('button', { name: `Adicionar ${ml} ml de água` });

  it('um duplo clique soma uma vez; 250 e depois 500 são duas somas, e o resumo atualiza', async () => {
    const { user } = await open();
    const reads = summaryReads();
    await user.dblClick(button(250));
    await user.click(button(500));
    await waitFor(() => expect(callsTo('/water')).toHaveLength(2));
    const [small, large] = callsTo('/water');
    expect(small.slice(0, 2)).toEqual(['/health/diet/days/2026-12-25/water', { amountMl: 250 }]);
    expect(large[1]).toEqual({ amountMl: 500 });
    expect(keyOf(small)).not.toBe(keyOf(large));
    await waitFor(() => expect(summaryReads()).toBeGreaterThan(reads));
  });

  it('depois de uma queda, tenta de novo com a mesma chave', async () => {
    const { user } = await open();
    post.mockRejectedValueOnce(offline());
    await user.click(button(500));
    expect(await screen.findByRole('alert')).toHaveTextContent('Não foi possível confirmar os 500 ml');
    await user.click(screen.getByRole('button', { name: 'Tentar de novo 500 ml' }));
    await waitFor(() => expect(callsTo('/water')).toHaveLength(2));
    const [first, second] = callsTo('/water');
    expect(keyOf(second)).toBe(keyOf(first));
    await waitFor(() => expect(screen.queryByRole('alert')).not.toBeInTheDocument());
  });

  it('depois de 24 horas não repete a tentativa: avisa, e a próxima é outra', async () => {
    const { user } = await open();
    const retry = () => user.click(screen.getByRole('button', { name: 'Tentar de novo 250 ml' }));
    post.mockRejectedValueOnce(offline());
    await user.click(button(250));
    await screen.findByRole('alert');
    const clock = vi.spyOn(Date, 'now').mockReturnValue(Date.now() + 25 * 60 * 60 * 1000);
    try {
      await retry();
      expect(await screen.findByText(/Esta tentativa expirou. Confira se o registro foi criado/)).toBeVisible();
      expect(callsTo('/water')).toHaveLength(1);
      await retry();
      await waitFor(() => expect(callsTo('/water')).toHaveLength(2));
    } finally {
      clock.mockRestore();
    }
    const [first, second] = callsTo('/water').map(keyOf);
    expect(second).not.toBe(first);
  });

  it('mostra a recusa da API e permite desfazer, mesmo se o registro já saiu', async () => {
    const { user } = await open();
    post.mockRejectedValueOnce(refusal(409, { code: 'WATER_LIMIT', detail: 'Este dia já tem 100 registros de água.' }));
    await user.click(button(250));
    expect(await screen.findByRole('alert')).toHaveTextContent('Este dia já tem 100 registros de água.');
    await user.click(screen.getByRole('button', { name: 'Tentar de novo 250 ml' }));
    remove.mockRejectedValueOnce(refusal(404));
    // The toasts of the tests before this one are still there.
    await user.click((await screen.findAllByRole('button', { name: /Desfazer/ }))[0]);
    expect(remove).toHaveBeenCalledWith('/health/diet/water/91');
    expect(await screen.findByText('Este registro de água já tinha sido removido.')).toBeVisible();
  });
});

describe('pesagem', () => {
  async function weigh() {
    const view = await open();
    const opener = screen.getByRole('button', { name: 'Pesar' });
    await view.user.click(opener);
    return { ...view, opener, dialog: await screen.findByRole('dialog', { name: 'Registrar pesagem' }) };
  }
  const field = () => screen.getByRole('textbox', { name: 'Peso na balança, em quilos' });

  it('abre no último peso, mostra o efeito antes de salvar e corrige o dia mantendo a observação', async () => {
    const { user, dialog, opener } = await weigh();
    expect(field()).toHaveValue('80,8');
    expect(dialog).toHaveTextContent('corrige a pesagem de hoje');
    expect(dialog).toHaveTextContent('A observação de hoje continua: Jantar salgado');
    expect(await within(dialog).findByText('1,0 kg a mais que a última')).toBeVisible();
    expect(await within(dialog).findByText('80,03 kg')).toBeVisible();
    const ruler = within(dialog).getByRole('slider', { name: 'Régua de peso' });
    act(() => ruler.focus());
    await user.keyboard('{ArrowLeft}{ArrowLeft}{PageDown}');
    expect(field()).toHaveValue('79,6');
    expect(ruler).toHaveAttribute('aria-valuetext', '79,6 kg');
    const reads = summaryReads();
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pesagem' }));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    expect(callsTo('/weights').map(call => call[1])).toEqual([{ weightKg: 79.6, weighedOn: '2026-12-25' }]);
    expect(summaryReads()).toBeGreaterThan(reads);
    await waitFor(() => expect(opener).toHaveFocus());
  });

  it('recusa um peso fora da faixa e envia a observação escrita', async () => {
    const { user, dialog } = await weigh();
    await user.clear(field());
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pesagem' }));
    expect(within(dialog).getByRole('alert')).toHaveTextContent('Informe um peso de 30 a 250 kg.');
    expect(field()).toHaveFocus();
    await user.type(field(), '81,25');
    await user.click(within(dialog).getByRole('button', { name: 'Trocar observação' }));
    await user.click(within(dialog).getByRole('radio', { name: 'Pós-treino' }));
    await user.click(within(dialog).getByRole('button', { name: 'Salvar pesagem' }));
    await waitFor(() => expect(callsTo('/weights').map(call => call[1])).toEqual([{ weightKg: 81.25, weighedOn: '2026-12-25', note: 'Pós-treino' }]));
  });

  it('na queda mantém o que foi digitado e repete a chave; outro peso é outra pesagem', async () => {
    const { user, dialog } = await weigh();
    const save = within(dialog).getByRole('button', { name: 'Salvar pesagem' });
    const failWeights = async (url: string) => {
      if (url === '/health/weights') throw offline();
      return { data: { weighedOn: summary.date, trendKg: 80, previous: null } };
    };
    post.mockImplementation(failWeights as typeof post);
    await user.click(save);
    expect(await within(dialog).findByRole('alert')).toHaveTextContent('O que você digitou continua aqui');
    expect(field()).toHaveValue('80,8');
    await user.click(save);
    await waitFor(() => expect(callsTo('/weights')).toHaveLength(2));
    await within(dialog).findByRole('alert');
    await user.type(field(), '{Backspace}5');
    await user.click(save);
    await waitFor(() => expect(callsTo('/weights')).toHaveLength(3));
    const keys = callsTo('/weights').map(keyOf);
    expect(keys[1]).toBe(keys[0]);
    expect(keys[2]).not.toBe(keys[0]);
  });
});

describe('primeiros passos', () => {
  const next = (name = 'Continuar') => screen.getByRole('button', { name });
  async function fillUntilGoal(user: ReturnType<typeof userEvent.setup>, weight: string | null = '80,5') {
    await user.click(screen.getByRole('radio', { name: 'Masculino' }));
    act(() => screen.getByRole('spinbutton', { name: 'Ano' }).focus());
    await user.keyboard('{Enter}');
    await user.type(screen.getByLabelText('Altura'), '175');
    if (weight !== null) {
      await user.clear(screen.getByLabelText('Peso de hoje'));
      await user.type(screen.getByLabelText('Peso de hoje'), weight);
    }
    await user.click(next());
    await user.click(screen.getByRole('radio', { name: /^Moderada/ }));
    await user.click(next());
    await user.click(screen.getByRole('radio', { name: 'Perder' }));
    await user.type(screen.getByLabelText('Peso desejado'), '76');
  }

  it('abre sozinho só para quem não começou, e "Agora não" não volta a perguntar', async () => {
    profile = newProfile;
    const { user, unmount } = await open();
    expect(screen.getByRole('dialog', { name: 'Sobre você' })).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Agora não' }));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/health/profile/invite-dismissal'));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    unmount();
    await open();
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(put).toHaveBeenCalledTimes(1);
  });

  it('mostra o plano da API com o aviso do mínimo, registra o peso e abre o tour uma vez', async () => {
    profile = newProfile;
    const plan = { ...visualPlan, suggestedKcal: 1500, kcal: 1500, minimumApplied: true };
    summary = blankHealth;
    post.mockResolvedValue({ data: plan });
    const { user } = await open();
    await user.click(next());
    expect(screen.getAllByRole('alert')).toHaveLength(4);
    expect(screen.getByRole('radio', { name: 'Feminino' })).toBeVisible();
    await fillUntilGoal(user);
    await user.click(next());
    expect(await screen.findByRole('dialog', { name: 'Seu plano' })).toBeVisible();
    expect(screen.getByRole('textbox', { name: 'Calorias por dia' })).toHaveValue('1.500');
    expect(screen.getByText(/Paramos em 1.500 kcal para a meta não ficar baixa demais/)).toBeVisible();
    await user.click(next('Salvar e ver o tour'));
    await waitFor(() => expect(put).toHaveBeenCalledWith('/health/profile', {
      sex: 'MALE', birthDate: '1995-06-15', heightCm: 175, weightKg: 80.5, activityLevel: 'MODERATE', goal: 'LOSE', targetWeightKg: 76, weeklyPaceKg: 0.25,
    }, { headers: { 'If-Match': '"0"' } }));
    expect(await screen.findByRole('dialog', { name: 'Resumo: como está o seu dia' })).toBeVisible();
    await user.keyboard('{Escape}');
    expect(window.localStorage.getItem(TOUR_KEY)).toBe('seen');
    await waitFor(() => expect(screen.getByRole('button', { name: 'Abrir tour guiado' })).toHaveFocus());
  });

  it('leva a recusa ao campo certo e deixa corrigir', async () => {
    profile = newProfile;
    post.mockRejectedValueOnce(refusal(400, { code: 'TARGET_TOO_LOW', errors: [{ field: 'targetWeightKg', message: 'Para a sua altura, a meta mínima é 56,7 kg.' }] }));
    const { user } = await open();
    await fillUntilGoal(user);
    await user.click(next());
    expect(await screen.findByRole('alert')).toHaveTextContent('a meta mínima é 56,7 kg');
    expect(screen.getByLabelText('Peso desejado')).toHaveAttribute('aria-invalid', 'true');
    expect(screen.getByRole('dialog', { name: 'Seu objetivo' })).toBeVisible();
  });

  it('muda as calorias, mostra o limite da API e volta ao calculado', async () => {
    profile = newProfile;
    const { user } = await open();
    await fillUntilGoal(user);
    await user.click(next());
    const kcal = await screen.findByRole('textbox', { name: 'Calorias por dia' });
    await user.click(screen.getByRole('button', { name: 'Aumentar 50 kcal' }));
    expect(kcal).toHaveValue('2.480');
    expect(await screen.findByText(/230 kcal abaixo do seu gasto diário/)).toBeVisible();
    post.mockRejectedValue(refusal(400, { code: 'KCAL_OUT_OF_RANGE', errors: [{ field: 'manualKcal', message: 'Use entre 1.500 e 6.000 kcal.' }] }));
    await user.clear(kcal);
    await user.type(kcal, '900');
    expect(await screen.findByText('Use entre 1.500 e 6.000 kcal.')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Voltar para 2.430 kcal' }));
    expect(kcal).toHaveValue('2.430');
  });

  it('no conflito de versão mantém os dados e salva com a versão nova', async () => {
    profile = newProfile;
    const { user } = await open();
    await fillUntilGoal(user);
    await user.click(next());
    await screen.findByRole('dialog', { name: 'Seu plano' });
    put.mockImplementationOnce(async () => {
      profile = { ...completeProfile, version: 4 };
      throw refusal(409, { code: 'VERSION_CONFLICT' });
    });
    await user.click(next('Salvar e ver o tour'));
    expect(await screen.findByRole('alert')).toHaveTextContent('Seu perfil mudou desde que esta tela abriu');
    await user.click(next('Salvar e ver o tour'));
    await waitFor(() => expect(put.mock.calls.map(call => (call[2] as { headers: object }).headers)).toEqual([{ 'If-Match': '"0"' }, { 'If-Match': '"4"' }]));
  });

  describe('peso de hoje', () => {
    const field = () => screen.getByLabelText('Peso de hoje');
    const setUp = (user: ReturnType<typeof userEvent.setup>) => user.click(screen.getByRole('button', { name: 'Definir metas' }));
    const weighed = (weightKg: number, date = visualHealth.date): HealthSummary =>
      ({ ...visualHealth, date, latestWeight: { ...visualHealth.latestWeight!, weightKg } });
    /** What another device recorded, arriving with the page open. */
    async function refresh(client: { invalidateQueries: () => Promise<void> }, next: HealthSummary) {
      summary = next;
      await act(() => client.invalidateQueries());
    }
    beforeEach(() => { profile = dismissedProfile; });

    it('parte da pesagem corrigida depois que a página abriu', async () => {
      const { user, client } = await open();
      await refresh(client, weighed(79.6));
      await setUp(user);
      expect(field()).toHaveValue('79,6');
    });

    it('parte da primeira pesagem, feita depois que a página abriu', async () => {
      summary = blankHealth;
      const { user, client } = await open();
      await refresh(client, weighed(81));
      await setUp(user);
      expect(field()).toHaveValue('81,0');
    });

    it('mantém as duas casas até salvar', async () => {
      summary = weighed(81.25);
      const { user } = await open();
      await setUp(user);
      expect(field()).toHaveValue('81,25');
      await fillUntilGoal(user, null);
      expect(screen.getByText('Hoje: 81,25 kg')).toBeVisible();
      await user.click(next());
      await screen.findByRole('dialog', { name: 'Seu plano' });
      await user.click(next('Salvar e ver o tour'));
      await waitFor(() => expect(put).toHaveBeenCalledWith('/health/profile', expect.objectContaining({ weightKg: 81.25 }), expect.anything()));
    });

    it('não oferece o peso de ontem na página que ficou aberta', async () => {
      const { user, client } = await open();
      await refresh(client, weighed(80.8, '2026-12-26'));
      await setUp(user);
      expect(field()).toHaveValue('');
    });

    it('com os passos abertos, acompanha a pesagem e não perde o que foi digitado', async () => {
      const { user, client } = await open();
      await setUp(user);
      await user.type(screen.getByLabelText('Altura'), '175');
      await refresh(client, weighed(79.6));
      await waitFor(() => expect(field()).toHaveValue('79,6'));
      expect(screen.getByLabelText('Altura')).toHaveValue('175');
      await user.clear(field());
      await user.type(field(), '82,35');
      await refresh(client, weighed(78));
      await waitFor(() => expect(screen.getByText(/Balança 78,0 kg/)).toBeInTheDocument());
      expect(field()).toHaveValue('82,35');
    });

    it('reaberto, parte da pesagem e não do que foi digitado antes dela, e guarda o resto', async () => {
      summary = blankHealth;
      const { user, client } = await open();
      await setUp(user);
      await user.type(screen.getByLabelText('Altura'), '175');
      await user.type(field(), '85');
      await user.click(screen.getByRole('button', { name: 'Agora não' }));
      await refresh(client, weighed(79.6));
      await setUp(user);
      expect(field()).toHaveValue('79,6');
      expect(screen.getByLabelText('Altura')).toHaveValue('175');
    });

    it('se o dia virar no plano, volta a pedir o peso', async () => {
      const { user, client } = await open();
      await setUp(user);
      await fillUntilGoal(user, null);
      await user.click(next());
      await screen.findByRole('dialog', { name: 'Seu plano' });
      await refresh(client, weighed(80.8, '2026-12-26'));
      expect(await screen.findByRole('dialog', { name: 'Sobre você' })).toBeVisible();
      expect(field()).toHaveValue('');
      expect(screen.getByLabelText('Altura')).toHaveValue('175');
      await user.type(field(), '80,45');
      expect(field()).toHaveValue('80,45');
      expect(put).not.toHaveBeenCalled();
    });
  });

  it('o tour já visto não abre ao salvar; o botão de ajuda o reabre', async () => {
    window.localStorage.setItem(TOUR_KEY, 'seen');
    profile = dismissedProfile;
    const { user } = await open();
    await user.click(screen.getByRole('button', { name: 'Definir metas' }));
    await fillUntilGoal(user);
    await user.click(next());
    await screen.findByRole('dialog', { name: 'Seu plano' });
    await user.click(next('Salvar metas'));
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());
    await user.click(screen.getByRole('button', { name: 'Abrir tour guiado' }));
    expect(screen.getByRole('dialog', { name: 'Resumo: como está o seu dia' })).toBeVisible();
  });
});
