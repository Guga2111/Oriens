import { expect, test, type Page } from '@playwright/test';
import type { DayResponse } from '../../src/types/work';
import { prepareVisualPage } from './fixtures';
import { DATE, TIMEZONE, goalTree, todayTasks, todayOccurrences, habitsSummary } from './today-habits-fixtures';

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
