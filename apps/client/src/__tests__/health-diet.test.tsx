import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import userEvent from '@testing-library/user-event';
import { Toaster, toast } from '@/components/ui/sonner';
import { clearDietWriter } from '@/lib/diet-writer';
import HealthNutritionPage from '@/pages/HealthNutritionPage';
import type { DietDay } from '@/types/health';
import { DIET_TODAY, blankDiet, type DietOptions } from '../../e2e/visual/diet-fixtures';
import { mockDiet, offline, refusal } from './workout-api';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
const preparePhoto = vi.hoisted(() => vi.fn(async (file: File) => file));
vi.mock('@/lib/photo', async original => ({ ...await original<typeof import('@/lib/photo')>(), preparePhoto }));

const STATUS = /\/status$/;
let server: ReturnType<typeof mockDiet>;
const open = async (options: DietOptions = {}, url = '/health/nutrition') => {
  server = mockDiet(options);
  return renderWork(<><HealthNutritionPage /><Toaster /></>, url);
};
const ready = () => screen.findByRole('region', { name: 'Resumo nutricional do dia' });
const meal = (name: string) => screen.getByRole('region', { name });
const check = (name: string) => screen.getByRole('button', { name: `Comi: ${name}` });
const kcalOf = () => screen.getByRole('progressbar', { name: 'Calorias do dia' }).getAttribute('aria-valuetext');
/** Each click with a time of its own, as the double click is told by it. */
let clock = 0;
const click = (element: Element, later = 1000) => {
  clock += later;
  const event = new MouseEvent('click', { bubbles: true, cancelable: true });
  Object.defineProperty(event, 'timeStamp', { value: clock });
  fireEvent(element, event);
};
const expand = async (name: string) => { await userEvent.click(within(meal(name)).getByRole('button', { expanded: false })); };

beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-25T15:00:00Z') }); preparePhoto.mockClear(); URL.createObjectURL = () => 'blob:photo'; URL.revokeObjectURL = () => {}; });
afterEach(() => {
  act(() => { toast.dismiss(); });
  // A screen still open would begin another writer, tied to the cache of this test.
  cleanup();
  clearDietWriter();
  vi.useRealTimers();
});

describe('o dia', () => {
  it('abre com o cardápio do dia da semana, as metas e o que já foi marcado', async () => {
    await open();
    await ready();
    expect(screen.getByRole('combobox', { name: 'Cardápio deste dia' })).toHaveTextContent('Dia de treino');
    expect(screen.getByText('2 de 4 marcadas')).toBeVisible();
    expect(check('Café da manhã')).toHaveAttribute('aria-pressed', 'true');
    expect(check('Lanche')).toHaveAttribute('aria-pressed', 'false');
    expect(kcalOf()).toBe('1.010 de 2.200 kcal');
    expect(screen.getByRole('region', { name: 'Fontes dos alimentos' })).toHaveTextContent(/NEPA – UNICAMP.*Open Database License/);
  });

  it('marcar conta na hora, sem esperar a rede, e desmarcar volta ao total', async () => {
    await open();
    await ready();
    let release = () => {};
    server.once('PUT', STATUS, () => new Promise<undefined>(resolve => { release = () => resolve(undefined); }));
    click(check('Lanche'));
    await waitFor(() => expect(kcalOf()).toBe('1.538 de 2.200 kcal'));
    expect(check('Lanche')).toHaveAttribute('aria-pressed', 'true');
    release();
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('EATEN'));
    click(check('Lanche'));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('PENDING'));
    expect(kcalOf()).toBe('1.010 de 2.200 kcal');
    expect(server.callsTo('PUT', STATUS).map(({ headers }) => headers['If-Match'])).toEqual(['"0"', '"1"']);
  });

  it('o clique duplo no check não marca e desmarca', async () => {
    await open();
    await ready();
    click(check('Lanche'));
    click(check('Lanche'), 200);
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('EATEN'));
    expect(server.callsTo('PUT', STATUS)).toHaveLength(1);
  });

  it('uma marcação que falha sai do total, diz qual refeição foi e pode ser tentada de novo', async () => {
    await open();
    await ready();
    server.once('PUT', STATUS, () => { throw offline(); });
    click(check('Lanche'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('A resposta de Lanche não foi salva. A conexão falhou.');
    expect(kcalOf()).toBe('1.010 de 2.200 kcal');
    expect(check('Lanche')).toHaveAttribute('aria-pressed', 'false');
    expect(within(meal('Lanche')).getByText('Não salva')).toBeVisible();
    await userEvent.click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(kcalOf()).toBe('1.538 de 2.200 kcal'));
    expect(screen.queryByRole('alert')).toBeNull();
  });

  it('o que falhou continua à vista em outro dia e avisa depois de sair da tela', async () => {
    const view = await open();
    await ready();
    server.once('PUT', STATUS, () => { throw offline(); });
    click(check('Lanche'));
    await screen.findByRole('alert');
    await userEvent.click(screen.getByRole('button', { name: 'Dia anterior' }));
    await screen.findByText('kcal acima');
    expect(screen.getByRole('alert')).toHaveTextContent('Em Hoje · Sex, 25 dez.');
    expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(false);
    view.unmount();
    renderWork(<Toaster />);
    expect(await screen.findByText('A resposta de Lanche não foi salva.')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('EATEN'));
  });

  it('conflito de versão mostra o dia como está e só repete se a pessoa quiser', async () => {
    await open();
    await ready();
    server.fake.answer('PUT', `/diet/days/${DIET_TODAY}/meals/SNACK/status`, new URLSearchParams(), { status: 'SKIPPED' }, 0);
    click(check('Lanche'));
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('O dia mudou em outro lugar');
    expect(within(meal('Lanche')).getByText('Não comi')).toBeVisible();
    await userEvent.click(within(alert).getByRole('button', { name: 'Fazer mesmo assim' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('EATEN'));
  });

  it('passar da meta é um número neutro em âmbar, nunca um erro', async () => {
    await open({}, '/health/nutrition?date=2026-12-24');
    const summary = await ready();
    expect(within(summary).getByText('kcal acima')).toHaveClass('text-now');
    expect(summary).toHaveTextContent('+180');
    expect(kcalOf()).toBe('2.380 de 2.200 kcal');
    expect(summary.innerHTML).not.toMatch(/destructive|negative/);
  });

  it('sem registro, sem meta e sem cardápio são diferentes de zero', async () => {
    await open(blankDiet());
    const summary = await ready();
    expect(within(summary).getAllByText('Sem registro')[0]).toBeVisible();
    expect(within(summary).getByRole('link', { name: 'Defina as suas no Resumo' })).toHaveAttribute('href', '/health');
    expect(await screen.findByText('Nenhum cardápio ainda')).toBeVisible();
    expect(screen.getByRole('combobox', { name: 'Cardápio deste dia' })).toHaveTextContent('Sem cardápio');
    expect(summary).not.toHaveTextContent(/\b0 ?(g|ml|L|kcal)\b/);
  });

  it('um dia por vir só troca de cardápio', async () => {
    await open({}, '/health/nutrition?date=2026-12-28');
    await ready();
    expect(screen.getByText(/Este dia ainda não chegou/)).toBeVisible();
    expect(check('Almoço')).toBeDisabled();
    expect(screen.queryByRole('button', { name: /^Adicionar/ })).toBeNull();
    expect(screen.getByRole('combobox', { name: 'Cardápio deste dia' })).toBeEnabled();
  });

  it('uma data impossível no endereço tem saída', async () => {
    await open({}, '/health/nutrition?date=2026-02-31');
    expect(await screen.findByText('Este dia não pode ser aberto')).toBeVisible();
    expect(server.callsTo('GET', /diet\/days/)).toHaveLength(0);
    await userEvent.click(screen.getByRole('button', { name: 'Ver hoje' }));
    await ready();
  });

  it('carregando e erro têm a sua tela, e o erro tenta de novo', async () => {
    server = mockDiet();
    server.always('GET', /diet\/days/, () => { throw refusal(404); });
    renderWork(<HealthNutritionPage />, '/health/nutrition');
    expect(screen.getByText('Carregando o dia…')).toBeInTheDocument();
    expect(await screen.findByText('Não foi possível carregar o dia')).toBeVisible();
  });
});

describe('mudar uma refeição só neste dia', () => {
  it('remover e desfazer, sem tocar no cardápio', async () => {
    await open();
    await ready();
    const plans = structuredClone(server.fake.plans);
    await expand('Almoço');
    await userEvent.click(within(meal('Almoço')).getByRole('button', { name: 'Remover Azeite de oliva extravirgem' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[1].items).toHaveLength(3));
    expect(within(meal('Almoço')).getByText('Ajustada')).toBeVisible();
    await userEvent.click(await screen.findByRole('button', { name: /Desfazer/ }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[1]).toMatchObject({ adjusted: false, status: 'EATEN' }));
    expect(kcalOf()).toBe('1.010 de 2.200 kcal');
    expect(server.fake.plans).toEqual(plans);
  });

  it('a quantidade muda na porção do item, com a prévia igual ao que fica salvo', async () => {
    await open();
    await ready();
    await expand('Almoço');
    await userEvent.click(within(meal('Almoço')).getByRole('button', { name: /Ajustar ou trocar ?Peito de frango/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Peito de frango grelhado' });
    expect(within(dialog).queryByRole('combobox')).toBeNull();
    expect(dialog).toHaveTextContent('Para outra porção ou outro alimento, use Trocar.');
    const field = within(dialog).getByRole('textbox', { name: 'Quantidade em g' });
    await userEvent.clear(field);
    expect(within(dialog).getByRole('button', { name: 'Salvar porção' })).toBeDisabled();
    await userEvent.type(field, '90,5');
    const shown = within(dialog).getByText('144');
    expect(shown).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar porção' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[1].items[0]).toMatchObject({ quantity: 90.5, nutrition: { kcal: 143.9 } }));
  });

  it('trocar um alimento abre a busca no lugar dele', async () => {
    await open();
    await ready();
    await expand('Almoço');
    await userEvent.click(within(meal('Almoço')).getByRole('button', { name: /Ajustar ou trocar ?Arroz/ }));
    await userEvent.click(await screen.findByRole('button', { name: 'Trocar' }));
    const dialog = await screen.findByRole('dialog', { name: 'Trocar Arroz branco cozido' });
    expect(within(dialog).queryByRole('group', { name: 'Refeição de destino' })).toBeNull();
    await userEvent.click(await within(dialog).findByRole('button', { name: /^Adicionar 1 fatia média/ }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[1].items.map(({ name }) => name)).toEqual([
      'Peito de frango grelhado', 'Cuscuz de milho cozido', 'Feijão carioca cozido', 'Azeite de oliva extravirgem']));
  });

  it('trocar o cardápio do dia mantém o que foi marcado, e desfazer devolve', async () => {
    await open();
    await ready();
    const before = server.fake.day(DIET_TODAY);
    await userEvent.click(screen.getByRole('combobox', { name: 'Cardápio deste dia' }));
    await userEvent.click(await screen.findByRole('option', { name: 'Descanso' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).plan).toMatchObject({ name: 'Descanso', chosen: true }));
    const changed = server.fake.day(DIET_TODAY);
    expect(changed.meals[1].items.map(({ name }) => name)).toEqual(before.meals[1].items.map(({ name }) => name));
    expect(changed.meals[3].items.map(({ name }) => name)).toEqual(['Tapioca com queijo coalho', 'Leite desnatado']);
    await userEvent.click(await screen.findByRole('button', { name: /Desfazer/ }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).plan).toMatchObject({ name: 'Dia de treino', chosen: false }));
  });
});

describe('a última escolha da pessoa vale quando a anterior falha a caminho', () => {
  /** The first request waits for `release` and then loses the connection, before or after the API got it. */
  const losing = (route: RegExp, arrived: boolean) => {
    let release = () => {};
    server.once('PUT', route, async ({ path, body, headers }) => {
      await new Promise<void>(resolve => { release = resolve; });
      if (arrived) server.fake.answer('PUT', path, new URLSearchParams(), body, Number(headers['If-Match'].replace(/"/g, '')));
      throw offline();
    });
    return () => release();
  };
  const online = async () => { await act(async () => { window.dispatchEvent(new Event('online')); await new Promise(resolve => { setTimeout(resolve, 20); }); }); };
  const nothingPending = async () => {
    await waitFor(() => expect(window.dispatchEvent(new Event('beforeunload', { cancelable: true }))).toBe(true));
    expect(screen.queryByRole('alert')).toBeNull();
  };

  it.each([false, true])('check: marcar e desmarcar (a marcação chegou à API: %s)', async arrived => {
    await open();
    await ready();
    const release = losing(STATUS, arrived);
    click(check('Lanche'));
    await waitFor(() => expect(check('Lanche')).toHaveAttribute('aria-pressed', 'true'));
    await waitFor(() => expect(server.callsTo('PUT', STATUS)).toHaveLength(1));
    click(check('Lanche'));
    release();
    await nothingPending();
    await online();
    expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('PENDING');
    expect(kcalOf()).toBe('1.010 de 2.200 kcal');
  });

  it.each([false, true])('cardápio do dia (o primeiro chegou à API: %s)', async arrived => {
    await open();
    await ready();
    const release = losing(/\/plan$/, arrived);
    const choose = async (name: string) => {
      await userEvent.click(screen.getByRole('combobox', { name: 'Cardápio deste dia' }));
      await userEvent.click(await screen.findByRole('option', { name }));
    };
    await choose('Descanso');
    await waitFor(() => expect(server.callsTo('PUT', /\/plan$/)).toHaveLength(1));
    await choose('Fim de semana');
    release();
    await nothingPending();
    await online();
    expect(server.fake.day(DIET_TODAY).plan).toMatchObject({ name: 'Fim de semana' });
    expect(screen.getByRole('combobox', { name: 'Cardápio deste dia' })).toHaveTextContent('Fim de semana');
  });

  const setQuantity = async (quantity: string) => {
    await userEvent.click(within(meal('Almoço')).getByRole('button', { name: /Ajustar ou trocar ?Peito/ }));
    const dialog = await screen.findByRole('dialog', { name: 'Peito de frango grelhado' });
    const field = within(dialog).getByRole('textbox', { name: 'Quantidade em g' });
    await userEvent.clear(field);
    await userEvent.type(field, quantity);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar porção' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Peito de frango grelhado' })).toBeNull());
  };
  const LUNCH = /\/meals\/LUNCH$/;

  it.each([false, true])('quantidade do item (a primeira chegou à API: %s)', async arrived => {
    await open();
    await ready();
    await expand('Almoço');
    const release = losing(LUNCH, arrived);
    await setQuantity('150');
    await waitFor(() => expect(server.callsTo('PUT', LUNCH)).toHaveLength(1));
    await setQuantity('200');
    release();
    await nothingPending();
    await online();
    expect(server.fake.day(DIET_TODAY).meals[1].items.map(({ quantity }) => quantity)).toEqual([200, 150, 1, 1]);
  });

  it('quantidade pedida de novo depois do aviso, com a primeira já na API', async () => {
    await open();
    await ready();
    await expand('Almoço');
    const release = losing(LUNCH, true);
    await setQuantity('150');
    await waitFor(() => expect(server.callsTo('PUT', LUNCH)).toHaveLength(1));
    release();
    await screen.findByRole('alert');
    await setQuantity('200');
    await nothingPending();
    expect(server.fake.day(DIET_TODAY).meals[1].items.map(({ quantity }) => quantity)).toEqual([200, 150, 1, 1]);
  });

  it('as duas sem conexão: só a última fica avisada e vai quando a conexão volta', async () => {
    await open();
    await ready();
    await expand('Lanche');
    const release = losing(STATUS, false);
    click(check('Lanche'));
    await waitFor(() => expect(server.callsTo('PUT', STATUS)).toHaveLength(1));
    // The day cannot be read again either.
    server.once('GET', /diet\/days/, () => { throw offline(); });
    click(screen.getByRole('button', { name: 'Não comi: Lanche' }));
    release();
    expect(await screen.findAllByRole('alert')).toHaveLength(1);
    expect(server.callsTo('PUT', STATUS)).toHaveLength(1);
    await online();
    await nothingPending();
    expect(server.callsTo('PUT', STATUS).map(({ body }) => body)).toEqual([{ status: 'EATEN' }, { status: 'SKIPPED' }]);
    expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('SKIPPED');
  });
});

describe('água', () => {
  it('conta na hora, repete a mesma chave depois de uma resposta perdida e pode ser desfeita', async () => {
    await open();
    const summary = await ready();
    const add = within(summary).getByRole('button', { name: 'Adicionar 250 ml de água' });
    server.once('POST', /\/water$/, ({ path, body, headers }) => {
      server.fake.answer('POST', path, new URLSearchParams(), body, 0, headers['Idempotency-Key']);
      throw offline();
    });
    click(add);
    click(add, 100);
    await userEvent.click(within(await screen.findByRole('alert')).getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(summary).toHaveTextContent('2 L / 3 L'));
    const calls = server.callsTo('POST', /\/water$/);
    expect(calls).toHaveLength(2);
    expect(calls[0].headers['Idempotency-Key']).toBe(calls[1].headers['Idempotency-Key']);
    expect(server.fake.day(DIET_TODAY).water.totalMl).toBe(2000);
    await userEvent.click(await screen.findByRole('button', { name: /Desfazer/ }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).water.totalMl).toBe(1750));
    expect(summary).toHaveTextContent('1,75 L / 3 L');
  });
});

const add = async (tab?: string) => {
  await userEvent.click(screen.getByRole('button', { name: 'Adicionar alimento' }));
  const dialog = await screen.findByRole('dialog', { name: 'Adicionar em Ceia' });
  if (tab) await userEvent.click(within(dialog).getByRole('tab', { name: tab }));
  return dialog;
};

describe('adicionar', () => {
  it('abre com os recentes, soma o que entrou e desfaz tudo de uma vez ao fechar', async () => {
    await open();
    await ready();
    const dialog = await add();
    expect(within(dialog).getByText('Recentes e mais usados')).toBeVisible();
    await userEvent.click(await within(dialog).findByRole('button', { name: /^Adicionar 1 unidade média .* de Banana prata/ }));
    await userEvent.click(within(dialog).getByRole('button', { name: /^Adicionar 1 unidade média .* de Banana prata/ }));
    expect(await within(dialog).findByText('2 itens · 137 kcal')).toBeVisible();
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4]).toMatchObject({ status: 'EATEN', items: [{}, {}] }));
    const keys = server.callsTo('POST', /\/items$/).map(({ headers }) => headers['Idempotency-Key']);
    expect(new Set(keys).size).toBe(2);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Concluir' }));
    expect(await screen.findByText('2 itens adicionados em Ceia')).toBeVisible();
    await userEvent.click(screen.getByRole('button', { name: /Desfazer/ }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4]).toMatchObject({ status: 'PENDING', adjusted: false, items: [] }));
  });

  it('o item que não chegou não conta como adicionado e repete a mesma chave', async () => {
    await open();
    await ready();
    const dialog = await add();
    server.once('POST', /\/items$/, () => { throw offline(); });
    await userEvent.click(await within(dialog).findByRole('button', { name: /de Banana prata/ }));
    await waitFor(() => expect(screen.getByText('Banana prata não foi confirmado em Ceia.')).toBeInTheDocument());
    expect(within(dialog).queryByText(/1 item ·/)).toBeNull();
    await userEvent.click(within(dialog).getByRole('button', { name: 'Concluir' }));
    await userEvent.click(await screen.findByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4].items).toHaveLength(1));
    const [first, second] = server.callsTo('POST', /\/items$/).map(({ headers }) => headers['Idempotency-Key']);
    expect(first).toBe(second);
  });

  it('a porção muda a prévia e o que fica salvo é igual a ela', async () => {
    await open();
    await ready();
    const dialog = await add();
    await userEvent.click(await within(dialog).findByText('Feijão carioca cozido'));
    const portion = await within(dialog).findByRole('region', { name: 'Porção de Feijão carioca cozido' });
    // The sum is exact, and only what shows is rounded.
    expect(within(portion).getByText('91')).toBeVisible();
    await userEvent.click(within(portion).getByRole('button', { name: '1,5×' }));
    expect(within(portion).getByText('137')).toBeVisible();
    await userEvent.click(within(portion).getByRole('button', { name: 'Adicionar em Ceia' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4].items[0]).toMatchObject({ quantity: 1.5, portion: '1 concha média', nutrition: { kcal: 136.8 } }));
  });

  it('busca sem o Open Food Facts enquanto digita e completa ao confirmar, sem pôr o termo no endereço', async () => {
    await open({ partial: true });
    await ready();
    const dialog = await add();
    const field = within(dialog).getByRole('searchbox', { name: 'Buscar alimento' });
    await userEvent.type(field, 'arroz');
    await within(dialog).findByText('Resultados (1)');
    expect(server.callsTo('GET', /^\/foods$/).every(({ params }) => params!.external as unknown === false)).toBe(true);
    await userEvent.type(field, '{Enter}');
    expect(await within(dialog).findByText('O Open Food Facts não respondeu. Mostrando o que já está no Oriens.')).toBeVisible();
    expect(within(dialog).getByText('Arroz branco cozido')).toBeVisible();
    expect(server.callsTo('GET', /^\/foods$/).filter(({ params }) => params!.external as unknown === true)).toHaveLength(1);
    expect(window.location.href).not.toContain('arroz');
  });

  it('credita as fontes também quando só há refeições salvas na lista', async () => {
    await open();
    await ready();
    server.always('GET', /^\/foods\/recent$/, () => ({ meals: server.fake.saved, foods: [], attributions: [] }));
    const dialog = await add();
    expect(await within(within(dialog).getByRole('tabpanel')).findByRole('link', { name: /TACO/ })).toBeVisible();
  });

  it('uma resposta atrasada não toma o lugar da busca mais nova', async () => {
    await open();
    await ready();
    const dialog = await add();
    const field = within(dialog).getByRole('searchbox', { name: 'Buscar alimento' });
    let late = () => {};
    server.once('GET', /^\/foods$/, () => new Promise<undefined>(resolve => { late = () => resolve(undefined); }));
    await userEvent.type(field, 'arroz{Enter}');
    await waitFor(() => expect(server.callsTo('GET', /^\/foods$/).length).toBeGreaterThan(0));
    await userEvent.clear(field);
    await userEvent.type(field, 'feijao{Enter}');
    expect(await within(dialog).findByText('Feijão carioca cozido')).toBeVisible();
    late();
    await waitFor(() => expect(within(dialog).getByText('Resultados (1)')).toBeVisible());
    expect(within(dialog).queryByText('Arroz branco cozido')).toBeNull();
  });

  it('busca vazia leva o nome para o lançamento rápido, que pede só as calorias', async () => {
    await open();
    await ready();
    const dialog = await add();
    await userEvent.type(within(dialog).getByRole('searchbox', { name: 'Buscar alimento' }), 'moqueca{Enter}');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Lançar rápido' }));
    expect(within(dialog).getByRole('textbox', { name: /Descrição/ })).toHaveValue('moqueca');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar em Ceia' }));
    expect(within(dialog).getByText('Informe as calorias, de 0 a 9.999,9.')).toBeVisible();
    await userEvent.click(within(dialog).getByRole('button', { name: '500' }));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar em Ceia' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4].items[0]).toMatchObject({ source: 'QUICK', name: 'moqueca', nutrition: { kcal: 500, proteinG: null } }));
    await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull());
  });

  it('cadastra um alimento uma vez só, mesmo com a resposta perdida, e já adiciona', async () => {
    await open();
    await ready();
    const dialog = await add('Criar');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nome do alimento' }), 'Panqueca');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Porção caseira' }), '1 unidade');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Calorias em kcal' }), '210,5');
    server.once('POST', /custom$/, ({ path, body, headers }) => {
      server.fake.answer('POST', path, new URLSearchParams(), body, 0, headers['Idempotency-Key']);
      throw offline();
    });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cadastrar e adicionar' }));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Repetir tentativa' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4].items[0]).toMatchObject({ source: 'CUSTOM', name: 'Panqueca', nutrition: { kcal: 210.5 } }));
    expect(server.fake.foods.filter(({ name }) => name === 'Panqueca')).toHaveLength(1);
  });

  it('pergunta antes de descartar o que foi digitado', async () => {
    await open();
    await ready();
    const dialog = await add('Rápido');
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Calorias em kcal' }), '300');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Cancelar' }));
    expect(await screen.findByRole('alertdialog', { name: 'Descartar o que você digitou?' })).toBeVisible();
  });
});

describe('alimento próprio', () => {
  const edit = async () => {
    const dialog = await add();
    await userEvent.click(await within(dialog).findByText('Tapioca com queijo coalho'));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Editar Tapioca com queijo coalho' }));
    return screen.findByRole('dialog', { name: 'Editar alimento' });
  };

  it('no conflito mantém o que a pessoa mexeu e traz o resto, sem perder a fibra', async () => {
    await open();
    await ready();
    const dialog = await edit();
    const kcal = within(dialog).getByRole('textbox', { name: 'Calorias em kcal' });
    await userEvent.clear(kcal);
    await userEvent.type(kcal, '350');
    server.fake.answer('PUT', '/foods/custom/1', new URLSearchParams(), { name: 'Tapioca de coalho', portion: '1 unidade (140 g)', nutrition: { kcal: 339, proteinG: 12, fiberG: 0.9 } }, 0);
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar alimento' }));
    expect(await within(dialog).findByText(/Este alimento mudou em outro lugar/)).toBeVisible();
    expect(within(dialog).getByRole('textbox', { name: 'Nome do alimento' })).toHaveValue('Tapioca de coalho');
    expect(kcal).toHaveValue('350');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar alimento' }));
    await waitFor(() => expect(server.fake.foods.find(({ id, source }) => source === 'CUSTOM' && id === 1)).toMatchObject({ name: 'Tapioca de coalho', nutrition: { kcal: 350, proteinG: 12, fiberG: 0.9 } }));
  });

  it('no conflito que não consegue reler, não diz que trouxe o que mudou', async () => {
    await open();
    await ready();
    const dialog = await edit();
    await userEvent.type(within(dialog).getByRole('textbox', { name: 'Nome do alimento' }), ' 2');
    server.fake.answer('PUT', '/foods/custom/1', new URLSearchParams(), { name: 'Outro', portion: '1 unidade (140 g)', nutrition: { kcal: 339 } }, 0);
    server.always('GET', /foods\/custom\/1$/, () => { throw refusal(503); });
    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar alimento' }));
    expect(await within(dialog).findByText(/não foi possível ler como ele está/)).toBeVisible();
    expect(within(dialog).getByRole('textbox', { name: 'Nome do alimento' })).toHaveValue('Tapioca com queijo coalho 2');
  });

  it('diz por que não pode excluir', async () => {
    await open();
    await ready();
    const dialog = await add();
    await userEvent.click(await within(dialog).findByText('Cuscuz de milho cozido'));
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Editar Cuscuz de milho cozido' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Editar alimento' })).getByRole('button', { name: 'Excluir' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Excluir' }));
    expect(await screen.findByText(/está em uma refeição salva/)).toBeVisible();
  });
});

describe('refeições salvas', () => {
  it('cria com foto; a foto que falha não perde a refeição nem cria outra', async () => {
    await open();
    await ready();
    const dialog = await add('Refeições');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Nova refeição' }));
    const form = await screen.findByRole('dialog', { name: 'Nova refeição' });
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar refeição' }));
    expect(within(form).getByText('Dê um nome para a refeição.')).toBeVisible();
    expect(within(form).getByText('Adicione pelo menos um alimento.')).toBeVisible();
    await userEvent.type(within(form).getByRole('textbox', { name: 'Nome da refeição' }), 'Marmita');
    await userEvent.click(within(form).getByRole('button', { name: /^Alimento ?em Alimentos$/ }));
    await userEvent.click(await within(form).findByRole('button', { name: /^Incluir ?Arroz branco cozido/ }));
    preparePhoto.mockRejectedValueOnce(new Error('unsupported photo'));
    const file = new File(['x'], 'foto.jpg', { type: 'image/jpeg' });
    await userEvent.upload(within(form).getByLabelText('Foto da refeição'), file);
    expect(await within(form).findByText(/Não foi possível abrir essa foto/)).toBeVisible();
    expect(within(form).getByRole('textbox', { name: 'Nome da refeição' })).toHaveValue('Marmita');
    await userEvent.upload(within(form).getByLabelText('Foto da refeição'), file);
    await within(form).findByRole('button', { name: 'Trocar foto' });
    server.once('PUT', /\/photo$/, () => { throw refusal(413); });
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar refeição' }));
    expect(await within(form).findByText(/A refeição está salva, mas a foto não foi enviada. Envie uma imagem de até 2 MB./)).toBeVisible();
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar refeição' }));
    await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Nova refeição' })).toBeNull());
    expect(server.fake.saved.filter(({ name }) => name === 'Marmita')).toMatchObject([{ photo: { contentType: 'image/jpeg' } }]);
    expect(server.callsTo('POST', /^\/meals$/)).toHaveLength(1);
  });

  it('pede outra porção quando a salva não existe mais, sem perder a quantidade nem os outros itens', async () => {
    const view = await open();
    await ready();
    const [pf] = server.fake.saved;
    server.always('GET', /^\/meals$/, () => ({
      content: [{ ...pf, items: pf.items.map((item, index) => (index === 1 ? { ...item, portions: [{ name: '1 escumadeira', amount: 90, origin: 'ORIENS' }] } : item)) }], totalPages: 1,
    }));
    const dialog = await add('Refeições');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Editar PF Clássico' }));
    const form = await screen.findByRole('dialog', { name: 'Editar refeição' });
    expect(within(form).getByRole('alert')).toHaveTextContent('“4 colheres de sopa” não existe mais neste alimento. Escolha outra porção ou uma quantidade em gramas; a quantidade continua 1,5.');
    expect(within(form).getByRole('textbox', { name: 'Quantidade de Arroz branco cozido' })).toHaveValue('1,5');
    await userEvent.type(within(form).getByRole('textbox', { name: 'Nome da refeição' }), ' 2');
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar refeição' }));
    expect(within(form).getByText('Confira a porção e a quantidade dos alimentos marcados acima.')).toBeVisible();
    expect(server.callsTo('PUT', /^\/meals\/1$/)).toHaveLength(0);
    await userEvent.click(within(form).getByRole('combobox', { name: 'Porção de Arroz branco cozido' }));
    expect(screen.getAllByRole('option').map(option => option.textContent)).toEqual(['1 escumadeira (90 g)', 'gramas']);
    await userEvent.click(screen.getByRole('option', { name: 'gramas' }));
    expect(within(form).queryByRole('alert')).toBeNull();
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar refeição' }));
    await waitFor(() => expect(server.callsTo('PUT', /^\/meals\/1$/)).toHaveLength(1));
    expect(server.callsTo('PUT', /^\/meals\/1$/)[0].body).toMatchObject({ name: 'PF Clássico 2', items: [
      { foodId: 1, quantity: 1, portion: '1 filé médio' }, { foodId: 2, quantity: 1.5 }, { foodId: 3, quantity: 1 }, { foodId: 7, quantity: 1 }] });
    expect(server.callsTo('PUT', /^\/meals\/1$/)[0].body).not.toMatchObject({ items: [{}, { portion: expect.anything() }, {}, {}] });
    view.unmount();
  });

  it('trocar entre porções que existem volta para a quantidade usual da nova', async () => {
    await open();
    await ready();
    const dialog = await add('Refeições');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Editar PF Clássico' }));
    const form = await screen.findByRole('dialog', { name: 'Editar refeição' });
    const quantity = within(form).getByRole('textbox', { name: 'Quantidade de Feijão carioca cozido' });
    const choose = async (name: string) => {
      await userEvent.click(within(form).getByRole('combobox', { name: 'Porção de Feijão carioca cozido' }));
      await userEvent.click(screen.getByRole('option', { name }));
    };
    await choose('gramas');
    expect(quantity).toHaveValue('100');
    await userEvent.clear(quantity);
    await userEvent.type(quantity, '150');
    await choose('1 concha média (120 g)');
    expect(quantity).toHaveValue('1');
  });

  describe('a foto depois de uma mudança em outro aparelho', () => {
    const PHOTO = /\/photo$/;
    /** Edits a meal that has the photo A, which the person removes. `elsewhere` changes it in another device. */
    const removePhoto = async () => {
      await open();
      await ready();
      const elsewhere = (method: string, path: string, body: unknown = null) => server.fake.answer(method, `/meals/1${path}`, new URLSearchParams(), body, server.fake.saved[0].version);
      elsewhere('PUT', '/photo');
      const dialog = await add('Refeições');
      await userEvent.click(await within(dialog).findByRole('button', { name: 'Editar PF Clássico' }));
      const form = await screen.findByRole('dialog', { name: 'Editar refeição' });
      await userEvent.click(within(form).getByRole('button', { name: 'Remover foto' }));
      expect(within(form).getByRole('button', { name: 'Adicionar foto' })).toBeVisible();
      return { form, elsewhere, save: () => userEvent.click(within(form).getByRole('button', { name: 'Salvar refeição' })), rename: () => userEvent.type(within(form).getByRole('textbox', { name: 'Nome da refeição' }), ' 2') };
    };
    const addressNow = () => server.fake.saved[0].photo!.url.split('?')[0];

    it('a que entrou no lugar aparece, e salvar não a tira', async () => {
      const { form, rename, save, elsewhere } = await removePhoto();
      await rename();
      elsewhere('PUT', '/photo');
      const other = addressNow();
      await save();
      expect(await within(form).findByText(/Esta refeição mudou em outro lugar/)).toBeVisible();
      expect(within(form).getByRole('button', { name: 'Trocar foto' })).toBeVisible();
      expect(form.querySelector('img')?.getAttribute('src')).toContain(other);
      await save();
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Editar refeição' })).toBeNull());
      expect(server.fake.saved[0]).toMatchObject({ name: 'PF Clássico 2', photo: { url: expect.stringContaining(other) } });
      expect(server.callsTo('DELETE', PHOTO)).toEqual([]);
    });

    it('sem outra mudança na tela, ela também aparece antes de fechar', async () => {
      const { form, save, elsewhere } = await removePhoto();
      elsewhere('PUT', '/photo');
      const other = addressNow();
      await save();
      expect(await within(form).findByText(/A foto foi trocada em outro lugar/)).toBeVisible();
      expect(within(form).getByRole('button', { name: 'Trocar foto' })).toBeVisible();
      expect(addressNow()).toBe(other);
    });

    it('a que a pessoa removeu sai depois do conflito', async () => {
      const { form, rename, save, elsewhere } = await removePhoto();
      await rename();
      const { items } = server.fake.saved[0];
      elsewhere('PUT', '', { name: 'Outro nome', items: items.map(({ source, foodId, quantity, portion }) => ({ source, foodId, quantity, portion })) });
      await save();
      expect(await within(form).findByText(/Esta refeição mudou em outro lugar/)).toBeVisible();
      expect(within(form).getByRole('button', { name: 'Adicionar foto' })).toBeVisible();
      await save();
      await waitFor(() => expect(screen.queryByRole('dialog', { name: 'Editar refeição' })).toBeNull());
      expect(server.fake.saved[0]).toMatchObject({ name: 'PF Clássico 2', photo: null });
    });
  });

  it('entra como um item só e excluir não muda o dia', async () => {
    await open();
    await ready();
    const dialog = await add('Refeições');
    await userEvent.click(await within(dialog).findByRole('button', { name: 'Lançar PF Clássico' }));
    await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[4].items).toMatchObject([{ source: 'SAVED_MEAL', name: 'PF Clássico' }]));
    await userEvent.click(within(dialog).getByRole('button', { name: 'Editar PF Clássico' }));
    await userEvent.click(within(await screen.findByRole('dialog', { name: 'Editar refeição' })).getByRole('button', { name: 'Excluir' }));
    await userEvent.click(within(await screen.findByRole('alertdialog')).getByRole('button', { name: 'Excluir' }));
    await waitFor(() => expect(server.fake.saved).toHaveLength(2));
    expect(server.fake.day(DIET_TODAY).meals[4].items).toHaveLength(1);
  });
});

describe('cardápios', () => {
  const openPlan = async (name: RegExp) => {
    await userEvent.click(screen.getByRole('button', { name: 'Cardápios' }));
    await userEvent.click(await screen.findByRole('button', { name }));
  };

  it('cria um cardápio, avisa de qual ele tira o dia e o dia pendente passa a segui-lo', async () => {
    await open();
    await ready();
    await openPlan(/Novo cardápio/);
    const form = await screen.findByRole('dialog', { name: 'Novo cardápio' });
    await userEvent.type(within(form).getByRole('textbox', { name: 'Nome' }), 'Leve');
    await userEvent.click(within(form).getByRole('button', { name: 'Sex' }));
    expect(within(form).getByText('Sex sai de “Dia de treino”.')).toBeVisible();
    await userEvent.click(within(form).getByRole('button', { name: /^Alimento ?em Jantar$/ }));
    await userEvent.click(await within(form).findByRole('button', { name: /^Incluir ?PF Clássico/ }));
    await userEvent.click(within(form).getByRole('button', { name: /^Pronto ?em Jantar$/ }));
    // The sources of what was just chosen are credited before it is saved.
    expect(within(within(form).getByRole('region', { name: 'Fontes dos alimentos' })).getByRole('link', { name: /TACO/ })).toBeVisible();
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar cardápio' }));
    await waitFor(() => expect(screen.getByRole('combobox', { name: 'Cardápio deste dia', hidden: true })).toHaveTextContent('Leve'));
    expect(server.fake.day(DIET_TODAY).meals.map(({ status, items }) => [status, items.length])).toEqual([['EATEN', 3], ['EATEN', 4], ['PENDING', 0], ['PENDING', 1], ['PENDING', 0]]);
  });

  it('no conflito guarda o que foi mexido e manda os itens com os ids de agora', async () => {
    await open();
    await ready();
    await openPlan(/Editar ?Descanso/);
    const form = await screen.findByRole('dialog', { name: 'Editar cardápio' });
    const egg = within(form).getByRole('textbox', { name: 'Quantidade de Ovo de galinha mexido' });
    await userEvent.clear(egg);
    await userEvent.type(egg, '2');
    const plan = server.fake.plans[1];
    server.fake.answer('PUT', '/diet/plans/2', new URLSearchParams(), { name: 'Folga', weekdays: [3], meals: plan.meals.map(({ meal: slot, items }) => ({ meal: slot, items: items.map(({ id }) => ({ itemId: id })) })) }, 0);
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar cardápio' }));
    expect(await within(form).findByText(/Este cardápio mudou em outro lugar/)).toBeVisible();
    expect(within(form).getByRole('textbox', { name: 'Nome' })).toHaveValue('Folga');
    expect(within(form).getByRole('textbox', { name: 'Quantidade de Ovo de galinha mexido' })).toHaveValue('2');
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar cardápio' }));
    await waitFor(() => expect(server.fake.plans[1].meals[0].items[1].quantity).toBe(2));
    expect(server.fake.plans[1]).toMatchObject({ name: 'Folga', version: 2 });
  });

  it('um cardápio excluído em outro lugar pode ser salvo como outro', async () => {
    await open();
    await ready();
    await openPlan(/Editar ?Descanso/);
    const form = await screen.findByRole('dialog', { name: 'Editar cardápio' });
    await userEvent.type(within(form).getByRole('textbox', { name: 'Nome' }), ' 2');
    server.fake.answer('DELETE', '/diet/plans/2', new URLSearchParams(), null, 0);
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar cardápio' }));
    expect(await within(form).findByText(/foi excluído em outro lugar/)).toBeVisible();
    await userEvent.click(within(form).getByRole('button', { name: 'Salvar cardápio' }));
    await waitFor(() => expect(server.fake.plans.map(({ name }) => name)).toContain('Descanso 2'));
    expect(server.fake.plans.find(({ name }) => name === 'Descanso 2')!.meals[1].items).toHaveLength(3);
  });
});

it('uma leitura que saiu antes da escrita não traz o estado antigo de volta', async () => {
  const { client } = await open();
  await ready();
  const old: DietDay = server.fake.day(DIET_TODAY);
  let late = (_day: DietDay) => {};
  server.once('GET', /diet\/days/, () => new Promise<DietDay>(resolve => { late = resolve; }));
  void client.invalidateQueries();
  await waitFor(() => expect(server.callsTo('GET', /diet\/days/)).toHaveLength(2));
  click(check('Lanche'));
  await waitFor(() => expect(server.fake.day(DIET_TODAY).meals[2].status).toBe('EATEN'));
  late(old);
  await waitFor(() => expect(kcalOf()).toBe('1.538 de 2.200 kcal'));
});
