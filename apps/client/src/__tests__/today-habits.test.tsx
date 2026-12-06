import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '@/pages/DashboardPage';
import api from '@/services/api';
import { productNow } from '@/lib/product-time';
import { renderWork, task } from './work-fixtures';
import type { HabitOccurrence } from '@/types/statistics';
import type { DayResponse } from '@/types/work';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/hooks/useSound', () => ({ useSound: () => vi.fn() }));
vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

const emptyDay = (date: string): DayResponse => ({
  date,
  timezone: 'America/Recife',
  planned: [],
  completed: [],
  previousPlans: [],
  deadlineAttention: [],
});

function occurrence(overrides: Partial<HabitOccurrence> & Pick<HabitOccurrence, 'habitId' | 'name'>): HabitOccurrence {
  return {
    date: productNow().date,
    state: 'PENDING',
    weeklyTarget: null,
    weekDone: null,
    version: 0,
    ...overrides,
  };
}

function mockDayAndHabits(
  dayResponse: Partial<DayResponse>,
  occurrences: HabitOccurrence[] | (() => Promise<HabitOccurrence[]>),
) {
  vi.mocked(api.get).mockImplementation(async (url, config) => {
    if (url.includes('/task-labels/')) return { data: [] };
    if (url === '/habits/user/7/occurrences') {
      const data = typeof occurrences === 'function' ? await occurrences() : occurrences;
      return { data };
    }
    if (url === '/task/user/7/range') {
      return {
        data: {
          startDate: config?.params?.startDate,
          endDate: config?.params?.endDate,
          timezone: 'America/Recife',
          tasks: [],
        },
      };
    }
    return { data: { ...emptyDay(config?.params?.date ?? productNow().date), ...dayResponse } };
  });
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('Hoje — integração de hábitos (S1)', () => {
  it('renderiza ocorrências sem horário com marcação semântica, marca e reabre', async () => {
    const today = productNow().date;
    let current: HabitOccurrence[] = [
      occurrence({ habitId: 10, name: 'Ler 10 páginas', state: 'PENDING', version: 0 }),
      occurrence({ habitId: 11, name: 'Treinar', state: 'PENDING', weeklyTarget: 3, weekDone: 1, version: 2 }),
    ];
    mockDayAndHabits(
      { planned: [{ ...task, id: 1, title: 'Pagar condomínio', plannedDate: today, startTime: null }] },
      async () => current,
    );
    vi.mocked(api.put).mockImplementation(async (url, body) => {
      const payload = body as { version: number; completed: boolean };
      if (url === `/habits/user/7/10/executions/${today}`) {
        current = current.map(item =>
          item.habitId === 10
            ? { ...item, state: payload.completed ? 'DONE' : 'PENDING', version: item.version + 1 }
            : item,
        );
      }
      return { data: { id: 10, version: payload.version + 1 } };
    });

    renderWork(<DashboardPage />);

    const unscheduled = (await screen.findByRole('heading', { name: 'Sem horário' })).closest('section')!;
    const habitRow = (await within(unscheduled).findByText('Ler 10 páginas')).closest('li')!;
    expect(within(habitRow).getByText('Hábito')).toBeInTheDocument();
    expect(within(habitRow).getByText('pendente')).toBeInTheDocument();
    expect(within(habitRow).getByRole('link', { name: 'Abrir hábito Ler 10 páginas' })).toHaveAttribute('href', '/stats');
    expect(within(habitRow).queryByRole('button', { name: /Ações da tarefa/i })).not.toBeInTheDocument();

    const weeklyRow = within(unscheduled).getByText('Treinar').closest('li')!;
    expect(within(weeklyRow).getByText('1 de 3 nesta semana')).toBeInTheDocument();

    // Header counts 1 task + 2 expected habits = 3
    expect(screen.getByText(/0 de 3 concluídos/)).toBeInTheDocument();

    // Check habit via keyboard / click
    const checkbox = within(habitRow).getByRole('checkbox', { name: 'Concluir hábito Ler 10 páginas' });
    await userEvent.click(checkbox);

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/habits/user/7/10/executions/${today}`, {
        version: 0,
        completed: true,
      }),
    );
    await waitFor(() => expect(within(habitRow).getByText('feito')).toBeInTheDocument());
    expect(screen.getByText(/1 de 3 concluídos/)).toBeInTheDocument();

    // Reopen habit
    const reopenBox = within(habitRow).getByRole('checkbox', { name: 'Reabrir hábito Ler 10 páginas' });
    await userEvent.click(reopenBox);
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/habits/user/7/10/executions/${today}`, {
        version: 1,
        completed: false,
      }),
    );
    await waitFor(() => expect(within(habitRow).getByText('pendente')).toBeInTheDocument());
  });

  it('mostra UPCOMING desabilitado em dia futuro e atrasado em dia passado', async () => {
    mockDayAndHabits({}, [
      occurrence({ habitId: 20, name: 'Estudar SQL', date: '2099-01-10', state: 'UPCOMING' }),
      occurrence({ habitId: 21, name: 'Alongar', date: '2026-11-10', state: 'MISSED' }),
    ]);

    renderWork(<DashboardPage />, '/tasks?date=2099-01-10');

    const upcomingBox = await screen.findByRole('checkbox', { name: 'Concluir hábito Estudar SQL (em breve)' });
    expect(upcomingBox).toBeDisabled();
    expect(screen.getByText('em breve')).toBeInTheDocument();
    expect(screen.getByText('atrasado')).toBeInTheDocument();
  });

  it('exibe hábitos OPTIONAL na seção recolhida "Hábitos livres de hoje" sem contar no total previsto', async () => {
    const today = productNow().date;
    let optState: HabitOccurrence['state'] = 'OPTIONAL';
    mockDayAndHabits(
      { planned: [{ ...task, id: 1, title: 'Tarefa única', plannedDate: today, startTime: '09:00:00' }] },
      async () => [
        occurrence({ habitId: 30, name: 'Correr', state: optState, weeklyTarget: 3, weekDone: 2, version: 0 }),
      ],
    );
    vi.mocked(api.put).mockImplementation(async () => {
      optState = 'DONE';
      return { data: { id: 30, version: 1 } };
    });

    renderWork(<DashboardPage />);

    // OPTIONAL does not count in expected header total (only the 1 task counts)
    expect(await screen.findByText(/0 de 1 concluídas/)).toBeInTheDocument();

    const toggle = screen.getByRole('button', { name: 'Hábitos livres de hoje' });
    expect(toggle).toHaveAttribute('aria-expanded', 'false');
    expect(screen.queryByText('Correr')).not.toBeInTheDocument();

    await userEvent.click(toggle);
    expect(toggle).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByText('Correr')).toBeInTheDocument();
    expect(screen.getByText('2 de 3 nesta semana')).toBeInTheDocument();

    await userEvent.click(screen.getByRole('checkbox', { name: 'Concluir hábito Correr' }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/habits/user/7/30/executions/${today}`, {
        version: 0,
        completed: true,
      }),
    );
  });

  it('mostra alerta local em erro de hábitos mantendo tarefas utilizáveis e permite tentar novamente', async () => {
    const today = productNow().date;
    let shouldFail = true;
    mockDayAndHabits(
      { planned: [{ ...task, id: 1, title: 'Tarefa disponível', plannedDate: today, startTime: '09:00:00' }] },
      async () => {
        if (shouldFail) throw new Error('network error');
        return [occurrence({ habitId: 40, name: 'Hábito recuperado', state: 'PENDING' })];
      },
    );

    renderWork(<DashboardPage />);

    expect(await screen.findByText('Tarefa disponível')).toBeInTheDocument();
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent('Não foi possível carregar os hábitos');

    shouldFail = false;
    await userEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Hábito recuperado')).toBeInTheDocument();
    expect(screen.queryByText('Não foi possível carregar os hábitos')).not.toBeInTheDocument();
  });

  it('omite seção de hábitos livres quando não há hábitos no dia', async () => {
    mockDayAndHabits({}, []);
    renderWork(<DashboardPage />);
    expect(await screen.findByText('Nenhuma tarefa')).toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Hábitos livres de hoje' })).not.toBeInTheDocument();
  });

  it('trata VERSION_CONFLICT exibindo feedback e recarregando ocorrências', async () => {
    const today = productNow().date;
    let version = 0;
    mockDayAndHabits({}, async () => [
      occurrence({ habitId: 50, name: 'Escrever', state: 'PENDING', version }),
    ]);
    vi.mocked(api.put).mockImplementationOnce(async () => {
      version = 1;
      throw new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code: 'VERSION_CONFLICT', message: 'O hábito mudou.' },
      });
    });

    renderWork(<DashboardPage />);
    await userEvent.click(await screen.findByRole('checkbox', { name: 'Concluir hábito Escrever' }));

    expect(await screen.findByRole('alert')).toHaveTextContent(/O hábito mudou em outra sessão/i);
    await waitFor(() =>
      expect(
        vi.mocked(api.get).mock.calls.filter(([url]) => url === '/habits/user/7/occurrences').length,
      ).toBeGreaterThanOrEqual(2),
    );
    expect(api.put).toHaveBeenCalledWith(`/habits/user/7/50/executions/${today}`, {
      version: 0,
      completed: true,
    });
  });

  it('não busca nem exibe hábitos no modo Semana (D13)', async () => {
    mockDayAndHabits({}, [
      occurrence({ habitId: 60, name: 'Não aparece na semana', state: 'PENDING' }),
    ]);

    renderWork(<DashboardPage />, '/tasks?date=2026-10-25&view=week');
    expect(await screen.findByText(/Semana de 25 de outubro/)).toBeInTheDocument();
    expect(screen.queryByText('Não aparece na semana')).not.toBeInTheDocument();
    expect(screen.queryByRole('heading', { name: 'Hábitos livres de hoje' })).not.toBeInTheDocument();
    expect(
      vi.mocked(api.get).mock.calls.some(([url]) => url === '/habits/user/7/occurrences'),
    ).toBe(false);
  });
});
