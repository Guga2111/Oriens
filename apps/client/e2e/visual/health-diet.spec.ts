import { expect, test, type Page } from "@playwright/test";
import { blankDiet, routeDiet } from "./diet-fixtures";
import { prepareVisualPage, showAll } from "./fixtures";

type Theme = "light" | "dark";
type Routes = Parameters<typeof routeDiet>[1];
const themeOf = (colorScheme: string | null | undefined): Theme => (colorScheme === "dark" ? "dark" : "light");

/** Theme, font and no sideways scroll. */
async function waitForRender(page: Page, theme: Theme) {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load("400 16px Inter");
    await document.fonts.ready;
    return fonts.some((font) => font.family === "Inter" && font.status === "loaded");
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
  await page.mouse.move(-1, -1);
}

async function open(page: Page, theme: Theme, routes: Routes = {}, path = "/health/nutrition") {
  const unexpected = await prepareVisualPage(page, theme, true);
  const network = await routeDiet(page, routes);
  await page.goto(path);
  return { unexpected, network };
}
/** The same page again, with other answers and the size it had at first. */
async function reopen(page: Page, theme: Theme, size: { width: number; height: number }, routes: Routes, path?: string) {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.setViewportSize(size);
  return open(page, theme, routes, path);
}
const summary = (page: Page) => page.getByRole("region", { name: "Resumo nutricional do dia" });

test("Dia com o cardápio, refeição aberta e uma marcação que não foi salva", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const { unexpected, network } = await open(page, theme);
  await expect(page.getByText("2 de 4 marcadas")).toBeVisible();
  await page.getByRole("region", { name: "Almoço" }).getByRole("button", { expanded: false }).click();
  await expect(page.getByRole("button", { name: "Não comi" })).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("diet-day.png");

  network.drop = true;
  await page.getByRole("button", { name: "Comi: Lanche" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "A resposta de Lanche não foi salva." })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("diet-day-unsaved.png");
  expect(unexpected).toEqual([]);
});

test("Dia acima da meta, sem cardápio, carregando e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const size = page.viewportSize()!;
  await open(page, theme, {}, "/health/nutrition?date=2026-12-24");
  await expect(summary(page).getByText("kcal acima")).toBeVisible();
  await waitForRender(page, theme);
  await expect(summary(page)).toHaveScreenshot("diet-summary-above.png");

  await reopen(page, theme, size, blankDiet());
  await expect(page.getByText("Nenhum cardápio ainda")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("diet-empty.png");

  await reopen(page, theme, size, { hold: true });
  await expect(page.getByText("Carregando o dia…")).toBeAttached();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("diet-loading.png");

  await reopen(page, theme, size, { fail: true });
  await expect(page.getByText("Não foi possível carregar o dia")).toBeVisible({ timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("diet-error.png");
});

test("Adicionar: recentes, busca parcial, porção, lançamento rápido e cadastro", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, { partial: true });
  await page.getByRole("button", { name: "Adicionar alimento" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Adicionar em Ceia" });
  await dialog.getByRole("button", { name: /^Adicionar .* de Tapioca/ }).click();
  await expect(dialog.getByText("1 item · 339 kcal")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("diet-add.png");

  await dialog.getByRole("searchbox").fill("leite");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText(/O Open Food Facts não respondeu/)).toBeVisible();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("diet-add-partial.png");
  await dialog.getByText("Leite desnatado").click();
  await dialog.getByRole("button", { name: "1,5×" }).click();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("diet-add-portion.png");

  await dialog.getByRole("button", { name: "Voltar" }).click();
  await dialog.getByRole("searchbox").fill("moqueca");
  await page.keyboard.press("Enter");
  await expect(dialog.getByText("Nenhum alimento para “moqueca”")).toBeVisible();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("diet-add-none.png");
  await dialog.getByRole("button", { name: "Lançar rápido" }).click();
  await dialog.getByRole("button", { name: "Salvar em Ceia" }).click();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("diet-add-quick.png");
  await dialog.getByRole("tab", { name: "Criar" }).click();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("diet-add-create.png");
  await dialog.getByRole("tab", { name: "Refeições" }).click();
  await expect(dialog.getByText("PF Clássico")).toBeVisible();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("diet-add-meals.png");
});

test("Ajuste de um item, cardápios, editor e refeição salva", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme);
  await page.getByRole("region", { name: "Almoço" }).getByRole("button", { expanded: false }).click();
  await page.getByRole("button", { name: /^Ajustar ou trocar Peito de frango/ }).click();
  await expect(page.getByRole("dialog", { name: "Peito de frango grelhado" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("diet-item.png");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Cardápios", exact: true }).click();
  await expect(page.getByRole("dialog", { name: "Cardápios" }).getByText("Dia de treino")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("diet-plans.png");
  await page.getByRole("button", { name: /^Editar Descanso/ }).click();
  const editor = page.getByRole("dialog", { name: "Editar cardápio" });
  await editor.getByRole("button", { name: "Sex" }).click();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("diet-plan-editor.png");
  await editor.getByRole("button", { name: "Sex" }).click();
  await editor.getByRole("button", { name: "Cancelar" }).click();
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Adicionar alimento" }).first().click();
  await page.getByRole("tab", { name: "Refeições" }).click();
  await page.getByRole("button", { name: "Editar PF Clássico" }).click();
  await expect(page.getByRole("dialog", { name: "Editar refeição" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("diet-saved-meal.png");
});
