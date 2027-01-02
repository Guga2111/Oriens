import { expect, test, type Page } from "@playwright/test";
import { routeEvolution } from "./evolution-fixtures";
import { prepareVisualPage, showAll, skipTimersUntil } from "./fixtures";

type Theme = "light" | "dark";
const themeOf = (colorScheme: string | null | undefined): Theme => (colorScheme === "dark" ? "dark" : "light");
const isMobile = (page: Page) => page.viewportSize()!.width < 640;
const chartDay = (page: Page) => page.getByRole("slider", { name: /^Dia mostrado/ });

/** Theme, font, pictures and no sideways scroll. */
async function waitForRender(page: Page, theme: Theme) {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load("400 16px Inter");
    await document.fonts.ready;
    return fonts.some((font) => font.family === "Inter" && font.status === "loaded");
  })).toBe(true);
  await expect.poll(() => page.evaluate(() => [...document.images].every((image) => image.complete || image.loading === "lazy"))).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(await page.evaluate(() => document.documentElement.clientWidth));
  await page.mouse.move(-1, -1);
}
async function open(page: Page, theme: Theme, routes: Parameters<typeof routeEvolution>[1] = {}, path = "/health/evolution") {
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEvolution(page, routes);
  await page.goto(path);
  return unexpected;
}
/** The same page again, with other answers and the size it had at first. */
async function reopen(page: Page, theme: Theme, size: { width: number; height: number }, ...rest: [Parameters<typeof routeEvolution>[1], string?]) {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.setViewportSize(size);
  return open(page, theme, ...rest);
}

test("Evolução com um mês de registros, e o ano no gráfico", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const size = page.viewportSize()!;
  const unexpected = await open(page, theme);
  await expect(chartDay(page)).toBeVisible();
  if (!isMobile(page)) {
    await expect(page.getByRole("grid", { name: /^Dias com treino/ })).toBeVisible();
    await expect(page.getByText("25 dez (hoje)")).toBeVisible();
  }
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("health-evolution.png");

  if (isMobile(page)) {
    for (const [tab, name, last] of [["Carga", "load", "Treino com recorde"], ["Ritmo", "rhythm", "do dia de maior volume"], ["Pesagens", "weights", "25 dez (hoje)"]]) {
      await page.setViewportSize(size);
      await page.getByRole("tab", { name: tab }).click();
      const panel = page.getByRole("tabpanel", { name: tab });
      await expect(panel.getByText(last)).toBeVisible();
      await showAll(page);
      await waitForRender(page, theme);
      await expect(panel).toHaveScreenshot(`health-evolution-${name}.png`);
    }
  }
  await page.getByRole("radio", { name: "1a" }).click();
  await expect(chartDay(page)).toHaveAttribute("aria-valuemax", "364");
  await chartDay(page).press("End");
  for (let day = 0; day < 9; day++) await chartDay(page).press("ArrowLeft");
  await waitForRender(page, theme);
  await expect(chartDay(page)).toHaveScreenshot("health-evolution-year.png");
  expect(unexpected).toEqual([]);
});

test("Evolução sem registros, carregando e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const size = page.viewportSize()!;
  await open(page, theme, { blank: true });
  await expect(page.getByText("Nada registrado neste período")).toBeVisible();
  if (!isMobile(page)) await expect(page.getByText("Nenhum treino nas últimas 52 semanas")).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-evolution-empty.png");

  await reopen(page, theme, size, { hold: true });
  await expect(page.getByText("Carregando a evolução…")).toBeAttached();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-evolution-loading.png");

  await reopen(page, theme, size, { fail: true });
  await skipTimersUntil(page, page.getByText("Não foi possível carregar a evolução"));
  if (!isMobile(page)) await skipTimersUntil(page, page.getByText("Não foi possível carregar as pesagens."));
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-evolution-error.png");
});

test("Corrigir pesagem e editar metas", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await open(page, theme);
  if (isMobile(page)) await page.getByRole("tab", { name: "Pesagens" }).click();
  await page.getByRole("button", { name: "Corrigir pesagem de 24 dez" }).click();
  const weighing = page.getByRole("dialog", { name: "Corrigir pesagem" });
  await expect(weighing.getByText("80,20 kg")).toBeVisible();
  await waitForRender(page, theme);
  await expect(weighing).toHaveScreenshot("health-evolution-edit-weight.png");
  await weighing.getByRole("button", { name: "Cancelar" }).click();
  await expect(weighing).toBeHidden();

  const editGoals = page.getByRole("button", { name: "Editar metas" });
  // The drawer leaves a line of the page in sight, and how far the first click scrolled depends on what had loaded by then.
  if (isMobile(page)) {
    await editGoals.evaluate((button) => {
      const content = button.closest("[data-page-content]")!;
      content.scrollTop += button.getBoundingClientRect().top - content.getBoundingClientRect().top - 540;
    });
  }
  await editGoals.click();
  const goals = page.getByRole("dialog");
  await expect(goals.getByText("Perfil e metas · 1 de 4")).toBeVisible();
  await waitForRender(page, theme);
  await expect(goals).toHaveScreenshot("health-evolution-goals.png");
  expect(unexpected).toEqual([]);
});
