import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { AxiosError, AxiosHeaders } from 'axios';
import { addDays, subDays } from 'date-fns';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { toast } from 'sonner';
import { HabitsPage } from '@/pages/HabitsPage';
import { StatisticsPage } from '@/pages/StatisticsPage';
import api from '@/services/api';
import { workKey } from '@/hooks/useWork';
import { productDate } from '@/lib/product-time';
import { dateKey } from '@/lib/statistics';
import { renderWork } from './work-fixtures';
import type { Habit, HabitDay, HabitsData } from '@/types/statistics';

const TODAY = '2026-12-06';

vi.mock('@/context/AuthContext', () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock('@/hooks/useProductToday', () => ({ useProductToday: () => TODAY }));
vi.mock('@/services/api', () => ({
  default: {
    get: vi.fn(),
    put: vi.fn(),
    patch: vi.fn(),
    post: vi.fn(),
    delete: vi.fn(),
  },
}));

function buildDays(overrides: Record<string, HabitDay['state']> = {}): HabitDay[] {
  const start = subDays(productDate(TODAY), 27);
  return Array.from({ length: 28 }, (_, index) => {
    const date = dateKey(addDays(start, index));
    return {
      date,
      state: overrides[date] ?? (date === TODAY ? 'PENDING' : 'DONE'),
    };
  });
}

function makeHabit(overrides: Partial<Habit> & Pick<Habit, 'id' | 'name'>): Habit {
  return {
    createdOn: '2026-11-01',
    startDate: '2026-11-01',
    endDate: null,
    archivedOn: null,
    version: 2,
    startTime: '07:00:00',
    schedules: [
      {
        startDate: '2026-11-01',
        endDate: null,
        weekdays: [1, 3, 5],
        weeklyTarget: null,
        startTime: '07:00:00',
      },
    ],
    pauses: [],
    days: buildDays(),
    completed: 18,
    expected: 24,
    previousCompleted: 15,
    previousExpected: 24,
    currentStreak: 4,
    longestStreak: 9,
    ...overrides,
  };
}

function makeSummary(habits: Habit[]): HabitsData {
  return {
    period: {
      startDate: dateKey(subDays(productDate(TODAY), 27)),
      endDate: TODAY,
      previousStartDate: dateKey(subDays(productDate(TODAY), 55)),
      previousEndDate: dateKey(subDays(productDate(TODAY), 28)),
      today: TODAY,
      timezone: 'America/Recife',
    },
    coverageFrom: '2026-11-01',
    habits,
    days: [],
    previousDays: [],
    completed: habits.reduce((sum, item) => sum + item.completed, 0),
    expected: habits.reduce((sum, item) => sum + item.expected, 0),
    previousCompleted: 0,
    previousExpected: 0,
  };
}

function mockHabitsApi(habits: Habit[] | (() => Promise<Habit[]>)) {
  vi.mocked(api.get).mockImplementation(async url => {
    if (url === '/habits/user/7') {
      const list = typeof habits === 'function' ? await habits() : habits;
      return { data: makeSummary(list) };
    }
    return { data: {} };
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.setItem('oriens.habits.tour.v1', 'seen');
});

describe('Página Hábitos (/habits) — S3', () => {
  it('renderiza agrupamento por propósito, consistência de 4 semanas, streaks em dias/semanas e filtros Ativos/Pausados/Arquivados', async () => {
    const activeFixed = makeHabit({
      id: 1,
      name: 'Estudar SQL',
      currentStreak: 4,
      longestStreak: 9,
      completed: 18,
      expected: 24,
    });
    const activeWeekly = makeHabit({
      id: 2,
      name: 'Treinar',
      startTime: null,
      schedules: [
        { startDate: '2026-11-01', endDate: null, weekdays: [1, 2, 3, 4, 5, 6, 7], weeklyTarget: 3, startTime: null },
      ],
      currentStreak: 3,
      longestStreak: 5,
      completed: 11,
      expected: 12,
    });
    const pausedHabit = makeHabit({
      id: 3,
      name: 'Meditar',
      pauses: [{ startDate: '2026-12-04', endDate: '2026-12-10' }],
    });
    const archivedHabit = makeHabit({
      id: 4,
      name: 'Diário antigo',
      archivedOn: '2026-12-01',
    });

    mockHabitsApi([activeFixed, activeWeekly, pausedHabit, archivedHabit]);
    renderWork(<HabitsPage />, '/habits');

    expect(screen.getByRole('heading', { name: 'Hábitos', level: 1 })).toHaveClass('sr-only');
    expect(await screen.findByRole('heading', { name: 'Hábitos independentes (2)' })).toHaveClass(
      'uppercase',
      'tracking-wider',
      'text-muted-foreground',
    );
    expect(screen.getByText('Estudar SQL')).toBeInTheDocument();
    expect(screen.getByText('Treinar')).toBeInTheDocument();
    expect(screen.queryByText('Meditar')).not.toBeInTheDocument();
    expect(screen.queryByText('Diário antigo')).not.toBeInTheDocument();

    // Fixed habit shows compact consistency, streak in dias, time in tabular-nums, and independent chip
    const sqlCard = document.getElementById('habit-card-1')!;
    expect(within(sqlCard).getByText('Consistência 4 sem. · 18 de 24')).toBeInTheDocument();
    expect(within(sqlCard).getByText('75%')).toBeInTheDocument();
    expect(within(sqlCard).getByText('Seq. 4 dias · Maior 9 dias')).toHaveClass('tabular-nums');
    expect(within(sqlCard).getByText('07:00')).toHaveClass('tabular-nums');
    expect(within(sqlCard).getByText('Hábito independente')).toBeInTheDocument();
    expect(within(sqlCard).getByRole('button', { name: 'Ações de Estudar SQL' })).toBeInTheDocument();
    expect(sqlCard.innerHTML).not.toContain('text-[10px]');
    expect(sqlCard.innerHTML).not.toContain('text-[11px]');

    // Weekly habit shows streak in semanas
    const trainCard = document.getElementById('habit-card-2')!;
    expect(within(trainCard).getByText('3× por semana')).toBeInTheDocument();
    expect(within(trainCard).getByText('Seq. 3 semanas · Maior 5 semanas')).toBeInTheDocument();

    // Legend renders all 5 history states
    const legend = screen.getByRole('list', { name: 'Legenda do histórico' });
    for (const label of ['feito', 'falta', 'sem previsão', 'dia livre', 'hoje, pendente']) {
      expect(within(legend).getByText(label)).toBeInTheDocument();
    }

    // Switch to Pausados
    await userEvent.click(screen.getByRole('radio', { name: 'Pausados' }));
    expect(screen.getByText('Meditar')).toBeInTheDocument();
    expect(screen.queryByText('Estudar SQL')).not.toBeInTheDocument();

    // Switch to Arquivados
    await userEvent.click(screen.getByRole('radio', { name: 'Arquivados' }));
    expect(screen.getByText('Diário antigo')).toBeInTheDocument();
    expect(screen.queryByText('Meditar')).not.toBeInTheDocument();
  });

  it('permite registro retroativo na faixa de 14 dias recalculando estado', async () => {
    const yesterday = dateKey(subDays(productDate(TODAY), 1));
    let current = makeHabit({
      id: 10,
      name: 'Ler 10 páginas',
      version: 3,
      days: buildDays({ [yesterday]: 'MISSED', [TODAY]: 'PENDING' }),
      currentStreak: 0,
      longestStreak: 5,
    });
    mockHabitsApi(async () => [current]);
    vi.mocked(api.put).mockImplementation(async () => {
      current = {
        ...current,
        version: 4,
        days: buildDays({ [yesterday]: 'DONE', [TODAY]: 'PENDING' }),
        currentStreak: 6,
        longestStreak: 8,
      };
      return { data: current };
    });

    renderWork(<HabitsPage />, '/habits');
    await screen.findByText('Ler 10 páginas');

    const strip = screen.getByRole('group', { name: 'Histórico de 14 dias de Ler 10 páginas' });
    const missedButton = within(strip).getByRole('button', { name: /5 de dezembro de 2026: Não realizado/i });
    expect(missedButton).toHaveAttribute('aria-pressed', 'false');
    expect(missedButton).toHaveClass('border-negative', 'text-negative');

    await userEvent.click(missedButton);

    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(`/habits/user/7/10/executions/${yesterday}`, {
        version: 3,
        completed: true,
      }),
    );
    await waitFor(() => expect(screen.getByText('Seq. 6 dias · Maior 8 dias')).toBeInTheDocument());
  });

  it('permite pausar, retomar pausa (DELETE com If-Match) e arquivar hábito', async () => {
    let habits: Habit[] = [
      makeHabit({ id: 20, name: 'Alongar', version: 2, pauses: [] }),
      makeHabit({
        id: 21,
        name: 'Correr',
        version: 5,
        pauses: [{ startDate: '2026-12-03', endDate: '2026-12-10' }],
      }),
    ];
    mockHabitsApi(async () => habits);
    vi.mocked(api.post).mockImplementation(async url => {
      if (url === '/habits/user/7/20/pauses') {
        habits = habits.map(item =>
          item.id === 20 ? { ...item, version: 3, pauses: [{ startDate: TODAY, endDate: TODAY }] } : item,
        );
      } else if (url === '/habits/user/7/20/archive') {
        habits = habits.map(item => (item.id === 20 ? { ...item, version: 4, archivedOn: '2026-12-07' } : item));
      }
      return { data: habits[0] };
    });
    vi.mocked(api.delete).mockImplementation(async () => {
      habits = habits.map(item => (item.id === 21 ? { ...item, version: 6, pauses: [] } : item));
      return { data: habits[1] };
    });

    renderWork(<HabitsPage />, '/habits');
    await screen.findByText('Alongar');

    // Pause active habit via DropdownMenu ⋯
    await userEvent.click(screen.getByRole('button', { name: 'Ações de Alongar' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Pausar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Salvar pausa' }));
    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/habits/user/7/20/pauses', {
        version: 2,
        startDate: TODAY,
        endDate: TODAY,
      }),
    );

    // Go to Pausados and resume Correr via DropdownMenu ⋯
    await userEvent.click(screen.getByRole('radio', { name: 'Pausados' }));
    const runCard = document.getElementById('habit-card-21')!;
    await userEvent.click(within(runCard).getByRole('button', { name: 'Ações de Correr' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Retomar' }));

    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith('/habits/user/7/21/pauses/2026-12-03', {
        headers: { 'If-Match': '"5"' },
      }),
    );

    // Archive Alongar from Pausados via DropdownMenu ⋯
    const stretchCard = document.getElementById('habit-card-20')!;
    await userEvent.click(within(stretchCard).getByRole('button', { name: 'Ações de Alongar' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Arquivar' }));
    await userEvent.click(screen.getByRole('button', { name: 'Arquivar hábito' }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith('/habits/user/7/20/archive', { version: 3 }),
    );
  });

  it('abre o GuidedTour no primeiro acesso, navega entre passos, persiste fechamento e reabre pelo botão ?', async () => {
    window.localStorage.removeItem('oriens.habits.tour.v1');
    mockHabitsApi([makeHabit({ id: 30, name: 'Revisar notas' })]);

    renderWork(<HabitsPage />, '/habits');

    const dialog = await screen.findByRole('dialog');
    expect(within(dialog).getByText('Registro retroativo em 14 dias')).toBeInTheDocument();
    expect(within(dialog).getByText('Tour guiado · 1 de 4')).toBeInTheDocument();
    expect(within(dialog).getByRole('button', { name: 'Pular' })).toBeInTheDocument();
    expect(dialog.parentElement?.innerHTML).not.toContain('backdrop-blur');

    // Keyboard navigation with ArrowRight / ArrowLeft
    await userEvent.keyboard('{ArrowRight}');
    expect(within(dialog).getByText('Consistência e sequência')).toBeInTheDocument();
    expect(within(dialog).getByText('Tour guiado · 2 de 4')).toBeInTheDocument();

    await userEvent.keyboard('{ArrowLeft}');
    expect(within(dialog).getByText('Registro retroativo em 14 dias')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Próximo' }));
    expect(within(dialog).getByText('Consistência e sequência')).toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Anterior' }));
    expect(within(dialog).getByText('Registro retroativo em 14 dias')).toBeInTheDocument();

    // Close via Pular
    await userEvent.click(within(dialog).getByRole('button', { name: 'Pular' }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(window.localStorage.getItem('oriens.habits.tour.v1')).toBe('seen');

    // Reopen via ? button and close via Escape
    await userEvent.click(screen.getByRole('button', { name: 'Abrir tour guiado' }));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('Tour guiado · 1 de 4')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('alinha células clicáveis e estáticas na faixa de 14 dias e adapta cabeçalho/diálogos no mobile (390px)', async () => {
    const originalWidth = window.innerWidth;
    Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: 390 });
    try {
      const yesterday = dateKey(subDays(productDate(TODAY), 1));
      const habit = makeHabit({
        id: 70,
        name: 'Praticar algoritmos',
        days: buildDays({ [yesterday]: 'OFF', [TODAY]: 'PENDING' }),
      });
      mockHabitsApi([habit]);

      renderWork(<HabitsPage />, '/habits');
      await screen.findByText('Praticar algoritmos');

      // P0-4: mobile keeps a single status filter bar and compact Novo hábito button with accessible name
      expect(screen.getAllByRole('radio', { name: 'Ativos' })).toHaveLength(1);
      const newHabitBtn = screen.getByRole('button', { name: 'Novo hábito' });
      expect(within(newHabitBtn).getByText('Novo hábito').className).toContain('max-sm:hidden');

      // P0-5 & P1-3: clickable buttons and static spans share identical size-6 geometry without Button ghost hover conflict
      const strip = screen.getByRole('group', { name: 'Histórico de 14 dias de Praticar algoritmos' });
      const clickableCell = within(strip).getByRole('button', { name: /6 de dezembro de 2026: Hoje pendente/i });
      const staticCell = within(strip).getByRole('img', { name: /5 de dezembro de 2026: Não programado/i });
      expect(clickableCell).toHaveClass('size-6', 'border-primary', 'text-primary');
      expect(clickableCell.className).not.toContain('max-md:min-h-10');
      expect(staticCell).toHaveClass('size-6', 'bg-muted', 'text-muted-foreground');

      // P0-7: HabitEditorDialog uses ResponsiveDialog (Drawer at 390px)
      await userEvent.click(newHabitBtn);
      expect(await screen.findByRole('dialog')).toHaveAttribute('data-vaul-drawer');
      await userEvent.keyboard('{Escape}');
      await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

      // P0-7: HabitPauseDialog also uses ResponsiveDialog (Drawer at 390px)
      await userEvent.click(screen.getByRole('button', { name: 'Ações de Praticar algoritmos' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Pausar' }));
      expect(await screen.findByRole('dialog')).toHaveAttribute('data-vaul-drawer');
    } finally {
      Object.defineProperty(window, 'innerWidth', { configurable: true, writable: true, value: originalWidth });
    }
  });

  it('exibe estado vazio com CTA, trata erro com nova tentativa e VERSION_CONFLICT pedindo recarregar', async () => {
    // Empty state
    mockHabitsApi([]);
    const first = renderWork(<HabitsPage />, '/habits');
    expect(await screen.findByText('Crie um hábito')).toBeInTheDocument();
    first.unmount();

    // Error state + retry
    let fail = true;
    const habit = makeHabit({ id: 40, name: 'Escrever' });
    mockHabitsApi(async () => {
      if (fail) throw new Error('network error');
      return [habit];
    });
    vi.mocked(api.put).mockRejectedValueOnce(
      new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
        status: 409,
        statusText: 'Conflict',
        headers: {},
        config: { headers: new AxiosHeaders() },
        data: { code: 'VERSION_CONFLICT', message: 'O hábito mudou.' },
      }),
    );

    renderWork(<HabitsPage />, '/habits');
    const errorAlert = await screen.findByRole('alert');
    expect(errorAlert).toHaveTextContent('Não foi possível carregar os hábitos');

    fail = false;
    await userEvent.click(within(errorAlert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Escrever')).toBeInTheDocument();

    // Trigger VERSION_CONFLICT on retroactive click
    const strip = screen.getByRole('group', { name: 'Histórico de 14 dias de Escrever' });
    const todayButton = within(strip).getByRole('button', { name: /6 de dezembro de 2026: Hoje pendente/i });
    await userEvent.click(todayButton);

    const conflictAlert = await screen.findByRole('alert');
    expect(conflictAlert).toHaveTextContent(/O hábito mudou em outra sessão\. Recarregue/i);
    expect(within(conflictAlert).getByRole('button', { name: 'Recarregar' })).toBeInTheDocument();
  });

  it('navega de /stats ("Gerenciar hábitos") para /habits', async () => {
    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/habits/user/7') return { data: makeSummary([makeHabit({ id: 50, name: 'Ler' })]) };
      if (url.includes('/streak')) return { data: { current: 1, longest: 2, activeToday: true, today: TODAY, timezone: 'America/Recife' } };
      if (url.includes('/activity')) return { data: { period: makeSummary([]).period, coverageFrom: '2026-11-01', total: 0, previousTotal: 0, days: [], previousDays: [] } };
      if (url.includes('/planning')) return { data: { period: makeSummary([]).period, current: { planned: 0, completed: 0 }, previous: { planned: 0, completed: 0 }, overdue: 0, overdueByProject: [] } };
      if (url.includes('/finance')) return { data: { period: makeSummary([]).period, current: { income: '0', expenses: '0', result: '0', entries: 0 }, previous: { income: '0', expenses: '0', result: '0', entries: 0 }, days: [], categories: [], automaticEntries: 0 } };
      return { data: {} };
    });

    renderWork(<StatisticsPage />, '/stats');
    const manageLink = await screen.findByRole('link', { name: 'Gerenciar hábitos' });
    expect(manageLink).toHaveAttribute('href', '/habits');
  });

  it('agrupa hábitos em Ligados a metas (com chip de meta/marco) vs Hábitos independentes e permite editar vínculo no editor (S5A)', async () => {
    const linkedHabit = makeHabit({
      id: 60,
      name: 'Estudar SQL',
      goal: { id: 10, title: 'Engenheiro Júnior' },
      milestone: { id: 101, title: 'Fundamentos' },
    });
    const independentHabit = makeHabit({
      id: 61,
      name: 'Beber água',
      goal: null,
      milestone: null,
    });

    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/habits/user/7') return { data: makeSummary([linkedHabit, independentHabit]) };
      if (url === '/goals/user/7/tree') {
        return {
          data: {
            windowDays: 28,
            timezone: 'America/Recife',
            goals: [
              {
                id: 10,
                title: 'Engenheiro Júnior',
                description: null,
                completionCriteria: null,
                category: 'Carreira',
                icon: 'code',
                startDate: '2026-12-01',
                dueDate: '2027-06-01',
                status: 'ON_DOING',
                position: 0,
                version: 1,
                completedMilestones: 0,
                nonCancelledMilestones: 1,
                consistencyCompleted: 6,
                consistencyExpected: 8,
                consistencyRate: 0.75,
                linkedHabitsCount: 1,
                linkedTasksCount: 0,
                habits: [],
                milestones: [
                  {
                    id: 101,
                    goalId: 10,
                    title: 'Fundamentos',
                    description: null,
                    completionCriteria: null,
                    startDate: null,
                    dueDate: null,
                    status: 'ON_DOING',
                    position: 0,
                    version: 1,
                    outOfGoalRange: false,
                    completedTasks: 0,
                    nonCancelledTasks: 0,
                    linkedHabitsCount: 1,
                    linkedTasksCount: 0,
                    tasks: [],
                    habits: [],
                  },
                ],
              },
            ],
          },
        };
      }
      return { data: {} };
    });

    vi.mocked(api.put).mockResolvedValue({ data: { ...linkedHabit, version: 3, goal: null, milestone: null } });

    renderWork(<HabitsPage />, '/habits');

    const linkedSection = (await screen.findByRole('heading', { name: 'Ligados a metas (1)' })).closest('section')!;
    expect(within(linkedSection).getByText('Estudar SQL')).toBeInTheDocument();
    expect(within(linkedSection).getByText('Engenheiro Júnior › Fundamentos')).toBeInTheDocument();
    expect(within(linkedSection).queryByText('Beber água')).not.toBeInTheDocument();

    const independentSection = screen.getByRole('heading', { name: 'Hábitos independentes (1)' }).closest('section')!;
    expect(within(independentSection).getByText('Beber água')).toBeInTheDocument();
    expect(within(independentSection).getByText('Hábito independente')).toBeInTheDocument();
    expect(within(independentSection).queryByText('Estudar SQL')).not.toBeInTheDocument();

    // Open editor for linkedHabit via DropdownMenu ⋯ and verify P1-4 polish
    await userEvent.click(within(linkedSection).getByRole('button', { name: 'Ações de Estudar SQL' }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Editar' }));
    const dialog = await screen.findByRole('dialog');

    // Frequency summary + SegmentedControl
    expect(within(dialog).getByText('3 dias/sem.')).toBeInTheDocument();
    expect(within(dialog).getByRole('group', { name: 'Tipo de frequência' })).toBeInTheDocument();

    // Cancelar uses outline variant
    expect(within(dialog).getByRole('button', { name: 'Cancelar' })).toHaveClass('border-input');

    // Time shortcuts compact row (4 presets) and Remover horário
    const shortcuts = within(dialog).getByRole('group', { name: 'Atalhos de horário' });
    expect(within(shortcuts).getAllByRole('button')).toHaveLength(4);
    expect(within(dialog).getByRole('button', { name: 'Remover horário' })).toBeInTheDocument();

    // Milestone select is shown while goal with milestones is selected
    expect(within(dialog).getByRole('combobox', { name: 'Marco (opcional)' })).toBeInTheDocument();

    // Clear Goal -> Milestone select is hidden and resets to null
    const goalSelect = within(dialog).getByRole('combobox', { name: 'Meta (opcional)' });
    await userEvent.click(goalSelect);
    await userEvent.click(await screen.findByRole('option', { name: 'Sem meta (independente)' }));

    expect(within(dialog).queryByRole('combobox', { name: 'Marco (opcional)' })).not.toBeInTheDocument();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Salvar hábito' }));
    await waitFor(() =>
      expect(api.put).toHaveBeenCalledWith(
        '/habits/user/7/60',
        expect.objectContaining({
          goalId: null,
          milestoneId: null,
        }),
      ),
    );
  });

  it('desarquiva hábito na aba Arquivados chamando POST /unarchive com version, mostra feedback e retorna para Ativos', async () => {
    const successSpy = vi.spyOn(toast, 'success').mockImplementation(() => '');
    try {
      let habits: Habit[] = [
        makeHabit({ id: 80, name: 'Diário matinal', version: 4, archivedOn: '2026-12-01' }),
      ];
      mockHabitsApi(async () => habits);
      vi.mocked(api.post).mockImplementation(async url => {
        if (url === '/habits/user/7/80/unarchive') {
          habits = habits.map(item => (item.id === 80 ? { ...item, version: 5, archivedOn: null } : item));
        }
        return { data: habits[0] };
      });

      const { client } = renderWork(<HabitsPage />, '/habits');
      const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

      await screen.findByText('Crie um hábito');
      await userEvent.click(screen.getByRole('radio', { name: 'Arquivados' }));
      expect(await screen.findByText('Diário matinal')).toBeInTheDocument();

      const archivedCard = document.getElementById('habit-card-80')!;
      await userEvent.click(within(archivedCard).getByRole('button', { name: 'Ações de Diário matinal' }));

      // Archived menu only shows Desarquivar and Excluir (no Editar/Pausar/Arquivar)
      expect(screen.queryByRole('menuitem', { name: 'Editar' })).not.toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: 'Pausar' })).not.toBeInTheDocument();
      expect(screen.queryByRole('menuitem', { name: 'Arquivar' })).not.toBeInTheDocument();
      expect(screen.getByRole('menuitem', { name: 'Excluir' })).toHaveClass('text-destructive');

      await userEvent.click(screen.getByRole('menuitem', { name: 'Desarquivar' }));

      await waitFor(() =>
        expect(api.post).toHaveBeenCalledWith('/habits/user/7/80/unarchive', { version: 4 }),
      );
      await waitFor(() => expect(successSpy).toHaveBeenCalledWith('Hábito desarquivado'));

      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'statistics', 'habits') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'statistics', 'streak') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'habits/occurrences') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'goals/tree') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'goals/summary') }, { throwOnError: true });

      // Habit leaves Arquivados and reappears in Ativos
      await waitFor(() => expect(screen.queryByText('Diário matinal')).not.toBeInTheDocument());
      await userEvent.click(screen.getByRole('radio', { name: 'Ativos' }));
      expect(await screen.findByText('Diário matinal')).toBeInTheDocument();
    } finally {
      successSpy.mockRestore();
    }
  });

  it('exclui hábito na aba Ativos e na aba Arquivados com ConfirmDialog irreversível, cancelamento seguro e If-Match', async () => {
    const successSpy = vi.spyOn(toast, 'success').mockImplementation(() => '');
    try {
      let habits: Habit[] = [
        makeHabit({ id: 90, name: 'Alongamento', version: 6 }),
        makeHabit({ id: 91, name: 'Leitura antiga', version: 9, archivedOn: '2026-12-01' }),
      ];
      mockHabitsApi(async () => habits);
      vi.mocked(api.delete).mockImplementation(async url => {
        if (url === '/habits/user/7/90') {
          habits = habits.filter(item => item.id !== 90);
        } else if (url === '/habits/user/7/91') {
          habits = habits.filter(item => item.id !== 91);
        }
        return { data: undefined };
      });

      const { client } = renderWork(<HabitsPage />, '/habits');
      const invalidateSpy = vi.spyOn(client, 'invalidateQueries');

      expect(await screen.findByText('Alongamento')).toBeInTheDocument();

      // Open Excluir from Ativos and cancel -> API must NOT be called
      await userEvent.click(screen.getByRole('button', { name: 'Ações de Alongamento' }));
      const deleteMenuItem = await screen.findByRole('menuitem', { name: 'Excluir' });
      expect(deleteMenuItem).toHaveClass('text-destructive');
      await userEvent.click(deleteMenuItem);

      const alertDialog = await screen.findByRole('alertdialog');
      expect(within(alertDialog).getByText('Excluir "Alongamento" definitivamente?')).toBeInTheDocument();
      expect(alertDialog).toHaveTextContent(/irreversível/i);
      expect(alertDialog).toHaveTextContent(/histórico de execuções e estatísticas/i);
      expect(alertDialog).toHaveTextContent(/Diferente de arquivar/i);

      await userEvent.click(within(alertDialog).getByRole('button', { name: 'Cancelar' }));
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      expect(api.delete).not.toHaveBeenCalled();

      // Reopen and confirm deletion on active habit
      await userEvent.click(screen.getByRole('button', { name: 'Ações de Alongamento' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
      const confirmDialog = await screen.findByRole('alertdialog');
      await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Excluir hábito' }));

      await waitFor(() =>
        expect(api.delete).toHaveBeenCalledWith('/habits/user/7/90', {
          headers: { 'If-Match': '"6"' },
        }),
      );
      await waitFor(() => expect(screen.queryByRole('alertdialog')).not.toBeInTheDocument());
      await waitFor(() => expect(screen.queryByText('Alongamento')).not.toBeInTheDocument());
      expect(successSpy).toHaveBeenCalledWith('Hábito excluído');

      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'statistics', 'habits') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'statistics', 'streak') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'habits/occurrences') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'goals/tree') }, { throwOnError: true });
      expect(invalidateSpy).toHaveBeenCalledWith({ queryKey: workKey(7, 'goals/summary') }, { throwOnError: true });

      // Switch to Arquivados and delete archived habit
      await userEvent.click(screen.getByRole('radio', { name: 'Arquivados' }));
      expect(await screen.findByText('Leitura antiga')).toBeInTheDocument();

      await userEvent.click(screen.getByRole('button', { name: 'Ações de Leitura antiga' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
      const archivedDialog = await screen.findByRole('alertdialog');
      expect(within(archivedDialog).getByText('Excluir "Leitura antiga" definitivamente?')).toBeInTheDocument();
      await userEvent.click(within(archivedDialog).getByRole('button', { name: 'Excluir hábito' }));

      await waitFor(() =>
        expect(api.delete).toHaveBeenCalledWith('/habits/user/7/91', {
          headers: { 'If-Match': '"9"' },
        }),
      );
      await waitFor(() => expect(screen.queryByText('Leitura antiga')).not.toBeInTheDocument());
    } finally {
      successSpy.mockRestore();
    }
  });

  it('exibe erro amigável ao falhar desarquivar (400 prazo vencido) e mantém ConfirmDialog aberto em 409 ao excluir', async () => {
    const errorSpy = vi.spyOn(toast, 'error').mockImplementation(() => '');
    try {
      const expiredArchived = makeHabit({
        id: 95,
        name: 'Desafio de novembro',
        version: 3,
        endDate: '2026-11-30',
        archivedOn: '2026-11-25',
      });
      mockHabitsApi([expiredArchived]);
      vi.mocked(api.post).mockRejectedValueOnce(
        new AxiosError('Bad Request', 'ERR_BAD_REQUEST', undefined, undefined, {
          status: 400,
          statusText: 'Bad Request',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: {
            code: 'INVALID_REQUEST',
            detail: 'Não é possível desarquivar um hábito cujo prazo já terminou.',
            errors: [{ field: 'habit', message: 'Não é possível desarquivar um hábito cujo prazo já terminou.' }],
          },
        }),
      );
      vi.mocked(api.delete).mockRejectedValueOnce(
        new AxiosError('Conflict', 'ERR_BAD_REQUEST', undefined, undefined, {
          status: 409,
          statusText: 'Conflict',
          headers: {},
          config: { headers: new AxiosHeaders() },
          data: { code: 'VERSION_CONFLICT', message: 'O hábito mudou.' },
        }),
      );

      renderWork(<HabitsPage />, '/habits');
      await screen.findByText('Crie um hábito');
      await userEvent.click(screen.getByRole('radio', { name: 'Arquivados' }));
      expect(await screen.findByText('Desafio de novembro')).toBeInTheDocument();

      // 400 error on unarchive
      await userEvent.click(screen.getByRole('button', { name: 'Ações de Desafio de novembro' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Desarquivar' }));

      const unarchiveAlert = await screen.findByRole('alert');
      expect(unarchiveAlert).toHaveTextContent('Não é possível desarquivar um hábito cujo prazo já terminou.');
      expect(errorSpy).toHaveBeenCalledWith('Não é possível desarquivar um hábito cujo prazo já terminou.');

      // 409 conflict on delete keeps ConfirmDialog open with feedback inside
      await userEvent.click(screen.getByRole('button', { name: 'Ações de Desafio de novembro' }));
      await userEvent.click(await screen.findByRole('menuitem', { name: 'Excluir' }));
      const alertDialog = await screen.findByRole('alertdialog');
      await userEvent.click(within(alertDialog).getByRole('button', { name: 'Excluir hábito' }));

      await waitFor(() =>
        expect(within(alertDialog).getByRole('alert')).toHaveTextContent(/mudaram em outra sessão/i),
      );
      expect(screen.getByRole('alertdialog')).toBeInTheDocument();
    } finally {
      errorSpy.mockRestore();
    }
  });
});

describe('chegar pelo "Abrir hábito"', () => {
  it('abre a aba do hábito e foca o cartão, e depois deixa trocar de aba', async () => {
    const user = userEvent.setup();
    mockHabitsApi([
      makeHabit({ id: 1, name: 'Estudar SQL' }),
      makeHabit({ id: 3, name: 'Meditar', archivedOn: '2026-11-20' }),
    ]);
    const { client } = renderWork(<HabitsPage />, '/habits?habit=3');
    await waitFor(() => expect(document.getElementById('habit-card-3')).toHaveFocus());

    const tab = screen.getByRole('radio', { name: /Ativos/ });
    await user.click(tab);
    expect(await screen.findByText('Estudar SQL')).toBeVisible();
    expect(document.getElementById('habit-card-3')).toBeNull();

    // New data neither brings the tab back nor takes the focus.
    tab.focus();
    await client.invalidateQueries();
    expect(screen.getByText('Estudar SQL')).toBeVisible();
    expect(tab).toHaveFocus();
  });
});
