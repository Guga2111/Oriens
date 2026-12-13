import { expect, test, type Page } from '@playwright/test';
import { routeReleases } from './entertainment-release-fixtures';
import { routeEntertainment, SUMMARY_NOW } from './entertainment-fixtures';
import { prepareVisualPage } from './fixtures';

const PATH = '/entertainment/releases';

async function open(page: Page, dark: boolean, state = 'ok') {
  const theme = dark ? 'dark' : 'light';
  const unexpected = await prepareVisualPage(page, theme, true);
  await page.clock.setFixedTime(SUMMARY_NOW);
  await routeEntertainment(page);
  return { unexpected, ...await routeReleases(page, state) };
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
  await expect(page).toHaveScreenshot(`entertainment-releases-${file}.png`);
}

test('Calendário e agenda em alta e da conta', async ({ page, colorScheme }) => {
  const { unexpected } = await open(page, colorScheme === 'dark');
  await page.goto(PATH);
  await expect(page.getByRole('table', { name: 'Calendário de lançamentos' })).toBeVisible();
  await capture(page, 'calendar');

  await page.getByRole('radio', { name: 'Agenda' }).click();
  await expect(page.getByText('8 lançamentos no mês, 2 na sua lista')).toBeVisible();
  await capture(page, 'agenda');

  await page.getByRole('radio', { name: 'Minha lista' }).click();
  await expect(page.getByText('Episódio 9')).toBeVisible();
  await capture(page, 'mine');

  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.getByRole('button', { name: 'Próximo mês' }).click();
  await page.getByRole('button', { name: /^Tipo:/ }).press('Enter');
  await page.getByRole('menuitemradio', { name: 'Livros' }).press('Enter');
  await expect(page.getByRole('heading', { name: 'Fevereiro de 2027' })).toBeVisible();
  await expect(page.getByRole('img', { name: /O Senhor dos Anéis.*sem capa/ })).toBeVisible();
  await page.reload();
  await expect(page.getByRole('radio', { name: 'Minha lista' })).toBeChecked();
  await expect(page.getByRole('radio', { name: 'Agenda' })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Tipo: Livros' })).toBeVisible();
  await expect(page.getByText('Lançamento da edição')).toBeVisible();
  await capture(page, 'book');
  await page.getByRole('radio', { name: 'Em alta' }).click();
  await expect(page.getByRole('heading', { name: 'Fevereiro de 2027' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Tipo: Todos os tipos' })).toBeVisible();
  expect(unexpected).toEqual([]);
});

test('Carregamento e erros com nova tentativa', async ({ page, colorScheme }) => {
  const { setState } = await open(page, colorScheme === 'dark', 'loading');
  await page.goto(PATH);
  await expect(page.getByRole('status')).toHaveText('Carregando lançamentos…');
  await capture(page, 'loading');

  setState('error');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar os lançamentos');
  await capture(page, 'error');

  setState('partial');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('alert')).toContainText('Jogos indisponíveis no momento');
  await expect(page.getByRole('button', { name: /^Zootopia 2,/ })).toBeVisible();
  await expect(page.getByRole('button', { name: /^Grand Theft Auto VI,/ })).toHaveCount(0);
  await capture(page, 'partial');

  setState('empty');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByRole('link', { name: 'Buscar títulos' })).toHaveAttribute('href', '/entertainment/search');
  await capture(page, 'empty');
});

test('Adicionar e remover diretamente pelo cartão com teclado', async ({ page, colorScheme }) => {
  const { mutations } = await open(page, colorScheme === 'dark');
  await page.goto(PATH);
  const movie = page.getByRole('button', { name: /^Zootopia 2,/ });
  await movie.press('Enter');
  await expect(page.getByRole('dialog', { name: 'Zootopia 2' })).toBeVisible();
  await page.getByRole('button', { name: 'Adicionar Zootopia 2 à lista' }).press('Enter');
  await expect(page.getByRole('link', { name: 'Ver item' })).toHaveAttribute('href', '/entertainment/library/1000');
  expect(mutations.key).toMatch(/^[0-9a-f-]{36}$/i);
  await page.getByRole('button', { name: 'Remover Zootopia 2 da lista' }).press('Enter');
  const confirm = page.getByRole('alertdialog');
  await expect(confirm).toContainText('Remover da lista?');
  await confirm.getByRole('button', { name: 'Remover da lista' }).press('Enter');
  await expect(page.getByRole('button', { name: 'Adicionar Zootopia 2 à lista' })).toBeVisible();
  expect(mutations.version).toBe('"4"');
  await page.keyboard.press('Escape');
  await expect(movie).toBeFocused();
});
