import { expect, test } from '@playwright/test';
import type { GoalSummaryResponse, GoalTreeResponse } from '../../src/types/goals';
import { prepareVisualPage } from './fixtures';

const treeResponse: GoalTreeResponse = {
  windowDays: 28,
  timezone: 'America/Recife',
  goals: [
    {
      id: 10,
      title: 'Tornar-se Engenheiro Júnior',
      description: 'Transição planejada para engenharia de software',
      completionCriteria: 'Aprovação em vaga júnior',
      category: 'Carreira',
      icon: 'code',
      startDate: '2026-11-10',
      dueDate: '2027-01-31',
      status: 'ON_DOING',
      position: 0,
      version: 2,
      completedMilestones: 1,
      nonCancelledMilestones: 3,
      consistencyCompleted: 6,
      consistencyExpected: 8,
      consistencyRate: 0.75,
      linkedHabitsCount: 1,
      linkedTasksCount: 3,
      milestones: [
        {
          id: 101,
          goalId: 10,
          title: '01 Fundamentos',
          description: 'Base sólida de SQL e algoritmos',
          completionCriteria: 'Curso concluído',
          startDate: '2026-11-10',
          dueDate: '2026-11-28',
          status: 'CONCLUDED',
          position: 0,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 2,
          nonCancelledTasks: 2,
          linkedHabitsCount: 1,
          linkedTasksCount: 2,
          tasks: [],
          habits: [],
        },
        {
          id: 102,
          goalId: 10,
          title: '02 Conceitos avançados',
          description: 'Modelagem e índices',
          completionCriteria: 'Projeto prático',
          startDate: '2026-11-20',
          dueDate: '2026-12-20',
          status: 'ON_DOING',
          position: 1,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 1,
          nonCancelledTasks: 2,
          linkedHabitsCount: 0,
          linkedTasksCount: 2,
          tasks: [],
          habits: [],
        },
        {
          id: 103,
          goalId: 10,
          title: '03 Revisão atrasada',
          description: null,
          completionCriteria: null,
          startDate: '2026-11-12',
          dueDate: '2026-11-22',
          status: 'PENDING',
          position: 2,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 0,
          nonCancelledTasks: 0,
          linkedHabitsCount: 0,
          linkedTasksCount: 0,
          tasks: [],
          habits: [],
        },
        {
          id: 104,
          goalId: 10,
          title: '04 Portfólio sem prazo',
          description: null,
          completionCriteria: null,
          startDate: null,
          dueDate: null,
          status: 'BACKLOG',
          position: 3,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 0,
          nonCancelledTasks: 0,
          linkedHabitsCount: 0,
          linkedTasksCount: 0,
          tasks: [],
          habits: [],
        },
      ],
      habits: [],
    },
    {
      id: 20,
      title: 'Correr meia maratona',
      description: 'Preparação gradual de 21km',
      completionCriteria: null,
      category: 'Saúde',
      icon: 'dumbbell',
      startDate: '2026-11-01',
      dueDate: '2026-11-20',
      status: 'ON_DOING',
      position: 1,
      version: 1,
      completedMilestones: 0,
      nonCancelledMilestones: 0,
      consistencyCompleted: 0,
      consistencyExpected: 0,
      consistencyRate: null,
      linkedHabitsCount: 0,
      linkedTasksCount: 0,
      milestones: [],
      habits: [],
    },
    {
      id: 30,
      title: 'Escrever livro técnico',
      description: null,
      completionCriteria: null,
      category: 'Escrita',
      icon: 'book',
      startDate: null,
      dueDate: null,
      status: 'PENDING',
      position: 2,
      version: 1,
      completedMilestones: 0,
      nonCancelledMilestones: 0,
      consistencyCompleted: 0,
      consistencyExpected: 0,
      consistencyRate: null,
      linkedHabitsCount: 0,
      linkedTasksCount: 0,
      milestones: [],
      habits: [],
    },
  ],
};

const summaryResponse: GoalSummaryResponse = {
  windowDays: 28,
  attentionDays: 7,
  timezone: 'America/Recife',
  goalId: null,
  weeklyPulse: {
    weekStart: '2026-11-23',
    weekEnd: '2026-11-29',
    habitCompleted: 6,
    habitExpected: 8,
    habitRate: 0.75,
    activeGoals: 3,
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
      dueDate: '2026-11-20',
      missedCount: null,
      lastMissedDate: null,
    },
  ],
};

test('Metas Roadmap renderiza sem overflow horizontal nos temas claro/escuro e desktop/mobile', async ({
  page,
  colorScheme,
}) => {
  const theme = colorScheme === 'dark' ? 'dark' : 'light';
  const unexpected = await prepareVisualPage(page, theme, true);

  await page.route('**/visual-api/goals/user/1/tree**', route => route.fulfill({ json: treeResponse }));
  await page.route('**/visual-api/goals/user/1/summary**', route => route.fulfill({ json: summaryResponse }));

  await page.goto('/goals?view=roadmap');
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));

  const roadmap = page.getByRole('region', { name: 'Roadmap de metas' });
  await expect(roadmap).toBeVisible();
  await expect(roadmap.locator('[data-timeline-today]')).toBeVisible();

  // No page-level horizontal overflow (only the timeline ScrollArea scrolls horizontally)
  const overflow = await page.evaluate(() => ({
    scrollWidth: document.documentElement.scrollWidth,
    clientWidth: document.documentElement.clientWidth,
  }));
  expect(overflow.scrollWidth).toBeLessThanOrEqual(overflow.clientWidth);

  // Scale switcher updates URL (?scale=month / ?scale=quarter)
  await page.getByRole('radio', { name: 'Mês' }).click();
  await expect(page).toHaveURL(/scale=month/);
  await page.getByRole('radio', { name: 'Trimestre' }).click();
  await expect(page).toHaveURL(/scale=quarter/);
  await page.getByRole('radio', { name: 'Semana' }).click();
  await expect(page).not.toHaveURL(/scale=/);

  // Collapsible milestones
  const collapseBtn = page.getByRole('button', { name: 'Recolher marcos de Tornar-se Engenheiro Júnior' });
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
  await collapseBtn.click();
  await expect(
    page.getByRole('button', { name: 'Expandir marcos de Tornar-se Engenheiro Júnior' }),
  ).toHaveAttribute('aria-expanded', 'false');

  // Undated list "Sem prazo (2)" opens GoalDetailSheet
  await expect(page.getByRole('heading', { name: 'Sem prazo (2)' })).toBeVisible();
  const undatedList = page.getByRole('list', { name: 'Metas e marcos sem prazo' });
  await undatedList.getByRole('button', { name: /Escrever livro técnico/i }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Escrever livro técnico');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  expect(unexpected).toEqual([]);
});
