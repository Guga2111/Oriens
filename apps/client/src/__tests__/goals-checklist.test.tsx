import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router';
import { GoalsPage } from '@/pages/GoalsPage';
import {
  countOpenGoalMilestones,
  countOpenMilestoneTasks,
  formatChecklistProgress,
  formatGoalHabitRecurrence,
  isMilestoneOverdue,
  milestoneRailState,
  shouldShowConcludeMilestoneBanner,
} from '@/lib/goal-checklist';
import api from '@/services/api';
import { renderWork } from './work-fixtures';
import type { GoalTreeNode, MilestoneTreeNode } from '@/types/goals';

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

function makeMilestone(overrides: Partial<MilestoneTreeNode> = {}): MilestoneTreeNode {
  return {
    id: 101,
    goalId: 10,
    title: '01 Fundamentos',
    description: 'Dominar base de SQL e algoritmos',
    completionCriteria: 'Concluir curso e exercícios',
    startDate: '2026-12-01',
    dueDate: '2027-01-15',
    status: 'ON_DOING',
    position: 0,
    version: 3,
    outOfGoalRange: false,
    completedTasks: 1,
    nonCancelledTasks: 2,
    linkedHabitsCount: 1,
    linkedTasksCount: 2,
    tasks: [
      {
        id: 501,
        title: 'Concluir curso de SQL',
        status: 'CONCLUDED',
        priority: 'MEDIUM',
        plannedDate: null,
        dueDate: null,
        projectId: null,
        version: 4,
      },
      {
        id: 502,
        title: 'Resolver 20 exercícios',
        status: 'PENDING',
        priority: 'HIGH',
        plannedDate: null,
        dueDate: null,
        projectId: null,
        version: 2,
      },
    ],
    habits: [
      {
        id: 801,
        name: 'Estudar SQL',
        goalId: 10,
        milestoneId: 101,
        startTime: '19:00:00',
        weekdays: [3, 7],
        weeklyTarget: null,
        archivedOn: null,
        version: 1,
        completed: 6,
        expected: 8,
        currentStreak: 3,
        longestStreak: 5,
      },
    ],
    ...overrides,
  };
}

function makeGoal(overrides: Partial<GoalTreeNode> = {}): GoalTreeNode {
  return {
    id: 10,
    title: 'Tornar-se Engenheiro Júnior',
    description: 'Transição planejada para engenharia de software',
    completionCriteria: 'Aprovação em vaga júnior',
    category: 'Carreira',
    icon: 'code',
    startDate: '2026-12-01',
    dueDate: '2027-06-30',
    status: 'ON_DOING',
    position: 0,
    version: 2,
    completedMilestones: 1,
    nonCancelledMilestones: 3,
    consistencyCompleted: 6,
    consistencyExpected: 8,
    consistencyRate: 0.75,
    linkedHabitsCount: 2,
    linkedTasksCount: 2,
    milestones: [
      makeMilestone({
        id: 101,
        title: '01 Fundamentos',
        status: 'CONCLUDED',
        completedTasks: 1,
        nonCancelledTasks: 1,
        tasks: [
          {
            id: 501,
            title: 'Concluir curso de SQL',
            status: 'CONCLUDED',
            priority: 'MEDIUM',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 4,
          },
        ],
      }),
      makeMilestone({
        id: 102,
        title: '02 Conceitos avançados',
        status: 'ON_DOING',
        dueDate: '2027-02-15',
        completedTasks: 1,
        nonCancelledTasks: 2,
        tasks: [
          {
            id: 502,
            title: 'Resolver 20 exercícios',
            status: 'PENDING',
            priority: 'HIGH',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 2,
          },
          {
            id: 503,
            title: 'Estudar índices',
            status: 'CONCLUDED',
            priority: 'MEDIUM',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 1,
          },
        ],
        habits: [],
      }),
      makeMilestone({
        id: 103,
        title: '03 Projetos',
        status: 'PENDING',
        dueDate: '2026-12-01',
        outOfGoalRange: true,
        completedTasks: 0,
        nonCancelledTasks: 0,
        tasks: [],
        habits: [],
      }),
    ],
    habits: [
      {
        id: 802,
        name: 'Ler 10 páginas',
        goalId: 10,
        milestoneId: null,
        startTime: null,
        weekdays: [1, 2, 3, 4, 5, 6, 7],
        weeklyTarget: null,
        archivedOn: null,
        version: 1,
        completed: 12,
        expected: 14,
        currentStreak: 4,
        longestStreak: 10,
      },
    ],
    ...overrides,
  };
}

function LocationProbe() {
  const location = useLocation();
  return <output data-testid="location-probe">{`${location.pathname}${location.search}`}</output>;
}

beforeEach(() => {
  vi.clearAllMocks();
});

describe('lib/goal-checklist', () => {
  it('calcula estado do stepper rail, atraso, progresso e banner D6', () => {
    expect(isMilestoneOverdue({ dueDate: '2026-12-05', status: 'ON_DOING' }, TODAY)).toBe(true);
    expect(isMilestoneOverdue({ dueDate: '2026-12-05', status: 'CONCLUDED' }, TODAY)).toBe(false);
    expect(milestoneRailState({ dueDate: '2026-12-05', status: 'CONCLUDED' }, TODAY)).toBe('concluded');
    expect(milestoneRailState({ dueDate: '2026-12-05', status: 'PENDING' }, TODAY)).toBe('overdue');
    expect(milestoneRailState({ dueDate: '2026-12-20', status: 'ON_DOING' }, TODAY)).toBe('in_progress');
    expect(milestoneRailState({ dueDate: '2026-12-20', status: 'PENDING' }, TODAY)).toBe('neutral');

    expect(
      shouldShowConcludeMilestoneBanner({
        completedTasks: 2,
        nonCancelledTasks: 2,
        status: 'ON_DOING',
      }),
    ).toBe(true);
    expect(
      shouldShowConcludeMilestoneBanner({
        completedTasks: 2,
        nonCancelledTasks: 2,
        status: 'CONCLUDED',
      }),
    ).toBe(false);
    expect(
      shouldShowConcludeMilestoneBanner({
        completedTasks: 0,
        nonCancelledTasks: 0,
        status: 'PENDING',
      }),
    ).toBe(false);

    expect(formatChecklistProgress(0, 0, 'marcos')).toBe('—');
    expect(formatChecklistProgress(1, 3, 'marcos')).toBe('1/3 marcos');
    expect(
      formatGoalHabitRecurrence({ weekdays: [3, 7], weeklyTarget: null, startTime: '19:00:00' }),
    ).toBe('Qua · Dom');
    expect(
      formatGoalHabitRecurrence({ weekdays: [1, 2, 3, 4, 5, 6, 7], weeklyTarget: 3, startTime: null }),
    ).toBe('3× por semana');

    const goal = makeGoal();
    expect(countOpenGoalMilestones(goal)).toBe(2);
    expect(countOpenMilestoneTasks(goal.milestones[1])).toBe(1);
  });
});

describe('GoalChecklist (/goals?view=checklist) (S5B)', () => {
  it('renderiza hierarquia completa, colapso inteligente, stepper rail, ON_DOING indeterminado e hábitos com tag laranja', async () => {
    const goal = makeGoal({
      milestones: [
        makeMilestone({
          id: 101,
          title: '01 Fundamentos',
          status: 'CONCLUDED',
          completedTasks: 1,
          nonCancelledTasks: 1,
          tasks: [
            {
              id: 501,
              title: 'Concluir curso de SQL',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 4,
            },
          ],
          habits: [],
        }),
        makeMilestone({
          id: 102,
          title: '02 Conceitos avançados',
          status: 'ON_DOING',
          dueDate: '2027-02-15',
          completedTasks: 1,
          nonCancelledTasks: 3,
          tasks: [
            {
              id: 502,
              title: 'Resolver 20 exercícios',
              status: 'PENDING',
              priority: 'HIGH',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 2,
            },
            {
              id: 503,
              title: 'Estudar índices',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
            {
              id: 504,
              title: 'Praticar locks no PostgreSQL',
              status: 'ON_DOING',
              priority: 'HIGH',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
          ],
          habits: [
            {
              id: 801,
              name: 'Estudar SQL',
              goalId: 10,
              milestoneId: 102,
              startTime: '19:00:00',
              weekdays: [3, 7],
              weeklyTarget: null,
              archivedOn: null,
              version: 1,
              completed: 6,
              expected: 8,
              currentStreak: 3,
              longestStreak: 5,
            },
          ],
        }),
        makeMilestone({
          id: 103,
          title: '03 Projetos',
          status: 'PENDING',
          dueDate: '2026-12-01',
          outOfGoalRange: true,
          completedTasks: 0,
          nonCancelledTasks: 0,
          tasks: [],
          habits: [],
        }),
      ],
    });
    const secondGoal = makeGoal({
      id: 20,
      title: 'Correr meia maratona',
      completedMilestones: 0,
      nonCancelledMilestones: 1,
      milestones: [
        makeMilestone({
          id: 201,
          goalId: 20,
          title: 'Treino base 10km',
          status: 'ON_DOING',
        }),
      ],
      habits: [],
    });

    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [goal, secondGoal] },
    });

    renderWork(<GoalsPage />, '/goals?view=checklist');

    expect(await screen.findByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
    expect(screen.getByText('1/3 marcos')).toBeInTheDocument();
    expect(screen.getByText('Marcos (3)')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Novo marco' })).toBeInTheDocument();

    // P1-10: only the 1st goal opens by default; 2nd goal stays collapsed; CONCLUDED milestone stays collapsed
    expect(screen.queryByText('Treino base 10km')).not.toBeInTheDocument();
    expect(screen.queryByText('Concluir curso de SQL')).not.toBeInTheDocument();

    // P0-9: header title column uses basis-full sm:basis-60 so mobile never crushes title to 1-2 chars
    const goalTitleBtn = screen.getByRole('button', {
      name: 'Abrir detalhes da meta Tornar-se Engenheiro Júnior',
    });
    const headerLeftBlock = goalTitleBtn.parentElement;
    expect(headerLeftBlock?.className).toContain('basis-full');
    expect(headerLeftBlock?.className).toContain('sm:basis-60');

    // P1-11: clicking goal title opens GoalDetailSheet directly
    await userEvent.click(goalTitleBtn);
    expect(await screen.findByRole('dialog')).toHaveTextContent('Tornar-se Engenheiro Júnior');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // P0-2: overdue milestone badge uses outlined negative token (no bg-destructive)
    const overdueBadge = screen.getByText('Atrasada');
    expect(overdueBadge.className).toContain('border-negative/50');
    expect(overdueBadge.className).toContain('text-negative');
    expect(overdueBadge.className).not.toContain('bg-destructive');

    // P2-3 & Stepper rail states communicated by accessible text
    expect(screen.getByText('Marco concluído')).toBeInTheDocument();
    expect(screen.getByText('Marco em andamento')).toBeInTheDocument();
    expect(screen.getByText('Marco atrasado')).toBeInTheDocument();
    expect(screen.getByText('Fora do período')).toBeInTheDocument();

    // P1-12: ON_DOING milestone is open; tasks show checked, unchecked, and indeterminate + "Em andamento" chip
    expect(screen.getByRole('checkbox', { name: 'Reabrir tarefa Estudar índices' })).toBeChecked();
    expect(screen.getByRole('checkbox', { name: 'Concluir tarefa Resolver 20 exercícios' })).not.toBeChecked();
    const doingCheckbox = screen.getByRole('checkbox', {
      name: 'Concluir tarefa Praticar locks no PostgreSQL',
    });
    expect(doingCheckbox).toHaveAttribute('data-state', 'indeterminate');
    const tasksList = screen.getByRole('list', { name: 'Tarefas de 02 Conceitos avançados' });
    expect(within(tasksList).getByText('Em andamento')).toBeInTheDocument();

    // P1-13: Milestone supporting habits and goal habits use orange [↻ Hábito] tag without checkboxes
    const milestoneHabitsList = screen.getByRole('list', { name: 'Hábitos de apoio' });
    expect(within(milestoneHabitsList).getByText('Hábito')).toBeInTheDocument();
    expect(within(milestoneHabitsList).getByText('Estudar SQL')).toBeInTheDocument();
    expect(within(milestoneHabitsList).getByText('Qua · Dom')).toBeInTheDocument();
    expect(within(milestoneHabitsList).getByText(/75% · 6 de 8 · sequência 3 dias/)).toBeInTheDocument();
    expect(within(milestoneHabitsList).queryByRole('checkbox')).not.toBeInTheDocument();

    const goalHabitsList = screen.getByRole('list', { name: 'Hábitos ligados à meta' });
    expect(within(goalHabitsList).getByText('Hábito')).toBeInTheDocument();
    expect(within(goalHabitsList).getByText('Ler 10 páginas')).toBeInTheDocument();
    expect(within(goalHabitsList).getByText('Todos os dias')).toBeInTheDocument();
    expect(within(goalHabitsList).getByText(/85,7% · 12 de 14 · sequência 4 dias/)).toBeInTheDocument();
    expect(within(goalHabitsList).queryByRole('checkbox')).not.toBeInTheDocument();
  });

  it('conclui e reabre tarefa atualizando progresso e adiciona tarefa inline vinculada ao marco', async () => {
    let currentGoal = makeGoal({
      milestones: [
        makeMilestone({
          id: 102,
          title: '02 Conceitos avançados',
          status: 'ON_DOING',
          completedTasks: 0,
          nonCancelledTasks: 1,
          tasks: [
            {
              id: 502,
              title: 'Resolver 20 exercícios',
              status: 'PENDING',
              priority: 'HIGH',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 2,
            },
          ],
          habits: [],
        }),
      ],
    });

    vi.mocked(api.get).mockImplementation(async () => ({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [currentGoal] },
    }));

    vi.mocked(api.patch).mockImplementation(async () => {
      currentGoal = {
        ...currentGoal,
        milestones: [
          {
            ...currentGoal.milestones[0],
            completedTasks: 1,
            tasks: [{ ...currentGoal.milestones[0].tasks[0], status: 'CONCLUDED', version: 3 }],
          },
        ],
      };
      return { data: { task: currentGoal.milestones[0].tasks[0] } };
    });

    vi.mocked(api.post).mockImplementation(async () => {
      currentGoal = {
        ...currentGoal,
        milestones: [
          {
            ...currentGoal.milestones[0],
            nonCancelledTasks: 2,
            tasks: [
              ...currentGoal.milestones[0].tasks,
              {
                id: 509,
                title: 'Revisar planos de execução',
                status: 'PENDING',
                priority: 'MEDIUM',
                plannedDate: null,
                dueDate: null,
                projectId: null,
                version: 1,
              },
            ],
          },
        ],
      };
      return { data: { task: currentGoal.milestones[0].tasks[1] } };
    });

    renderWork(<GoalsPage />, '/goals?view=checklist');

    expect(await screen.findByText('0/1 tarefas')).toBeInTheDocument();

    // Conclude task -> progress updates to 1/1 tarefas and banner appears (D6: status remains ON_DOING)
    await userEvent.click(
      screen.getByRole('checkbox', { name: 'Concluir tarefa Resolver 20 exercícios' }),
    );
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/task/502', { version: 2, status: 'CONCLUDED' }),
    );
    expect(await screen.findByText('1/1 tarefas')).toBeInTheDocument();

    // Inline + Adicionar tarefa
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar tarefa' }));
    const input = screen.getByLabelText('Nova tarefa para 02 Conceitos avançados');
    await userEvent.type(input, 'Revisar planos de execução');
    await userEvent.click(screen.getByRole('button', { name: 'Adicionar' }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/task/user/7',
        { title: 'Revisar planos de execução', milestoneId: 102 },
        expect.objectContaining({
          headers: expect.objectContaining({ 'Idempotency-Key': expect.any(String) }),
        }),
      ),
    );
    expect(await screen.findByText('1/2 tarefas')).toBeInTheDocument();
    expect(screen.getByText('Revisar planos de execução')).toBeInTheDocument();
  });

  it('exibe banner contextual "Concluir marco" aos 100% mantendo status manual (D6) e confirma manualmente', async () => {
    const goal = makeGoal({
      milestones: [
        makeMilestone({
          id: 201,
          title: 'Marco pronto para concluir',
          status: 'ON_DOING',
          version: 5,
          completedTasks: 2,
          nonCancelledTasks: 2,
          tasks: [
            {
              id: 601,
              title: 'Tarefa A',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
            {
              id: 602,
              title: 'Tarefa B',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
          ],
          habits: [],
        }),
      ],
    });

    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [goal] },
    });
    vi.mocked(api.patch).mockResolvedValue({ data: { ...goal.milestones[0], status: 'CONCLUDED', version: 6 } });

    renderWork(<GoalsPage />, '/goals?view=checklist');

    const bannerText = await screen.findByText(/Todas as 2 tarefas deste marco foram concluídas/i);
    const banner = bannerText.closest('[role="status"]') as HTMLElement;
    expect(banner).toBeInTheDocument();
    // D6: status is NOT automatically changed before user clicks
    expect(api.patch).not.toHaveBeenCalled();

    await userEvent.click(within(banner).getByRole('button', { name: 'Concluir marco' }));

    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/goals/10/milestones/201',
        { status: 'CONCLUDED' },
        { headers: { 'If-Match': '"5"' } },
      ),
    );
  });

  it('mostra aviso ao tentar concluir meta com marcos abertos sem concluir marcos automaticamente', async () => {
    const goal = makeGoal({ status: 'ON_DOING', version: 2 });
    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [goal] },
    });
    vi.mocked(api.patch).mockResolvedValue({ data: { ...goal, status: 'CONCLUDED', version: 3 } });

    renderWork(<GoalsPage />, '/goals?view=checklist');

    await screen.findByText('Tornar-se Engenheiro Júnior');

    await userEvent.click(
      screen.getByRole('button', { name: /Status da meta Tornar-se Engenheiro Júnior/i }),
    );
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Concluído' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/2 marcos abertos/i);
    expect(dialog).toHaveTextContent(/não concluirá os marcos automaticamente/i);
    expect(api.patch).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Concluir meta' }));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/goals/10',
        { status: 'CONCLUDED' },
        { headers: { 'If-Match': '"2"' } },
      ),
    );
  });

  it('mostra aviso ao tentar concluir marco com tarefas abertas sem concluir tarefas automaticamente', async () => {
    const goal = makeGoal();
    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [goal] },
    });
    vi.mocked(api.patch).mockResolvedValue({
      data: { ...goal.milestones[1], status: 'CONCLUDED', version: 4 },
    });

    renderWork(<GoalsPage />, '/goals?view=checklist');
    await screen.findByText('02 Conceitos avançados');

    await userEvent.click(
      screen.getByRole('button', { name: /Status do marco 02 Conceitos avançados/i }),
    );
    await userEvent.click(await screen.findByRole('menuitemradio', { name: 'Concluído' }));

    const dialog = await screen.findByRole('alertdialog');
    expect(dialog).toHaveTextContent(/1 tarefa aberta/i);
    expect(dialog).toHaveTextContent(/não concluirá as tarefas automaticamente/i);
    expect(api.patch).not.toHaveBeenCalled();

    await userEvent.click(within(dialog).getByRole('button', { name: 'Concluir marco' }));
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith(
        '/goals/10/milestones/102',
        { status: 'CONCLUDED' },
        { headers: { 'If-Match': '"3"' } },
      ),
    );
  });

  it('sincroniza busca, filtro de Status e filtro de Meta (?goal=)', async () => {
    const goalA = makeGoal({ id: 10, title: 'Tornar-se Engenheiro Júnior', status: 'ON_DOING' });
    const goalB = makeGoal({
      id: 20,
      title: 'Correr meia maratona',
      category: 'Saúde',
      icon: 'dumbbell',
      status: 'PAUSED',
      completedMilestones: 0,
      nonCancelledMilestones: 0,
      milestones: [],
      habits: [],
    });

    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [goalA, goalB] },
    });

    renderWork(
      <>
        <LocationProbe />
        <GoalsPage />
      </>,
      '/goals?view=checklist&goal=20',
    );

    expect(await screen.findByText('Correr meia maratona')).toBeInTheDocument();
    expect(screen.queryByText('Tornar-se Engenheiro Júnior')).not.toBeInTheDocument();
    // Goal without milestones shows '—' progress
    expect(screen.getByText('—')).toBeInTheDocument();
    // P2-6: banner with "Ver todas as metas (N)" is visible when filtered by ?goal=
    expect(screen.getByRole('button', { name: 'Ver todas as metas (2)' })).toBeInTheDocument();

    // Clear goal filter -> both appear
    await userEvent.click(screen.getByRole('button', { name: /Filtrar metas/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Limpar filtros' }));
    expect(await screen.findByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
    expect(screen.getByText('Correr meia maratona')).toBeInTheDocument();
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals?view=checklist');

    // Filter by Status = Pausado
    await userEvent.click(screen.getByRole('button', { name: /Filtrar metas/i }));
    await userEvent.click(await screen.findByRole('menuitemcheckbox', { name: 'Pausado' }));
    await waitFor(() => {
      expect(screen.queryByText('Tornar-se Engenheiro Júnior')).not.toBeInTheDocument();
      expect(screen.getByText('Correr meia maratona')).toBeInTheDocument();
    });

    // Clear filters and test HeaderSearch
    await userEvent.click(screen.getByRole('button', { name: /Filtrar metas/i }));
    await userEvent.click(await screen.findByRole('menuitem', { name: 'Limpar filtros' }));
    await userEvent.click(screen.getByRole('button', { name: 'Buscar metas' }));
    await userEvent.type(screen.getByLabelText('Buscar metas e marcos'), 'Fundamentos');
    await waitFor(() => {
      expect(screen.getByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
      expect(screen.queryByText('Correr meia maratona')).not.toBeInTheDocument();
    });
  });

  it('renderiza estados carregando (Skeleton), vazio ("Crie sua primeira meta") e erro (Alert + nova tentativa)', async () => {
    // Loading state
    vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
    const loadingRender = renderWork(<GoalsPage />, '/goals?view=checklist');
    expect(screen.getByRole('status', { name: 'Carregando checklist de metas' })).toBeInTheDocument();
    loadingRender.unmount();

    // Empty state
    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [] },
    });
    const emptyRender = renderWork(<GoalsPage />, '/goals?view=checklist');
    expect(await screen.findByText('Crie sua primeira meta')).toBeInTheDocument();
    emptyRender.unmount();

    // Error state + retry
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Falha de rede'));
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [makeGoal()] },
    });
    renderWork(<GoalsPage />, '/goals?view=checklist');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Não foi possível carregar as metas/i);

    await userEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
  });

  it('suporta recolher e expandir meta e marco por teclado', async () => {
    const goal = makeGoal();
    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [goal] },
    });

    renderWork(<GoalsPage />, '/goals?view=checklist');
    await screen.findByText('Tornar-se Engenheiro Júnior');

    const collapseGoalBtn = screen.getByRole('button', {
      name: 'Recolher meta Tornar-se Engenheiro Júnior',
    });
    collapseGoalBtn.focus();
    await userEvent.keyboard('{Enter}');
    expect(screen.queryByText('01 Fundamentos')).not.toBeInTheDocument();

    await userEvent.keyboard('{Enter}');
    expect(await screen.findByText('01 Fundamentos')).toBeInTheDocument();
  });
});
