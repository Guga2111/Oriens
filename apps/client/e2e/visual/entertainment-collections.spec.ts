import { expect, test, type Page } from '@playwright/test';
import { SUMMARY_NOW, routeEntertainment } from './entertainment-fixtures';
import { routeCollections, type CollectionsState } from './entertainment-collection-fixtures';
import { prepareVisualPage } from './fixtures';

const PATH = '/entertainment/collections';

async function open(page: Page, dark: boolean, state: CollectionsState = 'ok') {
  const unexpected = await prepareVisualPage(page, dark ? 'dark' : 'light', true);
  await page.clock.setFixedTime(SUMMARY_NOW);
  await routeEntertainment(page);
  return { unexpected, ...await routeCollections(page, state) };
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
  await expect(page).toHaveScreenshot(`entertainment-collections-${file}.png`);
}

const order = (page: Page) => page.getByRole('list', { name: 'Itens da coleção, na ordem' }).getByRole('link');

test('Coleções com mosaico e uma coleção na ordem manual', async ({ page, colorScheme }, testInfo) => {
  const { unexpected, mutations } = await open(page, colorScheme === 'dark');
  await page.goto(PATH);
  const japan = page.getByRole('article').filter({ has: page.getByRole('link', { name: 'Japão' }) });
  await expect(japan).toContainText('7 itens');
  await expect(japan.getByRole('list', { name: 'Tipos na coleção' })).toContainText('FilmesSériesAnimes');
  await expect(page.getByRole('article').filter({ hasText: 'Para ler e ver com a família' })).toContainText('4 itens');
  await capture(page, 'grid');

  await page.getByRole('link', { name: 'Japão' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Japão' })).toBeVisible();
  await expect(order(page)).toHaveText([
    'Frieren e a Jornada para o Além — 1ª temporada', 'Frieren e a Jornada para o Além — 2ª temporada', 'Dias Perfeitos',
    'Your Name.', 'Xógum: A Gloriosa Saga do Japão', 'Chainsaw Man — 2ª temporada', 'One Piece',
  ]);
  await capture(page, 'detail');

  // Space picks the row up, the arrow moves it and Space drops it, as the hint says. A phone has no handle, like the
  // prototype, and moves with Subir and Descer.
  if (testInfo.project.name.startsWith('desktop')) {
    // Each key waits for the live announcement, since the sensor measures the rows before it takes the next one.
    const live = page.getByRole('status');
    await page.getByRole('button', { name: 'Reordenar Dias Perfeitos' }).focus();
    await page.keyboard.press('Space');
    // The pick-up is announced and then, at once, the row over its own place.
    await expect(live.filter({ hasText: /^Dias Perfeitos na posição 3\.$/ })).toBeAttached();
    await page.keyboard.press('ArrowUp');
    await expect(live.filter({ hasText: /^Dias Perfeitos na posição 2\.$/ })).toBeAttached();
    await page.keyboard.press('Space');
    await expect(live.filter({ hasText: 'Dias Perfeitos solto na posição 2.' })).toBeAttached();
  } else {
    await expect(page.getByRole('button', { name: 'Reordenar Dias Perfeitos' })).toBeHidden();
    await page.getByRole('button', { name: 'Subir: Dias Perfeitos' }).press('Enter');
  }
  await expect(order(page).first()).toHaveText('Frieren e a Jornada para o Além — 1ª temporada');
  await expect(order(page).nth(1)).toHaveText('Dias Perfeitos');
  expect(mutations.at(-1)).toMatchObject({ method: 'PUT', path: 'order', version: '"3"', body: { entryIds: [14, 17, 2, 19, 10, 5, 21] } });

  await page.getByRole('button', { name: 'Subir: Dias Perfeitos' }).press('Enter');
  await expect(order(page).first()).toHaveText('Dias Perfeitos');
  expect(mutations.at(-1)).toMatchObject({ method: 'PUT', path: 'order', version: '"4"' });
  expect(unexpected).toEqual([]);
});

test('Nova coleção pelo cabeçalho', async ({ page, colorScheme }) => {
  const { mutations } = await open(page, colorScheme === 'dark');
  await page.goto(PATH);
  await page.getByRole('button', { name: 'Nova coleção' }).click();
  const create = page.getByRole('dialog', { name: 'Nova coleção' });
  await expect(create.getByLabel('Nome')).toHaveAttribute('placeholder', 'Ex.: Clássicos para rever');
  await capture(page, 'create');
  await create.getByLabel('Nome').fill('Clássicos para rever');
  await create.getByRole('button', { name: 'Criar coleção' }).click();
  await expect(page.getByRole('heading', { level: 2, name: 'Clássicos para rever' })).toBeVisible();
  await expect(page.getByText('Nenhum item nesta coleção')).toBeVisible();
  expect(mutations[0]).toMatchObject({ method: 'POST', body: { name: 'Clássicos para rever', description: null } });
});

test('Adicionar pela capa da Minha lista e remover da coleção', async ({ page, colorScheme }) => {
  const { mutations } = await open(page, colorScheme === 'dark');
  await page.goto('/entertainment/library?view=grid');
  // On desktop the poster's actions show on hover or focus, like Favoritar and Fixar no topo.
  await page.getByRole('article').filter({ hasText: 'Ainda Estou Aqui' }).hover();
  await page.getByRole('button', { name: 'Adicionar à coleção: Ainda Estou Aqui' }).click();
  const add = page.getByRole('dialog', { name: 'Adicionar à coleção' });
  await add.getByRole('combobox', { name: 'Coleção' }).click();
  await page.getByRole('option', { name: 'Ficção científica essencial' }).click();
  await capture(page, 'add');
  await add.getByRole('button', { name: 'Adicionar' }).click();
  await expect(page.getByText('Adicionado à coleção Ficção científica essencial')).toBeVisible();
  expect(mutations.at(-1)).toMatchObject({ method: 'POST', path: 'items', body: { entryId: 1 } });

  await page.goto(`${PATH}/2`);
  await expect(order(page)).toHaveText(['Duna: Parte Dois', 'Ruptura', 'Ainda Estou Aqui']);
  await page.getByRole('button', { name: 'Remover da coleção: Ruptura' }).click();
  await expect(order(page)).toHaveText(['Duna: Parte Dois', 'Ainda Estou Aqui']);
  expect(mutations.at(-1)).toMatchObject({ method: 'DELETE', path: 'items/3' });
});

test('Carregamento, falha com nova tentativa e vazio', async ({ page, colorScheme }) => {
  const { setState } = await open(page, colorScheme === 'dark', 'loading');
  await page.goto(PATH);
  await expect(page.getByRole('status').filter({ hasText: 'Carregando coleções…' })).toBeAttached();
  await capture(page, 'loading');

  setState('error');
  await page.reload();
  await expect(page.getByRole('alert')).toContainText('Não foi possível carregar suas coleções');
  await capture(page, 'error');

  setState('empty');
  await page.getByRole('button', { name: 'Tentar de novo' }).click();
  await expect(page.getByText('Nenhuma coleção ainda')).toBeVisible();
  await capture(page, 'empty');
});
