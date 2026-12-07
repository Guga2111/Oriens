import { expect, test, type Page } from '@playwright/test';
import type { GoalSummaryResponse, GoalTreeResponse } from '../../src/types/goals';
import { prepareVisualPage } from './fixtures';

const TIMEZONE = 'America/Recife';

async function waitForRender(page: Page, theme: 'light' | 'dark') {
  await expect(page.locator('html')).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(
    await page.evaluate(async () => {
      const fonts = await document.fonts.load('400 16px Inter');
      await document.fonts.ready;
      return fonts.some(font => font.family === 'Inter' && font.status === 'loaded');
    }),
  ).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await page.mouse.move(-1, -1);
}

const treeResponse: GoalTreeResponse = {
  windowDays: 28,
  timezone: TIMEZONE,
  goals: [
    {
      id: 10,
      title: 'Tornar-se Engenheiro de Software Júnior',
      description: 'Consolidar fundamentos de backend, bancos de dados e projetos práticos até a primeira vaga.',
      completionCriteria: 'Aprovação em vaga júnior de engenharia de software',
      category: 'Carreira & Tecnologia',
      icon: 'code',
      startDate: '2026-09-01',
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
      milestones: [
        {
          id: 101,
          goalId: 10,
          title: '01 Fundamentos',
          description: 'Base sólida de SQL e algoritmos',
          completionCriteria: 'Curso concluído',
          startDate: '2026-09-01',
          dueDate: '2026-11-18',
          status: 'CONCLUDED',
          position: 0,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 2,
          nonCancelledTasks: 2,
          linkedHabitsCount: 0,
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
              version: 1,
            },
            {
              id: 502,
              title: 'Resolver exercícios de modelagem',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
          ],
          habits: [],
        },
        {
          id: 102,
          goalId: 10,
          title: '02 Conceitos avançados',
          description: null,
          completionCriteria: 'Projeto prático com testes',
          startDate: '2026-11-19',
          dueDate: '2027-02-28',
          status: 'ON_DOING',
          position: 1,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 2,
          nonCancelledTasks: 3,
          linkedHabitsCount: 1,
          linkedTasksCount: 3,
          tasks: [
            {
              id: 503,
              title: 'Estudar idempotência',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
            {
              id: 504,
              title: 'Estudar transações',
              status: 'CONCLUDED',
              priority: 'MEDIUM',
              plannedDate: null,
              dueDate: null,
              projectId: null,
              version: 1,
            },
            {
              id: 505,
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
              name: 'Praticar Java',
              goalId: 10,
              milestoneId: 102,
              startTime: null,
              weekdays: [1, 2, 3, 4, 5, 6, 7],
              weeklyTarget: 3,
              archivedOn: null,
              version: 1,
              completed: 2,
              expected: 3,
              currentStreak: 0,
              longestStreak: 3,
            },
          ],
        },
        {
          id: 103,
          goalId: 10,
          title: '03 Projetos',
          description: null,
          completionCriteria: null,
          startDate: '2027-03-01',
          dueDate: '2027-06-30',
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
          completed: 23,
          expected: 28,
          currentStreak: 1,
          longestStreak: 11,
        },
      ],
    },
    {
      id: 20,
      title: 'Concluir certificação AWS Cloud Practitioner',
      description: 'Completar simulados oficiais acima de 80% e realizar o exame CLF-C02.',
      completionCriteria: null,
      category: 'Certificações',
      icon: 'cloud',
      startDate: '2026-10-15',
      dueDate: '2026-11-23',
      status: 'ON_DOING',
      position: 1,
      version: 1,
      completedMilestones: 0,
      nonCancelledMilestones: 2,
      consistencyCompleted: 0,
      consistencyExpected: 0,
      consistencyRate: null,
      linkedHabitsCount: 0,
      linkedTasksCount: 0,
      milestones: [
        {
          id: 201,
          goalId: 20,
          title: 'Simulados',
          description: null,
          completionCriteria: null,
          startDate: '2026-10-15',
          dueDate: '2026-11-18',
          status: 'ON_DOING',
          position: 0,
          version: 1,
          outOfGoalRange: false,
          completedTasks: 1,
          nonCancelledTasks: 3,
          linkedHabitsCount: 0,
          linkedTasksCount: 3,
          tasks: [],
          habits: [],
        },
        {
          id: 202,
          goalId: 20,
          title: 'Prova',
          description: null,
          completionCriteria: null,
          startDate: '2026-11-19',
          dueDate: '2026-11-23',
          status: 'PENDING',
          position: 1,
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
      id: 30,
      title: 'Dominar SQL',
      description: 'Aprofundar modelagem relacional, índices, planos de execução e queries analíticas.',
      completionCriteria: null,
      category: 'Estudos',
      icon: 'database',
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
    {
      id: 40,
      title: 'Dominar Docker',
      description: 'Containers e compose prontos para produção.',
      completionCriteria: null,
      category: 'DevOps',
      icon: 'award',
      startDate: '2026-10-01',
      dueDate: '2026-11-15',
      status: 'CONCLUDED',
      position: 3,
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
  timezone: TIMEZONE,
  goalId: null,
  weeklyPulse: {
    weekStart: '2026-11-23',
    weekEnd: '2026-11-29',
    habitCompleted: 9,
    habitExpected: 15,
    habitRate: 0.6,
    activeGoals: 3,
    inProgressMilestones: 2,
    concludedMilestones: 1,
  },
  consistency: [
    {
      goalId: 10,
      title: 'Tornar-se Engenheiro de Software Júnior',
      icon: 'code',
      category: 'Carreira & Tecnologia',
      completed: 6,
      expected: 8,
      rate: 0.75,
    },
    {
      goalId: 20,
      title: 'Concluir certificação AWS Cloud Practitioner',
      icon: 'cloud',
      category: 'Certificações',
      completed: 0,
      expected: 0,
      rate: null,
    },
    {
      goalId: 30,
      title: 'Dominar SQL',
      icon: 'database',
      category: 'Estudos',
      completed: 0,
      expected: 0,
      rate: null,
    },
  ],
  attention: [
    {
      kind: 'GOAL_OVERDUE',
      goalId: 20,
      goalTitle: 'Concluir certificação AWS Cloud Practitioner',
      milestoneId: null,
      milestoneTitle: null,
      habitId: null,
      habitName: null,
      dueDate: '2026-11-23',
      missedCount: null,
      lastMissedDate: null,
    },
    {
      kind: 'MILESTONE_OVERDUE',
      goalId: 20,
      goalTitle: 'Concluir certificação AWS Cloud Practitioner',
      milestoneId: 201,
      milestoneTitle: 'Simulados',
      habitId: null,
      habitName: null,
      dueDate: '2026-11-18',
      missedCount: null,
      lastMissedDate: null,
    },
    {
      kind: 'HABIT_MISSED',
      goalId: 10,
      goalTitle: 'Tornar-se Engenheiro de Software Júnior',
      milestoneId: null,
      milestoneTitle: null,
      habitId: 802,
      habitName: 'Ler 10 páginas',
      dueDate: null,
      missedCount: 2,
      lastMissedDate: '2026-11-24',
    },
  ],
};

test('Metas Resumo Editorial renderiza alinhado ao protótipo (claro/escuro e desktop/mobile)', async ({
  page,
  colorScheme,
}) => {
  const theme = colorScheme === 'dark' ? 'dark' : 'light';
  const unexpected = await prepareVisualPage(page, theme, true);

  await page.route('**/visual-api/goals/user/1/tree**', route => route.fulfill({ json: treeResponse }));
  await page.route('**/visual-api/goals/user/1/summary**', route => route.fulfill({ json: summaryResponse }));

  await page.goto('/goals?view=summary');
  await expect(page.getByRole('heading', { name: 'Metas em foco' })).toBeVisible();
  await expect(page.getByText('3 ativas · 1 concluída')).toBeVisible();
  await expect(page.getByText('Pulso da semana')).toBeVisible();
  await expect(page.getByText('Precisa de atenção')).toBeVisible();

  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot('goals-summary.png');
  expect(unexpected).toEqual([]);
});

test('Metas Checklist e GoalDetailSheet renderizam alinhados ao protótipo (claro/escuro e desktop/mobile)', async ({
  page,
  colorScheme,
}) => {
  const theme = colorScheme === 'dark' ? 'dark' : 'light';
  const unexpected = await prepareVisualPage(page, theme, true);

  await page.route('**/visual-api/goals/user/1/tree**', route => route.fulfill({ json: treeResponse }));
  await page.route('**/visual-api/goals/user/1/summary**', route => route.fulfill({ json: summaryResponse }));

  await page.goto('/goals?view=checklist');
  await expect(page.getByText('Marcos (3)')).toBeVisible();
  await expect(page.getByText('Praticar locks no PostgreSQL')).toBeVisible();
  await expect(page.getByText('Ler 10 páginas')).toBeVisible();

  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot('goals-checklist.png');

  // Clicking the goal title opens GoalDetailSheet directly
  await page
    .getByRole('button', { name: 'Abrir detalhes da meta Tornar-se Engenheiro de Software Júnior' })
    .click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(sheet.getByText('Hábitos ligados (2)')).toBeVisible();

  await waitForRender(page, theme);
  await expect(sheet).toHaveScreenshot('goals-sheet.png');

  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();
  expect(unexpected).toEqual([]);
});

test('Metas Roadmap full-bleed renderiza alinhado ao protótipo nos temas claro/escuro e desktop/mobile', async ({
  page,
  colorScheme,
}) => {
  const theme = colorScheme === 'dark' ? 'dark' : 'light';
  const unexpected = await prepareVisualPage(page, theme, true);

  await page.route('**/visual-api/goals/user/1/tree**', route => route.fulfill({ json: treeResponse }));
  await page.route('**/visual-api/goals/user/1/summary**', route => route.fulfill({ json: summaryResponse }));

  await page.goto('/goals?view=roadmap');
  const roadmap = page.getByRole('region', { name: 'Roadmap de metas' });
  await expect(roadmap).toBeVisible();
  await expect(roadmap).toHaveAttribute('data-fill-page');
  await expect(roadmap.locator('[data-timeline-today]')).toBeVisible();
  await expect(page.getByRole('radio', { name: 'Mês' })).toHaveAttribute('aria-checked', 'true');

  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot('goals-roadmap.png');

  // Scale switcher updates URL (?scale=week / ?scale=quarter / default month deletes ?scale)
  await page.getByRole('radio', { name: 'Semana' }).click();
  await expect(page).toHaveURL(/scale=week/);
  await page.getByRole('radio', { name: 'Trimestre' }).click();
  await expect(page).toHaveURL(/scale=quarter/);
  await page.getByRole('radio', { name: 'Mês' }).click();
  await expect(page).not.toHaveURL(/scale=/);

  // Collapsible milestones
  const collapseBtn = page.getByRole('button', {
    name: 'Recolher marcos de Tornar-se Engenheiro de Software Júnior',
  });
  await expect(collapseBtn).toHaveAttribute('aria-expanded', 'true');
  await collapseBtn.click();
  await expect(
    page.getByRole('button', { name: 'Expandir marcos de Tornar-se Engenheiro de Software Júnior' }),
  ).toHaveAttribute('aria-expanded', 'false');

  // Integrated undated list "Sem prazo (1)" opens GoalDetailSheet
  await expect(roadmap.getByRole('heading', { name: 'Sem prazo (1)' })).toBeVisible();
  const undatedList = roadmap.getByRole('list', { name: 'Metas e marcos sem prazo' });
  await undatedList.getByRole('button', { name: /Dominar SQL/i }).click();
  const sheet = page.getByRole('dialog');
  await expect(sheet).toBeVisible();
  await expect(sheet).toContainText('Dominar SQL');
  await page.keyboard.press('Escape');
  await expect(sheet).toBeHidden();

  expect(unexpected).toEqual([]);
});
