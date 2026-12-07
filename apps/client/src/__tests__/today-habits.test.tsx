import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { DashboardPage } from '@/pages/DashboardPage';
import { HabitManager } from '@/components/statistics/HabitAnalysis';
import { groupTasksByPeriod } from '@/lib/tasks';
import api from '@/services/api';
import { productNow } from '@/lib/product-time';
import { renderWork, task } from './work-fixtures';
import type { Habit, HabitOccurrence } from '@/types/statistics';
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
    startTime: null,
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
    const habitBadge = within(habitRow).getByText('Hábito');
    expect(habitBadge).toHaveClass('border-primary/40', 'text-primary');
    expect(within(habitRow).queryByText('pendente')).not.toBeInTheDocument();
    expect(within(habitRow).queryByRole('button', { name: /Ações da tarefa/i })).not.toBeInTheDocument();

    // DropdownMenu ⋯ contains "Abrir hábito" linking to /habits?habit=10
    await userEvent.click(within(habitRow).getByRole('button', { name: 'Ações do hábito Ler 10 páginas' }));
    const openHabitLink = await screen.findByRole('menuitem', { name: 'Abrir hábito' });
    expect(openHabitLink).toHaveAttribute('href', '/habits?habit=10');
    await userEvent.keyboard('{Escape}');

    const weeklyRow = within(unscheduled).getByText('Treinar').closest('li')!;
    const weeklyProgress = within(weeklyRow).getByText('1 de 3 nesta semana');
    expect(weeklyProgress.tagName).toBe('P');
    expect(weeklyProgress).toHaveClass('text-xs', 'text-muted-foreground');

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
    await waitFor(() =>
      expect(within(habitRow).getByRole('checkbox', { name: 'Reabrir hábito Ler 10 páginas' })).toBeChecked(),
    );
    expect(within(habitRow).queryByText('feito')).not.toBeInTheDocument();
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
    await waitFor(() =>
      expect(within(habitRow).getByRole('checkbox', { name: 'Concluir hábito Ler 10 páginas' })).not.toBeChecked(),
    );
  });

  it('mostra UPCOMING desabilitado com opacity-65 e badge Previsto em dia futuro e Falta em dia passado', async () => {
    mockDayAndHabits({}, [
      occurrence({ habitId: 20, name: 'Estudar SQL', date: '2099-01-10', state: 'UPCOMING' }),
      occurrence({ habitId: 21, name: 'Alongar', date: '2026-11-10', state: 'MISSED' }),
    ]);

    renderWork(<DashboardPage />, '/tasks?date=2099-01-10');

    const upcomingBox = await screen.findByRole('checkbox', {
      name: 'Hábito futuro Estudar SQL (indisponível para marcação)',
    });
    expect(upcomingBox).toBeDisabled();
    expect(upcomingBox.closest('li')).toHaveClass('opacity-65');
    expect(screen.getByText('Previsto')).toBeInTheDocument();

    const missedBadge = screen.getByText('Falta');
    expect(missedBadge).toHaveClass('border-negative/50', 'text-negative');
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

describe('Horário opcional em hábitos (S2)', () => {
  it('agrupa ocorrências com horário nas faixas de groupTasksByPeriod e ordena por horário', () => {
    const periods = groupTasksByPeriod(
      [],
      [
        occurrence({ habitId: 1, name: 'Jantar leve', startTime: '19:30:00' }),
        occurrence({ habitId: 2, name: 'Meditar', startTime: '07:00:00' }),
        occurrence({ habitId: 3, name: 'Alongar', startTime: '14:00:00' }),
        occurrence({ habitId: 4, name: 'Ler', startTime: null }),
        occurrence({ habitId: 5, name: 'Café', startTime: '06:30:00' }),
      ],
    );

    expect(periods.find(p => p.id === 'morning')?.habits.map(h => h.name)).toEqual(['Café', 'Meditar']);
    expect(periods.find(p => p.id === 'afternoon')?.habits.map(h => h.name)).toEqual(['Alongar']);
    expect(periods.find(p => p.id === 'night')?.habits.map(h => h.name)).toEqual(['Jantar leve']);
  });

  it('distribui ocorrências com horário nas faixas Manhã/Tarde/Noite com tabular-nums e mantém sem horário em Sem horário', async () => {
    const today = productNow().date;
    mockDayAndHabits(
      { planned: [{ ...task, id: 1, title: 'Reunião', plannedDate: today, startTime: '09:00:00' }] },
      [
        occurrence({ habitId: 10, name: 'Correr', startTime: '07:00:00', state: 'PENDING' }),
        occurrence({ habitId: 11, name: 'Estudar SQL', startTime: '19:00:00', state: 'PENDING' }),
        occurrence({ habitId: 12, name: 'Beber água', startTime: null, state: 'PENDING' }),
      ],
    );

    renderWork(<DashboardPage />);

    const morning = (await screen.findByRole('heading', { name: 'Manhã' })).closest('section')!;
    const morningHabit = (await within(morning).findByText('Correr')).closest('li')!;
    const morningTime = within(morningHabit).getByText('07:00');
    expect(morningTime).toHaveClass('tabular-nums');
    expect(within(morning).getByText('2 itens')).toBeInTheDocument();

    const night = screen.getByRole('heading', { name: 'Noite' }).closest('section')!;
    const nightHabit = within(night).getByText('Estudar SQL').closest('li')!;
    expect(within(nightHabit).getByText('19:00')).toHaveClass('tabular-nums');
    expect(within(night).getByText('1 item')).toBeInTheDocument();

    // P2-1: scheduled habits with startTime appear in DayLine and focus their row on click
    const dayLine = screen.getByRole('list', { name: 'Linha do dia' });
    const sqlMarker = within(dayLine).getByRole('button', { name: '19:00, hábito Estudar SQL, pendente' });
    expect(sqlMarker).toBeInTheDocument();
    expect(within(dayLine).queryByRole('button', { name: /Beber água/ })).not.toBeInTheDocument();
    await userEvent.click(sqlMarker);
    expect(document.activeElement).toHaveAttribute('id', `habit-row-11-${today}`);

    const unscheduled = screen.getByRole('heading', { name: 'Sem horário' }).closest('section')!;
    expect(within(unscheduled).getByText('Beber água')).toBeInTheDocument();
    expect(within(unscheduled).queryByText('Correr')).not.toBeInTheDocument();
    expect(within(unscheduled).queryByText('Estudar SQL')).not.toBeInTheDocument();
  });

  it('permite criar, editar e limpar startTime no HabitManager exibindo horário em tabular-nums e aviso de vigência', async () => {
    const today = productNow().date;
    const existingHabit: Habit = {
      id: 42,
      name: 'Estudar SQL',
      createdOn: today,
      startDate: today,
      endDate: null,
      archivedOn: null,
      version: 1,
      startTime: '07:00:00',
      schedules: [{ startDate: today, endDate: null, weekdays: [1, 3, 5], weeklyTarget: null, startTime: '07:00:00' }],
      pauses: [],
      days: [{ date: today, state: 'PENDING' }],
      completed: 0,
      expected: 1,
      previousCompleted: 0,
      previousExpected: 0,
      currentStreak: 0,
      longestStreak: 0,
    };

    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/habits/user/7') {
        return {
          data: {
            period: { startDate: today, endDate: today, previousStartDate: today, previousEndDate: today, today, timezone: 'America/Recife' },
            coverageFrom: today,
            habits: [existingHabit],
            days: [],
            previousDays: [],
            completed: 0,
            expected: 1,
            previousCompleted: 0,
            previousExpected: 0,
          },
        };
      }
      return { data: [] };
    });
    vi.mocked(api.post).mockResolvedValue({ data: { ...existingHabit, id: 43, name: 'Meditar', startTime: '09:00:00' } });
    vi.mocked(api.put).mockResolvedValue({ data: { ...existingHabit, version: 2 } });

    const opener = { current: null };
    renderWork(<HabitManager open onOpenChange={() => {}} today={today} opener={opener} />);

    // Displays current active startTime with tabular-nums
    const currentTime = await screen.findByText('07:00');
    expect(currentTime).toHaveClass('tabular-nums');

    // Create new habit with quick-pick shortcut 09:00
    await userEvent.click(screen.getByRole('button', { name: /Novo hábito/i }));
    await userEvent.type(screen.getByLabelText('Nome'), 'Meditar');
    await userEvent.click(screen.getByRole('button', { name: '09:00' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar hábito' }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/habits/user/7',
        expect.objectContaining({ name: 'Meditar', startTime: '09:00:00' }),
        expect.objectContaining({ headers: expect.objectContaining({ 'Idempotency-Key': expect.any(String) }) }),
      ),
    );

    // Edit existing habit: shows tomorrow-effective notice and allows updating time
    await userEvent.click(screen.getByRole('button', { name: /Editar/i }));
    expect(screen.getByText(/Alterações na frequência ou no horário valem a partir de amanhã/i)).toBeInTheDocument();
    const timeInput = screen.getByLabelText('Horário (opcional)');
    expect(timeInput).toHaveValue('07:00');
    await userEvent.clear(timeInput);
    await userEvent.type(timeInput, '19:30');
    await userEvent.click(screen.getByRole('button', { name: 'Salvar hábito' }));

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith('/habits/user/7/42', {
        version: 1,
        name: 'Estudar SQL',
        weekdays: [1, 3, 5],
        weeklyTarget: null,
        startTime: '19:30:00',
      }),
    );

    // Edit again and clear startTime using "Sem horário"
    await userEvent.click(screen.getByRole('button', { name: /Editar/i }));
    await userEvent.click(screen.getByRole('button', { name: 'Sem horário' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar hábito' }));

    await waitFor(() =>
      expect(api.put).toHaveBeenLastCalledWith('/habits/user/7/42', {
        version: 1,
        name: 'Estudar SQL',
        weekdays: [1, 3, 5],
        weeklyTarget: null,
        startTime: null,
      }),
    );
  });
});

describe('Hoje — contexto de meta e marco no HabitOccurrenceRow (S5A)', () => {
  it('exibe chip compacto com contexto de Meta ou Marco quando presente', async () => {
    mockDayAndHabits({}, [
      occurrence({
        habitId: 21,
        name: 'Ler 10 páginas',
        goal: { id: 10, title: 'Engenheiro Júnior' },
        milestone: null,
      }),
      occurrence({
        habitId: 22,
        name: 'Estudar SQL',
        goal: { id: 10, title: 'Engenheiro Júnior' },
        milestone: { id: 101, title: 'Fundamentos' },
      }),
      occurrence({
        habitId: 23,
        name: 'Alongar',
        goal: null,
        milestone: null,
      }),
    ]);

    renderWork(<DashboardPage />);

    const goalRow = (await screen.findByText('Ler 10 páginas')).closest('li')!;
    expect(within(goalRow).getByText('Hábito')).toHaveClass('border-primary/40', 'text-primary');
    expect(within(goalRow).getByText('Engenheiro Júnior')).toHaveClass('max-w-48', 'truncate');

    const milestoneRow = screen.getByText('Estudar SQL').closest('li')!;
    expect(within(milestoneRow).getByText('Hábito')).toBeInTheDocument();
    expect(within(milestoneRow).getByText('Fundamentos')).toHaveClass('max-w-48', 'truncate');

    const independentRow = screen.getByText('Alongar').closest('li')!;
    expect(within(independentRow).getByText('Hábito')).toBeInTheDocument();
    expect(within(independentRow).queryByText('Engenheiro Júnior')).not.toBeInTheDocument();
    expect(within(independentRow).queryByText('Fundamentos')).not.toBeInTheDocument();
  });

  it('agrupa tarefa e hábito no mesmo minuto na DayLine e foca a linha do hábito pelo menu', async () => {
    const today = productNow().date;
    mockDayAndHabits(
      { planned: [{ ...task, id: 1, title: 'Daily', plannedDate: today, startTime: '09:00:00' }] },
      [
        occurrence({ habitId: 25, name: 'Alongar', date: today, startTime: '09:00:00', state: 'PENDING' }),
        occurrence({ habitId: 26, name: 'Livre com hora', date: today, startTime: '15:00:00', state: 'OPTIONAL' }),
      ],
    );

    renderWork(<DashboardPage />);

    const dayLine = await screen.findByRole('list', { name: 'Linha do dia' });
    expect(within(dayLine).queryByRole('button', { name: /Livre com hora/ })).not.toBeInTheDocument();

    const groupedMarker = await within(dayLine).findByRole('button', { name: '09:00, 2 itens' });
    await userEvent.click(groupedMarker);
    await userEvent.click(await screen.findByRole('menuitem', { name: '09:00, hábito Alongar, pendente' }));

    await waitFor(() => expect(document.activeElement).toHaveAttribute('id', `habit-row-25-${today}`));
  });
});
