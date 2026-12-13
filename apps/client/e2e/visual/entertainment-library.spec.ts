import { expect, test, type Page } from "@playwright/test";
import { routeEntertainment, visualLibrary } from "./entertainment-fixtures";
import { prepareVisualPage } from "./fixtures";

async function waitForRender(page: Page, theme: "light" | "dark") {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load("400 16px Inter");
    await document.fonts.ready;
    // Full-page captures include covers below the fold, which load lazily.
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

const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");

test("Minha lista em tabela e em capas", async ({ page, colorScheme }, testInfo) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);

  await page.goto("/entertainment/library");
  await expect(page.getByText("Mostrando 21 de 21 itens, fixados primeiro")).toBeVisible();
  // On a phone the sidebar is a sheet, closed.
  if (!testInfo.project.name.startsWith("mobile")) await expect(page.getByRole("list", { name: "Itens fixados" }).getByRole("link")).toHaveCount(3);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-library-table.png", { fullPage: true });

  await page.getByRole("radio", { name: "Capas" }).click();
  await expect(page).toHaveURL(/view=grid/);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-library-grid.png", { fullPage: true });
  expect(unexpected).toEqual([]);
});

test("Minha lista vazia e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page, { entries: [] });

  await page.goto("/entertainment/library");
  await expect(page.getByText("Nada na sua lista ainda")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-library-empty.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await prepareVisualPage(page, theme, true);
  await routeEntertainment(page, { fail: true });
  await page.reload();
  // The list retries before it shows the error.
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar sua lista", { timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-library-error.png");
  expect(unexpected).toEqual([]);
});

test("aviso com Desfazer depois de fixar", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  const duna = visualLibrary.find((entry) => entry.item.title === "Duna: Parte Dois");
  await page.route("**/visual-api/entertainment/library/*", (route) =>
    route.fulfill({ json: { ...duna, pinnedAt: "2026-11-25T15:00:00Z", version: 2 } }));

  await page.goto("/entertainment/library");
  await page.getByRole("button", { name: "Fixar no topo Duna: Parte Dois" }).filter({ visible: true }).click();
  const notice = page.getByRole("status").filter({ hasText: "Duna: Parte Dois fixado no topo" });
  await expect(notice).toBeVisible();
  await waitForRender(page, theme);
  await notice.hover();
  await expect(notice).toHaveScreenshot("entertainment-undo-toast.png");
  expect(unexpected).toEqual([]);
});
