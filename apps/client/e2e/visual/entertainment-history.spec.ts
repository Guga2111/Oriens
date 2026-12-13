import { expect, test, type Page } from '@playwright/test';
import { SUMMARY_NOW, routeEntertainment } from './entertainment-fixtures';
import { routeHistory, type HistoryState } from './entertainment-history-fixtures';
import { prepareVisualPage } from './fixtures';

const PATH = '/entertainment/history';

async function open(page: Page, dark: boolean, state: HistoryState = 'ok') {
  const unexpected = await prepareVisualPage(page, dark ? 'dark' : 'light', true);
  await page.clock.setFixedTime(SUMMARY_NOW);
  await routeEntertainment(page);
  return { unexpected, ...await routeHistory(page, state) };
}

async function capture(page: Page, file: string) {
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load('400 16px Inter');
    await document.fonts.ready;
    const images = [...document.images];
    images.forEach(image => { image.loading = 'eager'; });
    await Promise.all(images.map(image => image.decode().catch(() => undefined)));
    return fonts.some(font => font.family === 'Inter' && font.status === 'loaded');
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(page.viewportSize()!.width);
  await page.mouse.move(-1, -1);
  await expect(page).toHaveScreenshot(`entertainment-history-${file}.png`);
}

test('Diário por dia com filtros e busca', async ({ page, colorScheme }) => {
  const { unexpected } = await open(page, colorScheme === 'dark');
  await page.goto(PATH);
  await expect(page.getByRole('region', { name: 'Domingo, 6 de dezembro de 2026' })).toBeVisible();
  await expect(page.getByText('Assistido pela 2ª vez')).toBeVisible();
  await capture(page, 'diary');

  await page.getByRole('button', { name: /Filtros/ }).click();
  await page.getByRole('radio', { name: 'Últimos 7 dias' }).click();
  // Desktop shows one section at a time; a phone stacks them all.
  const games = page.getByRole('radio', { name: 'Jogos' });
  if (!await games.isVisible()) await page.getByRole('button', { name: /^Tipo/ }).click();
  await games.click();
  await page.keyboard.press('Escape');
  await expect(page.getByRole('region', { name: 'Sábado, 28 de novembro de 2026' })).toHaveCount(0);
  await expect(page.getByText('Sessão de 1 h 30 min no PC')).toBeVisible();
  await expect(page.getByText('Episódio 5')).toHaveCount(0);
  await page.reload();
  await expect(page.getByText('Sessão de 45 min no PC')).toBeVisible();
  await capture(page, 'filtered');
  expect(unexpected).toEqual([]);
});

test('Editar a data e excluir pelo teclado', async ({ page, colorScheme }) => {
  const { mutations } = await open(page, colorScheme === 'dark');
  await page.goto(PATH);
  const remove = page.getByRole('button', { name: 'Excluir registro: Torto Arado, Páginas 24 a 80' });
  await remove.focus();
  await remove.press('Enter');
  const confirm = page.getByRole('alertdialog', { name: 'Excluir este registro?' });
  await expect(confirm).toContainText('Torto Arado: Páginas 24 a 80. O progresso do ciclo é recalculado sem ele.');
  await capture(page, 'remove');
  await confirm.getByRole('button', { name: 'Excluir' }).press('Enter');
  await expect(page.getByText('Registro excluído e progresso recalculado')).toBeVisible();
  await expect(page.getByText('Páginas 24 a 80')).toHaveCount(0);
  expect(mutations[0]).toMatchObject({ method: 'DELETE', id: '11', version: '"4"' });

  const edit = page.getByRole('button', { name: 'Editar data: Hades II, Sessão de 2 h no Nintendo Switch 2' });
  await edit.focus();
  await edit.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Editar data do registro' });
  await expect(dialog.getByLabel('Data')).toHaveValue('2026-11-29');
  await capture(page, 'redate');
  await dialog.getByLabel('Data').fill('2026-12-02');
  await dialog.getByRole('button', { name: 'Salvar' }).press('Enter');
  await expect(page.getByText('Data atualizada e progresso recalculado')).toBeVisible();
  await expect(page.getByRole('region', { name: 'Quarta, 2 de dezembro de 2026' })).toContainText('Sessão de 2 h no Nintendo Switch 2');
  expect(mutations[1]).toMatchObject({ method: 'PATCH', id: '10', version: '"4"', body: { occurredOn: '2026-12-02' } });
});

test('Carregamento, falha com nova tentativa e vazio', async ({ page, colorScheme }) => {
  const { setState } = await open(page, colorScheme === 'dark', 'loading');
  await page.goto(PATH);
  await expect(page.getByRole('status').filter({ hasText: 'Carregando o histórico…' })).toBeAttached();
  await capture(page, 'loading');

  setState('error');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar o histórico');
  await capture(page, 'error');

  setState('empty');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByText('Nenhum registro neste período')).toBeVisible();
  await expect(page.getByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
  await capture(page, 'empty');
});
