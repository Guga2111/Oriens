import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router';
import { GoalsPage } from '@/pages/GoalsPage';
import {
  DeleteGoalConfirmDialog,
  DeleteMilestoneConfirmDialog,
  GoalEditorDialog,
  MilestoneEditorDialog,
} from '@/components/goals/GoalEditor';
import { GoalDetailSheet } from '@/components/goals/GoalDetailSheet';
import {
  formatGoalDeadline,
  formatGoalPeriod,
  formatGoalProgress,
  formatGoalTimeRemaining,
  GOAL_ICONS,
  goalStatusDotClass,
  isMilestoneOutOfGoalRange,
  normalizeGoalIconKey,
  resolveGoalIcon,
} from '@/lib/goal-icons';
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
    completionCriteria: 'Concluir curso e 20 exercícios',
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
  const milestone = makeMilestone();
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
    linkedTasksCount: 5,
    milestones: [milestone],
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

describe('lib/goal-icons', () => {
  it('expõe catálogo fechado de 12 ícones com fallback para target', () => {
    expect(GOAL_ICONS).toHaveLength(12);
    expect(normalizeGoalIconKey('code')).toBe('code');
    expect(normalizeGoalIconKey('unknown-icon')).toBe('target');
    expect(normalizeGoalIconKey(null)).toBe('target');
    expect(resolveGoalIcon('invalid')).toBe(resolveGoalIcon('target'));
  });

  it('formata progresso, período, prazo/atraso e detecta marco fora do período da meta', () => {
    expect(formatGoalProgress(1, 3, 'marcos')).toBe('1/3 marcos');
    expect(formatGoalPeriod('2026-12-01', '2026-12-31', true)).toBe('01/12 – 31/12/26');
    expect(formatGoalDeadline('2026-12-04', 'ON_DOING', TODAY)).toEqual({
      label: 'Atrasado há 2 dias',
      overdue: true,
    });
    expect(formatGoalDeadline('2026-12-06', 'ON_DOING', TODAY)).toEqual({
      label: 'Vence hoje',
      overdue: false,
    });
    expect(formatGoalDeadline('2026-12-04', 'CONCLUDED', TODAY)).toBeNull();
    expect(isMilestoneOutOfGoalRange('2026-11-20', '2026-12-15', '2026-12-01', '2027-06-30')).toBe(true);
    expect(isMilestoneOutOfGoalRange('2026-12-05', '2027-07-05', '2026-12-01', '2027-06-30')).toBe(true);
    expect(isMilestoneOutOfGoalRange('2026-12-05', '2027-01-15', '2026-12-01', '2027-06-30')).toBe(false);
    expect(goalStatusDotClass('PAUSED')).toBe('bg-muted-foreground');
    expect(goalStatusDotClass('PAUSED')).not.toContain('warning');
    expect(formatGoalTimeRemaining('2027-06-30', 'ON_DOING', TODAY)).toEqual({
      label: 'Faltam 7 meses',
      overdue: false,
    });
    expect(formatGoalTimeRemaining('2026-12-04', 'ON_DOING', TODAY)).toEqual({
      label: 'Venceu há 2 dias',
      overdue: true,
    });
    expect(formatGoalTimeRemaining(null, 'CONCLUDED', TODAY)).toEqual({
      label: 'Concluída',
      overdue: false,
    });
  });
});

describe('GoalEditor e confirmações de exclusão (S5A)', () => {
  it('renderiza seletor dos 12 ícones, valida datas e cria meta com Idempotency-Key', async () => {
    vi.mocked(api.post).mockResolvedValue({ data: makeGoal() });
    const onOpenChange = vi.fn();

    renderWork(<GoalEditorDialog open onOpenChange={onOpenChange} />);

    const dialog = await screen.findByRole('dialog');
    const iconGroup = within(dialog).getByRole('group', { name: 'Ícone' });
    expect(iconGroup.className).toContain('grid-cols-6');
    expect(iconGroup.className).toContain('w-full');
    expect(iconGroup.className).not.toContain('sm:grid-cols-12');
    const iconButtons = within(iconGroup).getAllByRole('button');
    expect(iconButtons).toHaveLength(12);
    expect(within(dialog).getByLabelText('Descrição')).toHaveAttribute('rows', '2');

    // Select 'code' icon
    const codeIcon = within(iconGroup).getByRole('button', { name: 'Ícone Código' });
    await userEvent.click(codeIcon);
    expect(codeIcon).toHaveAttribute('aria-pressed', 'true');

    // Empty title validation
    await userEvent.click(within(dialog).getByRole('button', { name: 'Criar meta' }));
    expect(within(dialog).getByText('Informe o título da meta.')).toBeInTheDocument();

    // Fill title and category, submit
    await userEvent.type(within(dialog).getByLabelText('Título da meta'), 'Aprender Rust');
    await userEvent.type(within(dialog).getByLabelText('Categoria'), 'Estudos');
    await userEvent.click(within(dialog).getByRole('button', { name: 'Criar meta' }));

    await waitFor(() =>
      expect(api.post).toHaveBeenCalledWith(
        '/goals/user/7',
        expect.objectContaining({
          title: 'Aprender Rust',
          category: 'Estudos',
          icon: 'code',
        }),
        expect.objectContaining({
          headers: expect.objectContaining({ 'Idempotency-Key': expect.any(String) }),
        }),
      ),
    );
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('mostra aviso contextual não bloqueante quando datas do marco saem do período da meta', async () => {
    const goal = makeGoal({ startDate: '2026-12-01', dueDate: '2026-12-31' });
    const outOfRangeMilestone = makeMilestone({
      startDate: '2026-11-15',
      dueDate: '2026-12-10',
    });

    renderWork(
      <MilestoneEditorDialog
        open
        goal={goal}
        milestone={outOfRangeMilestone}
        onOpenChange={vi.fn()}
      />,
    );

    const dialog = await screen.findByRole('dialog');
    // P1-15: parent goal context bar rendered in MilestoneEditorDialog
    expect(within(dialog).getByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
    expect(within(dialog).getByText('01/12 – 31/12/26')).toBeInTheDocument();

    const warningBanner = within(dialog).getByRole('status');
    expect(warningBanner).toHaveTextContent(
      /saem do período definido para a meta/i,
    );
    expect(warningBanner.className).toContain('border-now/50');
    expect(warningBanner.className).toContain('bg-now/10');
    expect(warningBanner.innerHTML).not.toContain('warning');
  });

  it('exibe contagens explícitas de hábitos e tarefas desvinculados na confirmação de exclusão (D8)', async () => {
    const goal = makeGoal({ linkedHabitsCount: 3, linkedTasksCount: 7 });
    const milestone = makeMilestone({ linkedHabitsCount: 1, linkedTasksCount: 2 });
    vi.mocked(api.delete).mockResolvedValue({ data: {} });

    const goalRender = renderWork(
      <DeleteGoalConfirmDialog goal={goal} open onOpenChange={vi.fn()} />,
    );
    const goalDialog = await screen.findByRole('alertdialog');
    expect(goalDialog).toHaveTextContent(/3 hábitos e 7 tarefas/i);
    expect(goalDialog).toHaveTextContent(/Nenhum hábito ou tarefa será apagado/i);

    await userEvent.click(within(goalDialog).getByRole('button', { name: 'Excluir meta' }));
    await waitFor(() =>
      expect(api.delete).toHaveBeenCalledWith('/goals/10', {
        headers: { 'If-Match': '"2"' },
      }),
    );
    goalRender.unmount();

    renderWork(
      <DeleteMilestoneConfirmDialog goal={goal} milestone={milestone} open onOpenChange={vi.fn()} />,
    );
    const msDialog = await screen.findByRole('alertdialog');
    expect(msDialog).toHaveTextContent(/1 hábito e 2 tarefas/i);
    expect(msDialog).toHaveTextContent(/Nenhum hábito ou tarefa será apagado/i);
  });
});

describe('GoalDetailSheet (S5A)', () => {
  it('navega Meta <-> Marco com breadcrumb, alterna checkbox de tarefa e abre no Checklist', async () => {
    const goal = makeGoal();
    const onOpenChange = vi.fn();
    vi.mocked(api.patch).mockResolvedValue({ data: { task: { id: 502, status: 'CONCLUDED', version: 3 } } });

    renderWork(
      <>
        <LocationProbe />
        <GoalDetailSheet
          goal={goal}
          open
          onOpenChange={onOpenChange}
          onEditGoal={vi.fn()}
          onDeleteGoal={vi.fn()}
          onAddMilestone={vi.fn()}
          onEditMilestone={vi.fn()}
          onDeleteMilestone={vi.fn()}
        />
      </>,
      '/goals?view=summary',
    );

    const sheet = await screen.findByRole('dialog');
    expect(sheet.className).toContain('sm:max-w-lg');
    expect(within(sheet).getByText('Carreira')).toBeInTheDocument();
    expect(within(sheet).getByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
    expect(within(sheet).getByText(/1\/3 marcos/i)).toBeInTheDocument();
    // P1-14: Goal view aggregates ALL linked habits (direct + milestone habits) with recurrence
    expect(within(sheet).getByText('Hábitos ligados (2)')).toBeInTheDocument();
    expect(within(sheet).getByText('Ler 10 páginas')).toBeInTheDocument();
    expect(within(sheet).getByText('Estudar SQL')).toBeInTheDocument();
    expect(within(sheet).queryByRole('checkbox')).not.toBeInTheDocument();

    // P1-14: Goal progress bar colors segments by milestone status
    const goalProgressBar = within(sheet).getByRole('progressbar', { name: /Progresso dos marcos/i });
    expect(goalProgressBar.firstElementChild?.className).toContain('bg-primary');

    // Navigate into milestone
    await userEvent.click(within(sheet).getByRole('button', { name: /01 Fundamentos/i }));
    expect(within(sheet).getByRole('button', { name: 'Tornar-se Engenheiro Júnior' })).toBeInTheDocument();
    expect(within(sheet).getByText('Marco · Carreira')).toBeInTheDocument();
    expect(within(sheet).getByText(/1\/2 tarefas/i)).toBeInTheDocument();
    expect(within(sheet).getByText('Estudar SQL')).toBeInTheDocument();

    // Toggle milestone task checkbox
    const taskCheckbox = within(sheet).getByRole('checkbox', { name: 'Concluir tarefa Resolver 20 exercícios' });
    await userEvent.click(taskCheckbox);
    await waitFor(() =>
      expect(api.patch).toHaveBeenCalledWith('/task/502', { version: 2, status: 'CONCLUDED' }),
    );

    // Return to Goal via breadcrumb
    await userEvent.click(within(sheet).getByRole('button', { name: 'Tornar-se Engenheiro Júnior' }));
    expect(within(sheet).getByText(/1\/3 marcos/i)).toBeInTheDocument();

    // Open in Checklist closes Sheet and navigates to /goals?view=checklist&goal=10
    await userEvent.click(within(sheet).getByRole('button', { name: 'Abrir no Checklist' }));
    expect(onOpenChange).toHaveBeenCalledWith(false);
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals?view=checklist&goal=10');
  });

  it('usa tokens semânticos now e negative (sem bg-destructive nem *-warning) para atraso, marco fora do período e aviso D6', async () => {
    const overdueMilestone = makeMilestone({
      id: 109,
      dueDate: '2026-12-01',
      outOfGoalRange: true,
    });
    const goal = makeGoal({
      dueDate: '2026-12-02',
      status: 'CONCLUDED',
      milestones: [overdueMilestone],
    });

    const msRender = renderWork(
      <GoalDetailSheet
        goal={goal}
        initialMilestoneId={109}
        open
        onOpenChange={vi.fn()}
        onEditGoal={vi.fn()}
        onDeleteGoal={vi.fn()}
        onAddMilestone={vi.fn()}
        onEditMilestone={vi.fn()}
        onDeleteMilestone={vi.fn()}
      />,
      '/goals?view=summary',
    );

    const sheet = await screen.findByRole('dialog');
    const overdueBadge = within(sheet).getByText('Atrasada');
    expect(overdueBadge.className).toContain('border-negative/50');
    expect(overdueBadge.className).toContain('text-negative');
    expect(overdueBadge.className).not.toContain('bg-destructive');

    const outOfRangeText = within(sheet).getByText(/saem do período definido para a meta/i);
    const outOfRangeBanner = outOfRangeText.closest('div')!;
    expect(outOfRangeBanner.className).toContain('border-now/50');
    expect(outOfRangeBanner.className).toContain('bg-now/10');
    expect(outOfRangeBanner.innerHTML).not.toContain('warning');
    msRender.unmount();

    // D6 banner when goal is CONCLUDED with open milestones
    renderWork(
      <GoalDetailSheet
        goal={goal}
        open
        onOpenChange={vi.fn()}
        onEditGoal={vi.fn()}
        onDeleteGoal={vi.fn()}
        onAddMilestone={vi.fn()}
        onEditMilestone={vi.fn()}
        onDeleteMilestone={vi.fn()}
      />,
      '/goals?view=summary',
    );
    const concludedSheet = await screen.findByRole('dialog');
    const openItemsBanner = within(concludedSheet).getByRole('status');
    expect(openItemsBanner).toHaveTextContent(/Há 1 marco aberto\. Nada foi concluído automaticamente\./i);
    expect(openItemsBanner.className).toContain('border-now/50');
    expect(openItemsBanner.className).toContain('bg-now/10');
  });
});

describe('GoalsPage shell (/goals) (S5A)', () => {
  it('renderiza metas, troca visão via ViewSwitcher e abre o GoalDetailSheet', async () => {
    const goal = makeGoal();
    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return { data: { windowDays: 28, timezone: 'America/Recife', goals: [goal] } };
      }
      return { data: {} };
    });

    renderWork(
      <>
        <LocationProbe />
        <GoalsPage />
      </>,
      '/goals?view=checklist',
    );

    expect(await screen.findByText('Tornar-se Engenheiro Júnior')).toBeInTheDocument();
    expect(screen.getByText('1/3 marcos')).toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Abrir detalhes da meta Tornar-se Engenheiro Júnior' }),
    );
    expect(await screen.findByRole('dialog')).toHaveTextContent('Tornar-se Engenheiro Júnior');
  });
});
