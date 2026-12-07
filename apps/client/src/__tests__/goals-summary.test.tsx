import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router';
import { GoalsPage } from '@/pages/GoalsPage';
import {
  consistencyRateFromSums,
  formatAttentionItem,
  formatSummaryProgress,
  goalProgressPercent,
  milestoneTaskSegments,
  rateToPercent,
  segmentedConsistencyBlocks,
  selectUpcomingMilestones,
} from '@/lib/goal-summary';
import api from '@/services/api';
import { renderWork } from './work-fixtures';
import type { GoalSummaryResponse, GoalTreeNode, MilestoneTreeNode } from '@/types/goals';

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
    description: 'Base sólida de SQL',
    completionCriteria: 'Curso concluído',
    startDate: '2026-12-01',
    dueDate: '2027-01-15',
    status: 'CONCLUDED',
    position: 0,
    version: 2,
    outOfGoalRange: false,
    completedTasks: 2,
    nonCancelledTasks: 2,
    linkedHabitsCount: 1,
    linkedTasksCount: 2,
    tasks: [],
    habits: [],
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
    linkedHabitsCount: 1,
    linkedTasksCount: 5,
    milestones: [
      makeMilestone({
        id: 101,
        title: '01 Fundamentos',
        status: 'CONCLUDED',
        position: 0,
      }),
      makeMilestone({
        id: 102,
        title: '02 Conceitos avançados',
        status: 'ON_DOING',
        position: 1,
        dueDate: '2027-02-15',
        completedTasks: 3,
        nonCancelledTasks: 4,
        tasks: [
          {
            id: 501,
            title: 'Estudar índices',
            status: 'CONCLUDED',
            priority: 'MEDIUM',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 1,
          },
          {
            id: 502,
            title: 'Modelar esquema normalizado',
            status: 'CONCLUDED',
            priority: 'MEDIUM',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 1,
          },
          {
            id: 503,
            title: 'Praticar transações',
            status: 'CONCLUDED',
            priority: 'MEDIUM',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 1,
          },
          {
            id: 504,
            title: 'Otimizar consultas',
            status: 'ON_DOING',
            priority: 'HIGH',
            plannedDate: null,
            dueDate: null,
            projectId: null,
            version: 1,
          },
        ],
      }),
      makeMilestone({
        id: 103,
        title: '03 Projetos práticos',
        status: 'PENDING',
        position: 2,
        dueDate: '2026-12-04',
        completedTasks: 0,
        nonCancelledTasks: 0,
        tasks: [],
      }),
    ],
    habits: [],
    ...overrides,
  };
}

function makeSummary(overrides: Partial<GoalSummaryResponse> = {}): GoalSummaryResponse {
  return {
    windowDays: 28,
    attentionDays: 7,
    timezone: 'America/Recife',
    goalId: null,
    weeklyPulse: {
      weekStart: '2026-11-30',
      weekEnd: '2026-12-06',
      habitCompleted: 6,
      habitExpected: 8,
      habitRate: 0.75,
      activeGoals: 2,
      inProgressMilestones: 1,
      concludedMilestones: 1,
    },
    consistency: [
      {
        goalId: 10,
        title: 'Tornar-se Engenheiro Júnior',
        icon: 'code',
        category: 'Carreira',
        completed: 6,
        expected: 8,
        rate: 0.75,
      },
      {
        goalId: 20,
        title: 'Correr meia maratona',
        icon: 'dumbbell',
        category: 'Saúde',
        completed: 0,
        expected: 0,
        rate: null,
      },
    ],
    attention: [
      {
        kind: 'GOAL_OVERDUE',
        goalId: 20,
        goalTitle: 'Correr meia maratona',
        milestoneId: null,
        milestoneTitle: null,
        habitId: null,
        habitName: null,
        dueDate: '2026-12-01',
        missedCount: null,
        lastMissedDate: null,
      },
      {
        kind: 'MILESTONE_OVERDUE',
        goalId: 10,
        goalTitle: 'Tornar-se Engenheiro Júnior',
        milestoneId: 103,
        milestoneTitle: '03 Projetos práticos',
        habitId: null,
        habitName: null,
        dueDate: '2026-12-04',
        missedCount: null,
        lastMissedDate: null,
      },
      {
        kind: 'HABIT_MISSED',
        goalId: 10,
        goalTitle: 'Tornar-se Engenheiro Júnior',
        milestoneId: 102,
        milestoneTitle: '02 Conceitos avançados',
        habitId: 801,
        habitName: 'Estudar SQL',
        dueDate: null,
        missedCount: 2,
        lastMissedDate: '2026-12-05',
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

describe('lib/goal-summary — métricas e exemplos da SPEC', () => {
  it('calcula exatamente os exemplos sintéticos da seção Métricas da SPEC', () => {
    // Meta "Engenheiro Júnior": 3 marcos (1 CONCLUDED, 1 ON_DOING, 1 PENDING) -> 1/3 = 33%
    expect(goalProgressPercent(1, 3)).toBe(33);
    expect(formatSummaryProgress(1, 3, 'marcos')).toBe('1/3 marcos');
    // Sem marcos -> '—'
    expect(goalProgressPercent(0, 0)).toBeNull();
    expect(formatSummaryProgress(0, 0, 'marcos')).toBe('—');

    // Marco ON_DOING: 3 concluídas, 1 em andamento, 1 cancelada -> 3/4 = 75%
    expect(goalProgressPercent(3, 4)).toBe(75);
    expect(formatSummaryProgress(3, 4, 'tarefas')).toBe('3/4 tarefas');
    expect(milestoneTaskSegments(3, 4)).toEqual({ filled: 3, total: 4 });
    expect(milestoneTaskSegments(0, 0)).toEqual({ filled: 0, total: 0 });

    // Hábito "Estudar SQL": 6 feitas de 8 previstas -> 75% (8 de 10 blocos)
    const consistency = consistencyRateFromSums(6, 8);
    expect(consistency).toBe(0.75);
    expect(rateToPercent(consistency)).toBe(75);
    expect(segmentedConsistencyBlocks(consistency, 10)).toEqual({ filled: 8, total: 10 });
    expect(consistencyRateFromSums(0, 0)).toBeNull();
    expect(segmentedConsistencyBlocks(null, 10)).toEqual({ filled: 0, total: 10 });
  });

  it('seleciona apenas marcos ativos ordenados por posição e formata os 3 fatos de atenção', () => {
    const goal = makeGoal();
    const upcoming = selectUpcomingMilestones(goal.milestones);
    expect(upcoming.map(item => item.id)).toEqual([102, 103]);

    const summary = makeSummary();
    const goalOverdue = formatAttentionItem(summary.attention[0], TODAY, 7);
    expect(goalOverdue.badge).toBe('Prazo vencido');
    expect(goalOverdue.destructive).toBe(true);
    expect(goalOverdue.detail).toContain('Atrasado há 5 dias');

    const msOverdue = formatAttentionItem(summary.attention[1], TODAY, 7);
    expect(msOverdue.badge).toBe('Marco atrasado');
    expect(msOverdue.milestoneId).toBe(103);

    const habitMissed = formatAttentionItem(summary.attention[2], TODAY, 7);
    expect(habitMissed.title).toBe('Estudar SQL');
    expect(habitMissed.badge).toBe('2 faltas · 7d');
    expect(habitMissed.detail).toContain('Tornar-se Engenheiro Júnior');
    expect(habitMissed.detail).toContain('02 Conceitos avançados');
    expect(habitMissed.detail).toContain('Última em 05/12');
  });
});

describe('GoalSummary — Visão Resumo Editorial (/goals e /goals?view=summary) (S6)', () => {
  it('usa Resumo como visão padrão em /goals, renderiza bento 8/4, Consistência 28d com aviso D6, Pulso e Atenção', async () => {
    const goalMain = makeGoal();
    const goalNoMilestones = makeGoal({
      id: 20,
      title: 'Correr meia maratona',
      description: 'Preparação gradual de 21km',
      category: 'Saúde',
      icon: 'dumbbell',
      dueDate: '2026-12-01',
      status: 'ON_DOING',
      completedMilestones: 0,
      nonCancelledMilestones: 0,
      milestones: [],
    });
    const goalConcluded = makeGoal({
      id: 30,
      title: 'Dominar Docker',
      description: 'Containers em produção',
      category: 'DevOps',
      icon: 'cloud',
      dueDate: '2026-11-20',
      status: 'CONCLUDED',
      completedMilestones: 1,
      nonCancelledMilestones: 1,
      milestones: [],
      linkedHabitsCount: 0,
    });
    const summaryData = makeSummary();

    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return {
          data: {
            windowDays: 28,
            timezone: 'America/Recife',
            goals: [goalMain, goalNoMilestones, goalConcluded],
          },
        };
      }
      if (url === '/goals/user/7/summary') {
        return { data: summaryData };
      }
      return { data: {} };
    });

    renderWork(
      <>
        <LocationProbe />
        <GoalsPage />
      </>,
      '/goals',
    );

    // Default view is summary (without ?view= param) and hides HeaderSearch/GoalFilterMenu
    const bento = await screen.findByLabelText('Resumo de metas');
    expect(bento.className).toContain('lg:grid-cols-12');
    expect(screen.getByRole('heading', { level: 1, name: 'Metas' })).toHaveClass('sr-only');
    expect(screen.queryByRole('button', { name: 'Buscar metas' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Filtrar metas/i })).not.toBeInTheDocument();

    // Editorial header "Metas em foco" filters out CONCLUDED goals and shows count
    expect(screen.getByRole('heading', { name: 'Metas em foco' })).toBeInTheDocument();
    expect(screen.getByText('2 ativas · 1 concluída')).toBeInTheDocument();
    expect(screen.queryByText('Dominar Docker')).not.toBeInTheDocument();

    // Presentation cards with editorial surface, friendly timeRemaining, MiniProgressPie and overdue badge
    const mainCardButton = screen.getByRole('button', {
      name: 'Abrir detalhes da meta Tornar-se Engenheiro Júnior',
    });
    expect(mainCardButton).toBeInTheDocument();
    expect(within(mainCardButton).getByText('33%')).toBeInTheDocument();
    expect(within(mainCardButton).getByText('Faltam 7 meses')).toBeInTheDocument();
    expect(within(mainCardButton).getByText('Carreira')).toBeInTheDocument();

    const overdueCardButton = screen.getByRole('button', {
      name: 'Abrir detalhes da meta Correr meia maratona',
    });
    expect(within(overdueCardButton).getByText('Sem marcos')).toBeInTheDocument();
    expect(within(overdueCardButton).getByText('Venceu há 5 dias')).toBeInTheDocument();
    const overdueCardBadge = within(overdueCardButton).getByText('Atrasada');
    expect(overdueCardBadge.className).toContain('border-negative/50');
    expect(overdueCardBadge.className).toContain('text-negative');
    expect(overdueCardBadge.className).not.toContain('bg-destructive');

    // Clicking presentation card opens GoalDetailSheet WITHOUT redirecting
    await userEvent.click(mainCardButton);
    const sheet = await screen.findByRole('dialog');
    expect(sheet).toHaveTextContent('Tornar-se Engenheiro Júnior');
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Consistency 28 days with 10-block segmented bar, Info popover reminding D6, and clickable rows
    expect(screen.getByText('Consistência · 28 dias')).toBeInTheDocument();
    const consistencyBar = screen.getByRole('progressbar', {
      name: /Consistência de Tornar-se Engenheiro Júnior: 75% \(6\/8\)/i,
    });
    expect(consistencyBar.children).toHaveLength(10);

    await userEvent.click(
      screen.getByRole('button', {
        name: /Abrir detalhes da meta Tornar-se Engenheiro Júnior: consistência 75%/i,
      }),
    );
    expect(await screen.findByRole('dialog')).toHaveTextContent('Tornar-se Engenheiro Júnior');
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    await userEvent.click(screen.getByRole('button', { name: 'Sobre consistência de hábitos' }));
    expect(
      await screen.findByText(/Consistência de hábitos nunca altera o progresso da meta/i),
    ).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');

    // Weekly pulse with compact horizontal banner and 3 short non-truncating mini cards
    const pulseHeading = screen.getByText('Pulso da semana');
    const pulseCard = pulseHeading.parentElement?.parentElement as HTMLElement;
    expect(pulseHeading).toBeInTheDocument();
    expect(
      within(pulseCard).getByRole('img', { name: /Taxa semanal de hábitos: 75%, 6 de 8 cumpridos/i }),
    ).toBeInTheDocument();
    expect(within(pulseCard).getByText('6 / 8')).toBeInTheDocument();
    expect(within(pulseCard).getByText('ocorrências feitas')).toBeInTheDocument();
    expect(within(pulseCard).getByText('Metas')).toBeInTheDocument();
    expect(within(pulseCard).getByText('Em curso')).toBeInTheDocument();
    expect(within(pulseCard).getByText('Hábitos')).toBeInTheDocument();

    // Needs attention: uniform outlined negative badges for all 3 factual types + factual footer
    expect(screen.getByText('Precisa de atenção')).toBeInTheDocument();
    const attentionList = screen.getByRole('list', { name: 'Itens que precisam de atenção' });
    const overdueGoalBadge = within(attentionList).getByText('Prazo vencido');
    const overdueMsBadge = within(attentionList).getByText('Marco atrasado');
    const habitMissedBadge = within(attentionList).getByText('2 faltas · 7d');
    expect(overdueGoalBadge.className).toContain('border-negative/40');
    expect(overdueGoalBadge.className).toContain('text-negative');
    expect(overdueGoalBadge.className).not.toContain('bg-destructive');
    expect(overdueMsBadge.className).toContain('border-negative/40');
    expect(overdueMsBadge.className).not.toContain('bg-destructive');
    expect(habitMissedBadge.className).toContain('border-negative/40');
    expect(habitMissedBadge.className).toContain('text-negative');
    expect(
      screen.getByText('Só fatos: prazo vencido, marco vencido ou falta nos últimos 7 dias.'),
    ).toBeInTheDocument();
    const attentionCard = attentionList.closest('div')?.parentElement;
    expect(attentionCard?.innerHTML).not.toContain('bg-destructive');

    // Clicking milestone overdue item opens GoalDetailSheet directly on that milestone
    await userEvent.click(
      within(attentionList).getByRole('button', { name: /03 Projetos práticos — Marco atrasado/i }),
    );
    const milestoneSheet = await screen.findByRole('dialog');
    expect(within(milestoneSheet).getByText('03 Projetos práticos')).toBeInTheDocument();
    expect(
      within(milestoneSheet).getByRole('button', { name: 'Tornar-se Engenheiro Júnior' }),
    ).toBeInTheDocument();
  });

  it('no modo meta específica (?goal=<id>), substitui Consistência por Próximos marcos em 2 colunas e filtra Pulso/Atenção', async () => {
    const goal = makeGoal();
    const scopedSummary = makeSummary({
      goalId: 10,
      weeklyPulse: {
        weekStart: '2026-11-30',
        weekEnd: '2026-12-06',
        habitCompleted: 4,
        habitExpected: 4,
        habitRate: 1,
        activeGoals: 1,
        inProgressMilestones: 1,
        concludedMilestones: 1,
      },
      attention: [
        {
          kind: 'MILESTONE_OVERDUE',
          goalId: 10,
          goalTitle: 'Tornar-se Engenheiro Júnior',
          milestoneId: 103,
          milestoneTitle: '03 Projetos práticos',
          habitId: null,
          habitName: null,
          dueDate: '2026-12-04',
          missedCount: null,
          lastMissedDate: null,
        },
      ],
    });

    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return { data: { windowDays: 28, timezone: 'America/Recife', goals: [goal] } };
      }
      if (url === '/goals/user/7/summary') {
        return { data: scopedSummary };
      }
      return { data: {} };
    });

    renderWork(
      <>
        <LocationProbe />
        <GoalsPage />
      </>,
      '/goals?view=summary&goal=10',
    );

    expect(await screen.findByLabelText('Resumo da meta Tornar-se Engenheiro Júnior')).toBeInTheDocument();
    const clearGoalBtn = screen.getByRole('button', { name: 'Ver todas as metas (1)' });
    expect(clearGoalBtn).toBeInTheDocument();

    // Summary API called with goalId: 10
    expect(api.get).toHaveBeenCalledWith(
      '/goals/user/7/summary',
      expect.objectContaining({
        params: expect.objectContaining({ goalId: 10, windowDays: 28, attentionDays: 7 }),
      }),
    );

    // Consistency is replaced by Próximos marcos in 2-column grid
    expect(screen.queryByText(/Consistência · 28 dias/i)).not.toBeInTheDocument();
    expect(screen.getByText('Próximos marcos')).toBeInTheDocument();
    const upcomingGrid = screen.getByLabelText('Próximos marcos de Tornar-se Engenheiro Júnior');
    expect(upcomingGrid.className).toContain('sm:grid-cols-2');

    // Segmented progress bar per task on milestone mini card (3/4 tarefas -> 4 segments)
    const taskBar = within(upcomingGrid).getByRole('progressbar', {
      name: /Progresso de 02 Conceitos avançados: 3\/4 tarefas/i,
    });
    expect(taskBar.children).toHaveLength(4);
    expect(within(upcomingGrid).getByText('75%')).toBeInTheDocument();
    const overdueUpcomingBadge = within(upcomingGrid).getByText('Atrasado há 2 dias');
    expect(overdueUpcomingBadge.className).toContain('border-negative/50');
    expect(overdueUpcomingBadge.className).toContain('text-negative');
    expect(overdueUpcomingBadge.className).not.toContain('bg-destructive');

    // Right column shows Pulso da meta (100%) and filtered attention
    expect(screen.getByText('Pulso da meta')).toBeInTheDocument();
    expect(
      screen.getByRole('img', { name: /Taxa semanal de hábitos: 100%, 4 de 4 cumpridos/i }),
    ).toBeInTheDocument();
    expect(screen.queryByText('Correr meia maratona')).not.toBeInTheDocument();

    // Clicking a milestone mini card opens GoalDetailSheet on that milestone
    await userEvent.click(within(upcomingGrid).getByRole('button', { name: 'Abrir marco 02 Conceitos avançados' }));
    const sheet = await screen.findByRole('dialog');
    expect(within(sheet).getByText('02 Conceitos avançados')).toBeInTheDocument();
    expect(within(sheet).getByText(/3\/4 tarefas/i)).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // Clicking "Ver todas as metas" clears ?goal=
    await userEvent.click(clearGoalBtn);
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals?view=summary');
  });

  it('renderiza estados carregando (Skeleton), vazio ("Crie sua primeira meta") e erro (Alert + nova tentativa)', async () => {
    // Loading state
    vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
    const loadingRender = renderWork(<GoalsPage />, '/goals?view=summary');
    expect(screen.getByRole('status', { name: 'Carregando resumo de metas' })).toBeInTheDocument();
    loadingRender.unmount();

    // Empty state
    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return { data: { windowDays: 28, timezone: 'America/Recife', goals: [] } };
      }
      return { data: makeSummary({ consistency: [], attention: [] }) };
    });
    const emptyRender = renderWork(<GoalsPage />, '/goals?view=summary');
    expect(await screen.findByText('Crie sua primeira meta')).toBeInTheDocument();
    expect(screen.getAllByRole('button', { name: 'Nova meta' }).length).toBeGreaterThanOrEqual(2);
    emptyRender.unmount();

    // Error state + retry
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Falha de rede'));
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Falha de rede'));
    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return { data: { windowDays: 28, timezone: 'America/Recife', goals: [makeGoal()] } };
      }
      return { data: makeSummary({ attention: [] }) };
    });

    renderWork(<GoalsPage />, '/goals?view=summary');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Não foi possível carregar as metas/i);

    await userEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByLabelText('Resumo de metas')).toBeInTheDocument();
    expect(screen.getByText(/Nenhum atraso ou falta nos últimos 7 dias/i)).toBeInTheDocument();
  });
});
