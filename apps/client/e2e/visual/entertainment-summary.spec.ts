import { expect, test, type Page } from "@playwright/test";
import { SUMMARY_NOW, blankSummary, routeEntertainment, routeSummary } from "./entertainment-fixtures";
import { prepareVisualPage } from "./fixtures";

async function waitForRender(page: Page, theme: "light" | "dark") {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load("400 16px Inter");
    await document.fonts.ready;
    const images = [...document.images];
    images.forEach((image) => { image.loading = "eager"; });
    await Promise.all(images.map((image) => image.decode().catch(() => undefined)));
    return fonts.some((font) => font.family === "Inter" && font.status === "loaded");
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await page.mouse.move(-1, -1);
}

/** The shell scrolls inside its panel: grow the viewport by what is hidden so the capture shows the whole Resumo. */
async function showAll(page: Page) {
  const hidden = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("*")]
    .filter((element) => ["auto", "scroll"].includes(getComputedStyle(element).overflowY))
    .map((element) => element.scrollHeight - element.clientHeight)));
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ ...viewport, height: viewport.height + hidden });
}

const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");

async function open(page: Page, theme: "light" | "dark", options: Parameters<typeof routeSummary>[1] = {}) {
  const unexpected = await prepareVisualPage(page, theme, true);
  await page.clock.setFixedTime(SUMMARY_NOW);
  await routeEntertainment(page);
  await routeSummary(page, options);
  return unexpected;
}

test("Resumo do mês e do ano", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await open(page, theme);

  await page.goto("/entertainment");
  await expect(page.getByText("Dezembro de 2026", { exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "Frieren e a Jornada para o Além — 2ª temporada" }).first()).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-summary-month.png");

  await page.getByRole("radio", { name: "Ano" }).click();
  await expect(page).toHaveURL(/periodo=ano/);
  await expect(page.getByText("Nota média 8,1")).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-summary-year.png");
  expect(unexpected).toEqual([]);
});

test("Resumo carregando, vazio e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, { hold: true });
  await page.goto("/entertainment");
  await expect(page.getByRole("status")).toHaveText("Carregando o resumo…");
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-summary-loading.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, theme, { summary: blankSummary });
  await page.reload();
  await expect(page.getByText("Seu Lazer ainda está vazio")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-summary-empty.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, theme, { fail: true });
  await page.reload();
  // The summary retries before it shows the error.
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar o resumo", { timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-summary-error.png");
});
