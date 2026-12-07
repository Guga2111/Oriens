import { expect, test, type Page } from '@playwright/test';
import type { GoalTreeResponse } from '../../src/types/goals';
import type { Habit, HabitDay, HabitOccurrence, HabitsData, HabitState } from '../../src/types/statistics';
import type { DayResponse, WorkTask } from '../../src/types/work';
import { prepareVisualPage } from './fixtures';

const DATE = '2026-11-25';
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

function build14Days(states: HabitState[]): HabitDay[] {
  // Ends on DATE (2026-11-25): 14 days from 2026-11-12 to 2026-11-25
  return states.map((state, index) => {
    const day = 12 + index;
    return {
      date: `2026-11-${String(day).padStart(2, '0')}`,
      state,
    };
  });
}

const goalTree: GoalTreeResponse = {
  windowDays: 28,
  timezone: TIMEZONE,
  goals: [
    {
      id: 10,
      title: 'Tornar-se Engenheiro de Software',
      description: 'Evolução técnica estruturada',
      completionCriteria: null,
      category: 'Carreira',
      icon: 'code',
      startDate: '2026-11-01',
      dueDate: '2027-06-30',
      status: 'ON_DOING',
      position: 0,
      version: 1,
      completedMilestones: 0,
      nonCancelledMilestones: 2,
      consistencyCompleted: 6,
      consistencyExpected: 8,
      consistencyRate: 0.75,
      linkedHabitsCount: 3,
      linkedTasksCount: 0,
      habits: [],
      milestones: [
        {
          id: 101,
          goalId: 10,
          title: 'Fundamentos',
          description: null,
          completionCriteria: null,
          startDate: '2026-11-01',
          dueDate: '2026-12-31',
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
        {
          id: 102,
          goalId: 10,
          title: 'Arquitetura',
          description: null,
          completionCriteria: null,
          startDate: '2027-01-01',
          dueDate: '2027-03-31',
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
    },
  ],
};

const todayTasks: WorkTask[] = [
  {
    id: 201,
    userId: 1,
    title: 'Revisar PR do Oriens',
    description: null,
    projectId: null,
    objectiveId: null,
    columnId: null,
    position: 0,
    plannedDate: DATE,
    startTime: '20:30:00',
    dueDate: null,
    completedAt: null,
    createdAt: '2026-11-25T10:00:00Z',
    priority: 'NONE',
    status: 'PENDING',
    location: null,
    version: 1,
    project: null,
    objective: null,
    column: null,
    labels: [],
  },
  {
    id: 202,
    userId: 1,
    title: 'Pagar condomínio',
    description: null,
    projectId: null,
    objectiveId: null,
    columnId: null,
    position: 1,
    plannedDate: DATE,
    startTime: null,
    dueDate: DATE,
    completedAt: null,
    createdAt: '2026-11-25T10:00:00Z',
    priority: 'HIGH',
    status: 'PENDING',
    location: null,
    version: 1,
    project: null,
    objective: null,
    column: null,
    labels: [],
  },
];

const todayOccurrences: HabitOccurrence[] = [
  {
    habitId: 1,
    name: 'Estudar SQL',
    date: DATE,
    state: 'PENDING',
    startTime: '19:00:00',
    weeklyTarget: null,
    weekDone: null,
    version: 2,
    goal: { id: 10, title: 'Tornar-se Engenheiro de Software' },
    milestone: { id: 101, title: 'Fundamentos' },
  },
  {
    habitId: 2,
    name: 'Ler 10 páginas',
    date: DATE,
    state: 'DONE',
    startTime: null,
    weeklyTarget: null,
    weekDone: null,
    version: 3,
    goal: { id: 10, title: 'Tornar-se Engenheiro de Software' },
    milestone: null,
  },
  {
    habitId: 3,
    name: 'Praticar Java',
    date: DATE,
    state: 'PENDING',
    startTime: null,
    weeklyTarget: 3,
    weekDone: 1,
    version: 1,
    goal: { id: 10, title: 'Tornar-se Engenheiro de Software' },
    milestone: null,
  },
  {
    habitId: 4,
    name: 'Treino de força',
    date: DATE,
    state: 'OPTIONAL',
    startTime: null,
    weeklyTarget: 3,
    weekDone: 3,
    version: 1,
    goal: null,
    milestone: null,
  },
];

const habitsFixture: Habit[] = [
  {
    id: 1,
    name: 'Estudar SQL',
    createdOn: '2026-10-01',
    startDate: '2026-10-01',
    endDate: null,
    archivedOn: null,
    version: 2,
    startTime: '19:00:00',
    schedules: [{ startDate: '2026-10-01', endDate: null, weekdays: [3, 7], weeklyTarget: null, startTime: '19:00:00' }],
    pauses: [],
    days: build14Days(['OFF', 'OFF', 'OFF', 'DONE', 'OFF', 'OFF', 'DONE', 'OFF', 'OFF', 'OFF', 'MISSED', 'OFF', 'OFF', 'PENDING']),
    completed: 6,
    expected: 8,
    previousCompleted: 6,
    previousExpected: 8,
    currentStreak: 3,
    longestStreak: 5,
    goal: { id: 10, title: 'Tornar-se Engenheiro de Software' },
    milestone: { id: 101, title: 'Fundamentos' },
  },
  {
    id: 2,
    name: 'Ler 10 páginas',
    createdOn: '2026-10-01',
    startDate: '2026-10-01',
    endDate: null,
    archivedOn: null,
    version: 3,
    startTime: null,
    schedules: [{ startDate: '2026-10-01', endDate: null, weekdays: [1, 2, 3, 4, 5, 6, 7], weeklyTarget: null, startTime: null }],
    pauses: [],
    days: build14Days(['DONE', 'DONE', 'DONE', 'DONE', 'MISSED', 'DONE', 'DONE', 'DONE', 'DONE', 'DONE', 'DONE', 'MISSED', 'DONE', 'PENDING']),
    completed: 23,
    expected: 28,
    previousCompleted: 24,
    previousExpected: 28,
    currentStreak: 1,
    longestStreak: 11,
    goal: { id: 10, title: 'Tornar-se Engenheiro de Software' },
    milestone: null,
  },
  {
    id: 3,
    name: 'Praticar Java',
    createdOn: '2026-10-01',
    startDate: '2026-10-01',
    endDate: null,
    archivedOn: null,
    version: 1,
    startTime: null,
    schedules: [{ startDate: '2026-10-01', endDate: null, weekdays: [1, 2, 3, 4, 5, 6, 7], weeklyTarget: 3, startTime: null }],
    pauses: [],
    days: build14Days(['OPTIONAL', 'DONE', 'OPTIONAL', 'DONE', 'DONE', 'OPTIONAL', 'DONE', 'OPTIONAL', 'OPTIONAL', 'OPTIONAL', 'MISSED', 'DONE', 'OPTIONAL', 'PENDING']),
    completed: 8,
    expected: 12,
    previousCompleted: 9,
    previousExpected: 12,
    currentStreak: 0,
    longestStreak: 3,
    goal: { id: 10, title: 'Tornar-se Engenheiro de Software' },
    milestone: null,
  },
  {
    id: 4,
    name: 'Treino de força',
    createdOn: '2026-10-01',
    startDate: '2026-10-01',
    endDate: null,
    archivedOn: null,
    version: 1,
    startTime: null,
    schedules: [{ startDate: '2026-10-01', endDate: null, weekdays: [1, 2, 3, 4, 5, 6, 7], weeklyTarget: 3, startTime: null }],
    pauses: [],
    days: build14Days(['OPTIONAL', 'DONE', 'OPTIONAL', 'DONE', 'OPTIONAL', 'DONE', 'OPTIONAL', 'OPTIONAL', 'DONE', 'OPTIONAL', 'DONE', 'OPTIONAL', 'DONE', 'OPTIONAL']),
    completed: 12,
    expected: 12,
    previousCompleted: 12,
    previousExpected: 12,
    currentStreak: 4,
    longestStreak: 4,
    goal: null,
    milestone: null,
  },
];

const habitsSummary: HabitsData = {
  period: {
    startDate: '2026-10-29',
    endDate: DATE,
    previousStartDate: '2026-10-01',
    previousEndDate: '2026-10-28',
    today: DATE,
    timezone: TIMEZONE,
  },
  coverageFrom: '2026-10-01',
  habits: habitsFixture,
  days: [],
  previousDays: [],
  completed: 49,
  expected: 60,
  previousCompleted: 51,
  previousExpected: 60,
};

test('Hoje com hábitos alinhados e marcadores na DayLine', async ({ page, colorScheme }) => {
  const theme = colorScheme === 'dark' ? 'dark' : 'light';
  const unexpected = await prepareVisualPage(page, theme, true);

  const dayPayload: DayResponse = {
    date: DATE,
    timezone: TIMEZONE,
    planned: todayTasks,
    completed: [],
    previousPlans: [],
    deadlineAttention: [],
  };

  await page.route('**/visual-api/task/user/1**', route => route.fulfill({ json: dayPayload }));
  await page.route('**/visual-api/habits/user/1/occurrences**', route => route.fulfill({ json: todayOccurrences }));
  await page.route('**/visual-api/goals/user/1/tree**', route => route.fulfill({ json: goalTree }));

  await page.goto('/tasks');
  await expect(page.getByRole('heading', { level: 1, name: 'Hoje' })).toBeVisible();
  await expect(page.getByText('Estudar SQL', { exact: true })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Revisar PR do Oriens', exact: true })).toBeVisible();
  await expect(
    page.getByRole('list', { name: 'Linha do dia' }).getByRole('button', { name: '19:00, hábito Estudar SQL, pendente' }),
  ).toBeVisible();

  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot('today-with-habits.png');
  expect(unexpected).toEqual([]);
});

test('Hábitos agrupados por propósito, legenda e editor polido', async ({ page, colorScheme }) => {
  const theme = colorScheme === 'dark' ? 'dark' : 'light';
  await page.addInitScript(() => {
    localStorage.setItem('oriens.habits.tour.v1', 'seen');
  });
  const unexpected = await prepareVisualPage(page, theme, true);

  await page.route(
    url => url.pathname === '/visual-api/habits/user/1',
    route => route.fulfill({ json: habitsSummary }),
  );
  await page.route('**/visual-api/goals/user/1/tree**', route => route.fulfill({ json: goalTree }));

  await page.goto('/habits');
  await expect(page.getByRole('heading', { name: 'Ligados a metas (3)' })).toBeVisible();
  await expect(page.getByRole('heading', { name: 'Hábitos independentes (1)' })).toBeVisible();
  await expect(page.getByRole('list', { name: 'Legenda do histórico' })).toBeVisible();

  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot('habits-page.png');

  // Open editor via ⋯ menu on Estudar SQL
  await page.getByRole('button', { name: 'Ações de Estudar SQL' }).click();
  await page.getByRole('menuitem', { name: 'Editar' }).click();
  const dialog = page.getByRole('dialog', { name: 'Editar hábito' });
  await expect(dialog).toBeVisible();
  await expect(dialog.getByText('2 dias/sem.')).toBeVisible();
  await expect(dialog.getByRole('combobox', { name: 'Marco (opcional)' })).toBeVisible();

  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot('habits-editor.png');

  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  expect(unexpected).toEqual([]);
});
