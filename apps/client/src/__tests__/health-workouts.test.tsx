import { act, cleanup, fireEvent, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { Route, Routes } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { TodayWorkoutCard } from '@/components/health/TodayWorkoutCard';
import { Toaster, toast } from '@/components/ui/sonner';
import { clearLiveSessions } from '@/lib/live-session';
import HealthWorkoutsPage from '@/pages/HealthWorkoutsPage';
import type { CustomExercise, HealthSummary, WorkoutSession } from '@/types/health';
import { visualHealth } from '../../e2e/visual/health-fixtures';
import { freeSession, visualRoutines, visualSession } from '../../e2e/visual/workout-fixtures';
import { mockWorkouts, offline, refusal } from './workout-api';
import { renderWork } from './work-fixtures';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/context/SettingsContext', () => ({ useSettings: () => ({ preferences: { theme: 'light' } }) }));
vi.mock('@/services/api', () => ({ default: { get: vi.fn(), put: vi.fn(), post: vi.fn(), delete: vi.fn() } }));
vi.mock('@/lib/photo', async original => ({
  ...(await original<typeof import('@/lib/photo')>()),
  preparePhoto: async (file: File) => { if (!file.type.startsWith('image/') || file.type.includes('svg')) throw new Error('unsupported'); return file; },
}));

const SESSIONS = /^\/workouts\/sessions$/;
const CUSTOM = /^\/exercises\/custom$/;
const PHOTOS = /\/photos\/(START|END)$/;
const push = visualSession();

beforeEach(() => {
  window.innerWidth = 1440;
  URL.createObjectURL = vi.fn(() => 'blob:photo');
  URL.revokeObjectURL = vi.fn();
});
afterEach(() => {
  act(() => { toast.dismiss(); });
  cleanup();
  clearLiveSessions();
});

const LIVE = <Route path="/health/workouts/live/:id" element={<p>Treino aberto</p>} />;
async function open(options: Parameters<typeof mockWorkouts>[0] = { session: null }) {
  const api = mockWorkouts(options);
  const view = renderWork(<><Routes><Route path="/health/workouts" element={<HealthWorkoutsPage />} />{LIVE}</Routes><Toaster /></>, '/health/workouts');
  await screen.findByRole('region', { name: 'Histórico recente' });
  return { api, user: userEvent.setup(), ...view };
}
const started = (session: WorkoutSession = { ...push, id: 40, name: 'Pull B — Costas e Bíceps' }) => () => session;
const inProgress = () => { throw refusal(409, { code: 'SESSION_IN_PROGRESS' }); };

describe('começar um treino', () => {
  it('inicia o próximo da ficha com uma chave própria', async () => {
    const { api, user } = await open();
    api.once('POST', SESSIONS, started());
    await user.click(await screen.findByRole('button', { name: 'Iniciar Pull B' }));
    expect(await screen.findByText('Treino aberto')).toBeVisible();
    expect(api.callsTo('POST', SESSIONS)).toHaveLength(1);
    expect(api.callsTo('POST', SESSIONS)[0]).toMatchObject({ body: { workoutId: 2 }, headers: { 'Idempotency-Key': expect.stringMatching(/.+/) } });
  });

  it('com outro em andamento, pergunta e só troca quando a pessoa confirma', async () => {
    const live = { ...push, id: 25, name: 'Push A — Peito', workoutId: 1 };
    const { api, user } = await open({ session: live });
    api.once('POST', SESSIONS, inProgress);
    await user.click(await screen.findByRole('radio', { name: /Pull B/ }).catch(() => screen.getByRole('button', { name: /^Pull B/ })));
    await user.click(screen.getByRole('button', { name: 'Iniciar Pull B' }));
    const ask = await screen.findByRole('dialog', { name: 'Push A ainda está em andamento' });
    expect(ask).toHaveTextContent('Para começar Pull B, Push A é encerrado com as 3 séries que você fez.');
    await user.click(within(ask).getByRole('button', { name: 'Ficar em Push A' }));
    expect(api.callsTo('POST', SESSIONS)).toHaveLength(1);

    api.once('POST', SESSIONS, inProgress);
    await user.click(screen.getByRole('button', { name: 'Iniciar Pull B' }));
    api.once('POST', SESSIONS, started());
    await user.click(within(await screen.findByRole('dialog', { name: /ainda está em andamento/ })).getByRole('button', { name: 'Salvar e começar Pull B' }));
    expect(await screen.findByText('Treino aberto')).toBeVisible();
    const calls = api.callsTo('POST', SESSIONS);
    expect(calls.map(({ body }) => body)).toEqual([{ workoutId: 2 }, { workoutId: 2 }, { workoutId: 2, replacesSessionId: 25 }]);
    expect(calls[2].headers['Idempotency-Key']).not.toBe(calls[1].headers['Idempotency-Key']);
  });

  it('o treino livre que ficou vazio dá lugar sem perguntar', async () => {
    const { api, user } = await open({ session: freeSession() });
    api.once('POST', SESSIONS, inProgress);
    api.once('POST', SESSIONS, started());
    await user.click(await screen.findByRole('button', { name: 'Iniciar Pull B' }));
    expect(await screen.findByText('Treino aberto')).toBeVisible();
    expect(api.callsTo('POST', SESSIONS)[1].body).toEqual({ workoutId: 2, replacesSessionId: 26 });
  });

  it('sem resposta, a nova tentativa usa a mesma chave', async () => {
    const { api, user } = await open();
    api.once('POST', SESSIONS, () => { throw offline(); });
    const button = await screen.findByRole('button', { name: 'Iniciar Pull B' });
    await user.click(button);
    expect(await screen.findByText(/Tente de novo: ele não é criado duas vezes/)).toBeVisible();
    api.once('POST', SESSIONS, started());
    await user.click(button);
    await screen.findByText('Treino aberto');
    const [first, second] = api.callsTo('POST', SESSIONS);
    expect(second.headers['Idempotency-Key']).toBe(first.headers['Idempotency-Key']);
  });
});

describe('Resumo: Iniciar, Continuar e Repetir', () => {
  const card = (summary: HealthSummary, options?: Parameters<typeof mockWorkouts>[0]) => {
    const api = mockWorkouts(options);
    renderWork(<><Routes><Route path="/health" element={<TodayWorkoutCard summary={summary} />} />{LIVE}</Routes><Toaster /></>, '/health');
    return { api, user: userEvent.setup() };
  };
  const finished = { ...visualHealth, days: visualHealth.days.map(day => ({ ...day, workouts: day.workouts.map(workout => ({ ...workout, status: 'FINISHED' as const, finishedAt: '2026-12-25T14:00:00Z' })) })) };

  it('Continuar só abre o treino que já existe', async () => {
    const { api, user } = card(visualHealth);
    await user.click(screen.getByRole('button', { name: 'Continuar' }));
    expect(await screen.findByText('Treino aberto')).toBeVisible();
    expect(api.callsTo('POST', SESSIONS)).toEqual([]);
  });

  it('Repetir um treino livre começa outro com os mesmos exercícios', async () => {
    const done: WorkoutSession = { ...push, workoutId: null, routineId: null, status: 'FINISHED', finishedAt: '2026-12-25T14:00:00Z' };
    const { api, user } = card(finished, { session: done });
    api.once('POST', SESSIONS, () => { const next = { ...freeSession(), id: 41 }; api.fake.session = next; return next; });
    await user.click(screen.getByRole('button', { name: 'Repetir' }));
    expect(await screen.findByText('Treino aberto')).toBeVisible();
    expect(api.callsTo('POST', SESSIONS)[0].body).toEqual({});
    expect(api.callsTo('POST', /\/41\/exercises$/)[0].body).toEqual({ exercises: push.exercises.map(({ exercise: { source, id } }) => ({ source, id })) });
  });
});

describe('biblioteca', () => {
  const library = async (options?: Parameters<typeof mockWorkouts>[0]) => {
    const view = await open(options);
    await view.user.click(screen.getByRole('radio', { name: /^Biblioteca/ }));
    await screen.findByRole('button', { name: /^Puxada frontal na polia/ });
    return view;
  };
  const count = () => screen.getAllByRole('status').find(status => /exercícios?$/.test(status.textContent ?? ''))?.textContent;

  it('o músculo escolhido no corpo ou na lista muda os dois e o resultado, também pelo teclado', async () => {
    const { user } = await library();
    expect(count()).toBe('16 exercícios');
    const filter = within(screen.getByRole('group', { name: 'Filtrar por músculo' }).parentElement!);
    await user.click(filter.getByRole('radio', { name: /^Costas/ }));
    expect(screen.getByRole('heading', { name: 'Foco em Costas' })).toBeVisible();
    expect(screen.getByRole('heading', { name: 'Costas como apoio' })).toBeVisible();
    expect(count()).toBe('7 exercícios');
    const body = filter.getAllByRole('button', { name: /Costas/ })[0];
    expect(body).toHaveAttribute('aria-pressed', 'true');

    const chest = filter.getAllByRole('button', { name: /Peito/ })[0];
    act(() => chest.focus());
    await user.keyboard('{Enter}');
    expect(filter.getByRole('radio', { name: /^Peito/ })).toBeChecked();
    expect(count()).toBe('2 exercícios');
  });

  it('sem resultado oferece limpar ou criar com o que foi buscado', async () => {
    const { user } = await library();
    await user.click(screen.getByRole('button', { name: 'Buscar exercício' }));
    await user.type(screen.getByRole('searchbox', { name: 'Buscar exercício' }), 'remada no barco');
    expect(await screen.findByText('Nenhum exercício encontrado')).toBeVisible();
    await user.click(screen.getByRole('button', { name: 'Criar exercício' }));
    const form = await screen.findByRole('dialog', { name: 'Novo exercício' });
    expect(within(form).getByLabelText('Nome do exercício')).toHaveValue('remada no barco');
    await user.click(within(form).getByRole('button', { name: 'Cancelar' }));
    await user.click(await screen.findByRole('button', { name: 'Limpar filtros' }));
    await waitFor(() => expect(count()).toBe('16 exercícios'));
  });

  it('a demonstração credita a obra, e a mídia que não carrega tem uma saída', async () => {
    const { user } = await library();
    await user.click(screen.getByRole('button', { name: /^Puxada frontal na polia/ }));
    const demo = await screen.findByRole('dialog', { name: 'Puxada frontal na polia' });
    expect(await within(demo).findByRole('link', { name: /Open Exercises Dataset/ })).toHaveAttribute('href', 'https://github.com/laurentwu/open-exercises-dataset');
    expect(within(demo).getByRole('link', { name: /CC BY 4\.0/ })).toHaveAttribute('href', 'https://creativecommons.org/licenses/by/4.0/');
    act(() => { demo.querySelectorAll('img').forEach(image => image.dispatchEvent(new Event('error'))); });
    expect(await within(demo).findByText('Não foi possível carregar a demonstração de Puxada frontal na polia.')).toBeVisible();
    await user.click(within(demo).getByRole('button', { name: 'Tentar de novo' }));
    await waitFor(() => expect(demo.querySelector('img')).not.toBeNull());
  });

  it('a foto em pé aparece inteira, e a deitada preenche o quadro', async () => {
    const { user } = await library();
    await user.click(screen.getByRole('button', { name: /^Puxada frontal na polia/ }));
    const demo = await screen.findByRole('dialog', { name: 'Puxada frontal na polia' });
    const image = await waitFor(() => { const found = demo.querySelector('img'); expect(found).not.toBeNull(); return found!; });
    const load = (width: number, height: number) => {
      Object.defineProperties(image, { naturalWidth: { configurable: true, value: width }, naturalHeight: { configurable: true, value: height } });
      fireEvent.load(image);
    };
    load(600, 800);
    expect(image).toHaveClass('object-contain');
    load(800, 600);
    expect(image).toHaveClass('object-cover');
  });
});

describe('cadastro de exercício', () => {
  const saved = (change: Partial<CustomExercise> = {}): CustomExercise =>
    ({ id: 9, version: 0, name: 'Remada do clube', primaryMuscle: 'BACK', secondaryMuscles: [], equipment: 'MACHINE', note: null, link: null, startPhoto: null, endPhoto: null, ...change });
  const photo = { url: '/health/exercises/custom/photos/content/1', contentType: 'image/jpeg', expiresAt: '2026-12-25T15:05:00Z' };
  const picture = (name: string, type = 'image/jpeg') => new File(['x'], name, { type });
  const form = async () => {
    const view = await open();
    await view.user.click(screen.getByRole('radio', { name: /^Biblioteca/ }));
    await view.user.click(await screen.findByRole('button', { name: 'Novo exercício' }));
    const dialog = within(await screen.findByRole('dialog', { name: 'Novo exercício' }));
    await view.user.type(dialog.getByLabelText('Nome do exercício'), 'Remada do clube');
    return { ...view, dialog, files: dialog.getByLabelText<HTMLInputElement>('Arquivos das fotos do movimento') };
  };

  it.each([0, 1, 2])('cria com %i foto(s)', async photos => {
    const { api, user, dialog, files } = await form();
    api.once('POST', CUSTOM, () => saved());
    let version = 0;
    api.always('PUT', PHOTOS, ({ path }) => saved({ version: ++version, [path.endsWith('START') ? 'startPhoto' : 'endPhoto']: photo }));
    if (photos) await user.upload(files, [picture('a.jpg'), picture('b.jpg')].slice(0, photos));
    await user.click(dialog.getByRole('button', { name: 'Criar exercício' }));
    expect(await screen.findByText('Exercício criado')).toBeVisible();
    expect(api.callsTo('POST', CUSTOM)[0].body).toEqual({ name: 'Remada do clube', primaryMuscle: 'BACK', equipment: 'MACHINE', note: '' });
    expect(api.callsTo('PUT', PHOTOS).map(({ path, headers }) => [path.split('/').pop(), headers['If-Match']]))
      .toEqual([['START', '"0"'], ['END', '"1"']].slice(0, photos));
  });

  it('avisa o arquivo que não é foto', async () => {
    const { user, files, dialog } = await form();
    await userEvent.setup({ applyAccept: false }).upload(files, picture('a.svg', 'image/svg+xml'));
    expect(await dialog.findByText('Não foi possível abrir essa foto. Use JPG, PNG ou WebP.')).toBeVisible();
    expect(dialog.getByRole('button', { name: /^Início.*Adicionar foto/ })).toBeVisible();
    await user.upload(files, picture('a.jpg'));
    expect(await dialog.findByRole('button', { name: 'Início: trocar foto' })).toBeVisible();
    expect(dialog.queryByText(/Não foi possível abrir essa foto/)).toBeNull();
  });

  it('a foto recusada não perde o exercício, e repetir não cria outro', async () => {
    const { api, user, dialog, files } = await form();
    api.once('POST', CUSTOM, () => saved());
    api.once('PUT', PHOTOS, () => { throw refusal(413); });
    await user.upload(files, picture('a.jpg'));
    await user.click(dialog.getByRole('button', { name: 'Criar exercício' }));
    expect(await dialog.findByText(/O exercício está salvo, mas a foto do início não foi enviada\. Envie uma imagem de até 2 MB\./)).toBeVisible();
    api.once('PUT', PHOTOS, () => saved({ version: 1, startPhoto: photo }));
    await user.click(dialog.getByRole('button', { name: 'Salvar exercício' }));
    expect(await screen.findByText('Exercício criado')).toBeVisible();
    expect(api.callsTo('POST', CUSTOM)).toHaveLength(1);
    expect(api.callsTo('PUT', PHOTOS)).toHaveLength(2);
  });

  describe('depois de uma mudança em outro aparelho', () => {
    const other = { ...photo, url: '/health/exercises/custom/photos/content/2' };
    const edit = async (start: CustomExercise) => {
      const view = await open();
      const { api, user } = view;
      let now = start;
      // As in the API, each reading signs the links again.
      let reads = 0;
      const signed = (of: CustomExercise['startPhoto']) => of && { ...of, url: `${of.url}?signature=${++reads}` };
      api.always('GET', /\/exercises\/custom\/1$/, () => ({ ...now, startPhoto: signed(now.startPhoto), endPhoto: signed(now.endPhoto) }));
      api.always('PUT', /\/exercises\/custom\/1$/, ({ body, headers }) => {
        if (headers['If-Match'] !== `"${now.version}"`) throw refusal(409, { code: 'VERSION_CONFLICT' });
        now = { ...now, ...(body as object), version: now.version + 1 };
        return now;
      });
      api.always('DELETE', PHOTOS, ({ path, headers }) => {
        if (headers['If-Match'] !== `"${now.version}"`) throw refusal(409, { code: 'VERSION_CONFLICT' });
        now = { ...now, version: now.version + 1, [path.endsWith('START') ? 'startPhoto' : 'endPhoto']: null };
        return now;
      });
      await user.click(screen.getByRole('radio', { name: /^Biblioteca/ }));
      await user.click(await screen.findByRole('button', { name: /^Remada articulada do clube/ }));
      await user.click(await screen.findByRole('button', { name: 'Editar' }));
      const dialog = within(await screen.findByRole('dialog', { name: 'Editar exercício' }));
      const rename = async () => {
        await user.clear(dialog.getByLabelText('Nome do exercício'));
        await user.type(dialog.getByLabelText('Nome do exercício'), 'Meu nome');
      };
      const save = () => user.click(dialog.getByRole('button', { name: 'Salvar exercício' }));
      const conflict = async () => { await save(); expect(await dialog.findByText(/Este exercício mudou em outro lugar/)).toBeVisible(); };
      return { ...view, dialog, rename, save, conflict, elsewhere: (change: Partial<CustomExercise>) => { now = { ...now, ...change, version: now.version + 1 }; }, now: () => now };
    };
    const picturesIn = () => [...screen.getByRole('dialog', { name: 'Editar exercício' }).querySelectorAll('img')].map(image => image.getAttribute('src')!.split('/').pop()!.split('?')[0]);

    it('a foto incluída lá aparece e não é apagada, e o campo não tocado segue a API', async () => {
      const { api, dialog, rename, save, conflict, elsewhere, now } = await edit(saved({ id: 1 }));
      await rename();
      elsewhere({ startPhoto: photo, equipment: 'CABLE' });
      await conflict();
      expect(picturesIn()).toEqual(['1']);
      expect(dialog.getByRole('combobox', { name: 'Equipamento' })).toHaveTextContent('Cabo');
      await save();
      expect(await screen.findByText('Exercício salvo')).toBeVisible();
      expect(api.callsTo('DELETE', PHOTOS)).toEqual([]);
      expect(now()).toMatchObject({ name: 'Meu nome', equipment: 'CABLE', startPhoto: photo });
    });

    it('a foto trocada lá aparece no lugar da antiga', async () => {
      const { api, rename, save, conflict, elsewhere } = await edit(saved({ id: 1, startPhoto: photo }));
      await rename();
      elsewhere({ startPhoto: other });
      await conflict();
      expect(picturesIn()).toEqual(['2']);
      await save();
      expect(await screen.findByText('Exercício salvo')).toBeVisible();
      expect([...api.callsTo('DELETE', PHOTOS), ...api.callsTo('PUT', PHOTOS)]).toEqual([]);
    });

    it('a foto que a pessoa removeu sai depois do conflito', async () => {
      const { user, dialog, rename, save, conflict, elsewhere, now } = await edit(saved({ id: 1, startPhoto: photo, endPhoto: other }));
      await rename();
      await user.click(dialog.getByRole('button', { name: 'Remover foto do início' }));
      elsewhere({ equipment: 'CABLE' });
      await conflict();
      expect(picturesIn()).toEqual(['2']);
      await save();
      expect(await screen.findByText('Exercício salvo')).toBeVisible();
      expect(now()).toMatchObject({ name: 'Meu nome', startPhoto: null, endPhoto: other });
    });

    it('a remoção vale para a foto que a pessoa viu, não para a que entrou no lugar', async () => {
      const { api, user, dialog, rename, save, conflict, elsewhere, now } = await edit(saved({ id: 1, startPhoto: photo }));
      await rename();
      await user.click(dialog.getByRole('button', { name: 'Remover foto do início' }));
      elsewhere({ startPhoto: other });
      await conflict();
      expect(picturesIn()).toEqual(['2']);
      await save();
      expect(await screen.findByText('Exercício salvo')).toBeVisible();
      expect(api.callsTo('DELETE', PHOTOS)).toEqual([]);
      expect(now().startPhoto).toEqual(other);
    });

    it('remover a foto que já saiu lá não é erro', async () => {
      const { api, user, dialog, save, elsewhere } = await edit(saved({ id: 1, startPhoto: photo }));
      await user.click(dialog.getByRole('button', { name: 'Remover foto do início' }));
      elsewhere({ startPhoto: null });
      await save();
      expect(await screen.findByText('Exercício salvo')).toBeVisible();
      expect(api.callsTo('DELETE', PHOTOS)).toHaveLength(1);
    });

    it('escolher e tirar uma foto nova não apaga a que entrou lá', async () => {
      const { api, user, dialog, rename, save, conflict, elsewhere, now } = await edit(saved({ id: 1 }));
      await rename();
      await user.upload(dialog.getByLabelText('Arquivos das fotos do movimento'), picture('a.jpg'));
      await user.click(await dialog.findByRole('button', { name: 'Remover foto do início' }));
      elsewhere({ startPhoto: photo });
      await conflict();
      await save();
      expect(await screen.findByText('Exercício salvo')).toBeVisible();
      expect(api.callsTo('DELETE', PHOTOS)).toEqual([]);
      expect(now().startPhoto).toEqual(photo);
    });
  });
});

describe('fichas', () => {
  it('a edição que bate com outra mudança fica na tela até a pessoa escolher', async () => {
    const { api, user } = await open();
    await user.click(await screen.findByRole('button', { name: /^Editar/ }));
    const editor = within(await screen.findByRole('dialog', { name: 'Editar ficha de treino' }));
    const name = editor.getByLabelText('Nome da ficha');
    await user.clear(name);
    await user.type(name, 'Minha ficha');
    const [first] = visualRoutines;
    api.once('PUT', /\/routines\/1$/, () => { throw refusal(409, { code: 'VERSION_CONFLICT' }); });
    api.always('GET', /\/routines$/, () => [{ ...first, version: 5, name: 'De outro lugar' }]);
    api.always('PUT', /\/routines\/1$/, ({ body }) => ({ ...first, ...(body as object), workouts: first.workouts, version: 6 }));
    await user.click(editor.getByRole('button', { name: 'Salvar ficha' }));
    expect(await editor.findByText(/Esta ficha mudou em outro lugar/)).toBeVisible();
    expect(name).toHaveValue('Minha ficha');
    await user.click(editor.getByRole('button', { name: 'Salvar a minha versão' }));
    await waitFor(() => expect(api.callsTo('PUT', /\/routines\/1$/)).toHaveLength(2));
    expect(api.callsTo('PUT', /\/routines\/1$/)[1]).toMatchObject({ body: { name: 'Minha ficha' }, headers: { 'If-Match': '"5"' } });
  });

  it('sem conexão oferece tentar de novo e volta com as fichas', async () => {
    const api = mockWorkouts({ session: null });
    api.once('GET', /^\/workouts\/routines$/, () => { throw refusal(400); });
    renderWork(<HealthWorkoutsPage />, '/health/workouts');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar seus treinos');
    await userEvent.setup().click(within(alert).getByRole('button', { name: 'Tentar de novo' }));
    expect(await screen.findByRole('button', { name: 'Iniciar Pull B' })).toBeVisible();
  });
});
