import { screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useLocation } from 'react-router';
import { GoalsPage } from '@/pages/GoalsPage';
import {
  goalTimelineAccessibleLabel,
  goalTimelineTone,
  goalTimelineWindow,
  isGoalItemOverdue,
  layoutGoalTimeline,
} from '@/lib/goal-timeline';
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
    description: 'Base sólida de SQL',
    completionCriteria: 'Curso concluído',
    startDate: '2026-12-01',
    dueDate: '2026-12-20',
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
    dueDate: '2027-02-28',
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
        startDate: '2026-12-01',
        dueDate: '2026-12-20',
        status: 'CONCLUDED',
        position: 0,
      }),
      makeMilestone({
        id: 102,
        title: '02 Conceitos avançados',
        startDate: '2026-12-10',
        dueDate: '2027-01-15',
        status: 'ON_DOING',
        position: 1,
      }),
      makeMilestone({
        id: 103,
        title: '03 Revisão atrasada',
        startDate: '2026-11-25',
        dueDate: '2026-12-04',
        status: 'PENDING',
        position: 2,
        outOfGoalRange: true,
      }),
      makeMilestone({
        id: 104,
        title: '04 Portfólio sem data',
        startDate: null,
        dueDate: null,
        status: 'BACKLOG',
        position: 3,
      }),
    ],
    habits: [],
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

describe('lib/goal-timeline — posicionamento, atrasos, janela e rótulos', () => {
  it('identifica atraso apenas para itens ativos com prazo anterior a hoje e resolve o tom corretamente', () => {
    expect(isGoalItemOverdue('2026-12-05', 'ON_DOING', TODAY)).toBe(true);
    expect(isGoalItemOverdue('2026-12-05', 'PENDING', TODAY)).toBe(true);
    expect(isGoalItemOverdue('2026-12-05', 'CONCLUDED', TODAY)).toBe(false);
    expect(isGoalItemOverdue('2026-12-05', 'CANCELLED', TODAY)).toBe(false);
    expect(isGoalItemOverdue('2026-12-06', 'ON_DOING', TODAY)).toBe(false);
    expect(isGoalItemOverdue(null, 'ON_DOING', TODAY)).toBe(false);

    expect(goalTimelineTone('ON_DOING', true)).toBe('overdue');
    expect(goalTimelineTone('ON_DOING', false)).toBe('started');
    expect(goalTimelineTone('CONCLUDED', false)).toBe('done');
    expect(goalTimelineTone('CANCELLED', false)).toBe('cancelled');
    expect(goalTimelineTone('PENDING', false)).toBe('idle');
  });

  it('separa metas/marcos datados dos sem prazo e cobre marcos fora do período da meta na janela', () => {
    const datedGoal = makeGoal();
    const undatedGoal = makeGoal({
      id: 20,
      title: 'Aprender japonês',
      category: 'Idiomas',
      startDate: null,
      dueDate: null,
      status: 'BACKLOG',
      position: 1,
      milestones: [],
    });

    const period = goalTimelineWindow('month', TODAY, [datedGoal, undatedGoal]);
    expect(period.startDate <= '2026-11-25').toBe(true);
    expect(period.endDate >= '2027-02-28').toBe(true);

    const layout = layoutGoalTimeline([datedGoal, undatedGoal], period, TODAY);
    expect(layout.groups).toHaveLength(1);
    expect(layout.groups[0].goal.id).toBe(10);
    expect(layout.groups[0].placement).not.toBeNull();
    expect(layout.groups[0].milestones.map(m => m.milestone.id)).toEqual([101, 102, 103]);
    expect(layout.groups[0].milestones[2].overdue).toBe(true);
    expect(layout.groups[0].milestones[2].tone).toBe('overdue');

    expect(layout.undated.map(item => item.key)).toEqual(['milestone-104', 'goal-20']);
    expect(layout.datedGoalsCount).toBe(1);
    expect(layout.datedMilestonesCount).toBe(3);

    const label = goalTimelineAccessibleLabel({
      kind: 'marco',
      title: '03 Revisão atrasada',
      status: 'PENDING',
      startDate: '2026-11-25',
      dueDate: '2026-12-04',
      span: layout.groups[0].milestones[2].span,
      overdue: true,
      outOfGoalRange: true,
    });
    expect(label).toContain('Marco 03 Revisão atrasada');
    expect(label).toContain('Planejado');
    expect(label).toContain('atrasado');
    expect(label).toContain('fora do período da meta');
  });
});

describe('GoalTimeline — Visão Roadmap Editorial (/goals?view=roadmap) (S7)', () => {
  it('renderiza barras posicionadas, faixa de hoje, atrasadas em negative, marcos recolhíveis, escalas em ?scale= e abertura do Sheet', async () => {
    const datedGoal = makeGoal();
    const overdueGoal = makeGoal({
      id: 20,
      title: 'Correr meia maratona',
      category: 'Saúde',
      icon: 'dumbbell',
      startDate: '2026-11-01',
      dueDate: '2026-12-02',
      status: 'ON_DOING',
      position: 1,
      milestones: [],
    });
    const undatedGoal = makeGoal({
      id: 30,
      title: 'Escrever livro técnico',
      category: 'Escrita',
      icon: 'book',
      startDate: null,
      dueDate: null,
      status: 'PENDING',
      position: 2,
      milestones: [],
    });

    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return { data: { windowDays: 28, timezone: 'America/Recife', goals: [datedGoal, overdueGoal, undatedGoal] } };
      }
      return { data: {} };
    });

    const scrollToSpy = vi.fn();
    Element.prototype.scrollTo = scrollToSpy;

    renderWork(
      <>
        <LocationProbe />
        <GoalsPage />
      </>,
      '/goals?view=roadmap',
    );

    const roadmap = await screen.findByRole('region', { name: 'Roadmap de metas' });
    expect(roadmap).toBeInTheDocument();
    // P0-11: full-bleed [data-fill-page] and default month scale when ?scale is absent
    expect(roadmap).toHaveAttribute('data-fill-page');
    const pageSection = roadmap.closest('section[aria-labelledby="goals-title"]');
    expect(pageSection).toHaveClass('-mx-page');
    expect(pageSection).not.toHaveClass('w-full');
    expect(screen.getByRole('radio', { name: 'Mês' })).toHaveAttribute('aria-checked', 'true');

    // Does NOT fetch /summary in roadmap view (same data as Checklist: /tree only)
    expect(api.get).toHaveBeenCalledWith('/goals/user/7/tree', expect.anything());
    expect(api.get).not.toHaveBeenCalledWith('/goals/user/7/summary', expect.anything());

    // Today band and accessible text
    expect(roadmap.querySelector('[data-timeline-today]')).not.toBeNull();
    expect(screen.getByText(/Hoje é 6 de dezembro de 2026/i)).toBeInTheDocument();

    // P1-16: Goal bar has h-8 height, internal progress fill, and concluded bar has no line-through
    const mainGoalBar = screen.getByRole('button', {
      name: /Meta Tornar-se Engenheiro Júnior, Em andamento/i,
    });
    expect(mainGoalBar.className).toContain('scroll-ml-objective-timeline-sidebar');
    expect(mainGoalBar.className).toContain('h-8');
    const progressFill = mainGoalBar.querySelector('[data-progress-fill]');
    expect(progressFill).not.toBeNull();
    expect((progressFill as HTMLElement).style.width).toBe('33%');

    const concludedMsBar = screen.getByRole('button', {
      name: /Marco 01 Fundamentos, Concluído/i,
    });
    expect(concludedMsBar.innerHTML).not.toContain('line-through');

    // P1-16: Overdue goal bar uses border-2 border-negative bg-card + visible "Atrasada ·" text
    const overdueGoalBar = screen.getByRole('button', {
      name: /Meta Correr meia maratona, Em andamento.*atrasada/i,
    });
    expect(overdueGoalBar.className).toContain('border-2');
    expect(overdueGoalBar.className).toContain('border-negative');
    expect(overdueGoalBar.className).toContain('bg-card');
    expect(within(overdueGoalBar).getByText('Atrasada ·')).toHaveClass('text-negative');

    // Overdue milestone bar also highlighted in negative and includes text status
    const overdueMilestoneBar = screen.getByRole('button', {
      name: /Marco 03 Revisão atrasada, Planejado.*atrasado.*fora do período da meta/i,
    });
    expect(overdueMilestoneBar.className).toContain('border-negative');

    // Collapsible milestones: toggle collapses and expands child rows
    const collapseTrigger = screen.getByRole('button', {
      name: 'Recolher marcos de Tornar-se Engenheiro Júnior',
    });
    expect(collapseTrigger).toHaveAttribute('aria-expanded', 'true');
    await userEvent.click(collapseTrigger);
    expect(
      screen.getByRole('button', { name: 'Expandir marcos de Tornar-se Engenheiro Júnior' }),
    ).toHaveAttribute('aria-expanded', 'false');
    expect(
      screen.queryByRole('button', { name: /Marco 02 Conceitos avançados/i }),
    ).not.toBeInTheDocument();

    await userEvent.click(
      screen.getByRole('button', { name: 'Expandir marcos de Tornar-se Engenheiro Júnior' }),
    );
    const milestoneBar = await screen.findByRole('button', {
      name: /Marco 02 Conceitos avançados, Em andamento/i,
    });

    // Scale switcher syncs ?scale= (month is default -> deletes ?scale)
    await userEvent.click(screen.getByRole('radio', { name: 'Semana' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals?view=roadmap&scale=week');

    await userEvent.click(screen.getByRole('radio', { name: 'Trimestre' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals?view=roadmap&scale=quarter');

    await userEvent.click(screen.getByRole('radio', { name: 'Mês' }));
    expect(screen.getByTestId('location-probe')).toHaveTextContent('/goals?view=roadmap');

    // Today button triggers scroll
    scrollToSpy.mockClear();
    await userEvent.click(screen.getByRole('button', { name: 'Hoje' }));
    expect(scrollToSpy).toHaveBeenCalled();

    // Clicking a milestone bar opens GoalDetailSheet on that milestone
    await userEvent.click(milestoneBar);
    const msSheet = await screen.findByRole('dialog');
    expect(within(msSheet).getByText('02 Conceitos avançados')).toBeInTheDocument();
    await userEvent.keyboard('{Escape}');
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument());

    // P2-4: Integrated undated section "Sem prazo (2)" inside [data-fill-page]
    const undatedHeading = within(roadmap).getByRole('heading', { name: 'Sem prazo (2)' });
    expect(undatedHeading).toBeInTheDocument();
    const undatedList = within(roadmap).getByRole('list', { name: 'Metas e marcos sem prazo' });
    expect(within(undatedList).getByText('04 Portfólio sem data')).toBeInTheDocument();
    expect(within(undatedList).getByText('Escrever livro técnico')).toBeInTheDocument();

    await userEvent.click(within(undatedList).getByRole('button', { name: /Escrever livro técnico/i }));
    const undatedGoalSheet = await screen.findByRole('dialog');
    expect(within(undatedGoalSheet).getByText('Escrever livro técnico')).toBeInTheDocument();
  });

  it('sincroniza com busca (HeaderSearch) e filtro de meta (?goal=) e exibe estado vazio sem metas datadas com lista Sem prazo', async () => {
    const undatedGoal = makeGoal({
      id: 30,
      title: 'Escrever livro técnico',
      category: 'Escrita',
      startDate: null,
      dueDate: null,
      status: 'PENDING',
      milestones: [],
    });
    const datedGoal = makeGoal({ id: 10, title: 'Tornar-se Engenheiro Júnior' });

    vi.mocked(api.get).mockImplementation(async url => {
      if (url === '/goals/user/7/tree') {
        return { data: { windowDays: 28, timezone: 'America/Recife', goals: [datedGoal, undatedGoal] } };
      }
      return { data: {} };
    });

    // Filtered to ?goal=30 (undated goal only) -> empty dated grid notice + Sem prazo (1) + "Ver todas as metas (2)"
    renderWork(<GoalsPage />, '/goals?view=roadmap&goal=30');

    expect(await screen.findByText('Nenhuma meta ou marco com período definido')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Ver todas as metas (2)' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Sem prazo (1)' })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Meta Tornar-se Engenheiro Júnior/i })).not.toBeInTheDocument();

    // Open HeaderSearch and search for something non-matching -> shows Nenhuma meta encontrada
    await userEvent.click(screen.getByRole('button', { name: 'Buscar metas' }));
    await userEvent.type(screen.getByRole('searchbox', { name: 'Buscar metas e marcos' }), 'inexistente');
    expect(await screen.findByText('Nenhuma meta encontrada')).toBeInTheDocument();
  });

  it('renderiza estados carregando (GoalTimelineSkeleton), vazio sem metas e erro com nova tentativa', async () => {
    // Loading state
    vi.mocked(api.get).mockReturnValue(new Promise(() => {}));
    const loadingRender = renderWork(<GoalsPage />, '/goals?view=roadmap');
    expect(screen.getByRole('status', { name: 'Carregando roadmap de metas' })).toBeInTheDocument();
    loadingRender.unmount();

    // Empty state (no goals)
    vi.mocked(api.get).mockResolvedValue({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [] },
    });
    const emptyRender = renderWork(<GoalsPage />, '/goals?view=roadmap');
    expect(await screen.findByText('Crie sua primeira meta')).toBeInTheDocument();
    emptyRender.unmount();

    // Error state + retry
    vi.mocked(api.get).mockRejectedValueOnce(new Error('Falha de rede'));
    vi.mocked(api.get).mockResolvedValueOnce({
      data: { windowDays: 28, timezone: 'America/Recife', goals: [makeGoal()] },
    });
    renderWork(<GoalsPage />, '/goals?view=roadmap');
    const alert = await screen.findByRole('alert');
    expect(alert).toHaveTextContent(/Não foi possível carregar as metas/i);

    await userEvent.click(within(alert).getByRole('button', { name: 'Tentar novamente' }));
    expect(await screen.findByRole('region', { name: 'Roadmap de metas' })).toBeInTheDocument();
  });
});
