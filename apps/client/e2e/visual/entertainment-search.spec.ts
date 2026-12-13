import { expect, test, type Page } from "@playwright/test";
import { routeEntertainment } from "./entertainment-fixtures";
import { routeEntertainmentSearch } from "./entertainment-search-fixtures";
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

const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");

// Chromium can rasterize two edge pixels of the anime icon differently on linux/amd64.
const searchResultsScreenshot = { fullPage: true, maxDiffPixels: 2 };

test("Buscar com resultados e com uma fonte fora do ar", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentSearch(page);

  await page.goto("/entertainment/search?q=frieren");
  await expect(page.getByRole("region", { name: "Livros" }).getByText("powered by Google")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-search-results.png", searchResultsScreenshot);

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentSearch(page, "partial");
  await page.reload();
  await expect(page.getByRole("region", { name: "Jogos" }).getByRole("alert")).toContainText("Jogos indisponíveis no momento.");
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-search-partial.png", searchResultsScreenshot);
  expect(unexpected).toEqual([]);
});

test("Buscar sem termo, carregando, sem resultado e com erro", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);

  for (const [mode, ready, name] of [
    ["ok", "Digite pelo menos 2 caracteres", "hint"],
    ["slow", "Carregando resultados…", "loading"],
    ["empty", "Nada encontrado para “frieren”", "empty"],
    ["fail", "Não foi possível carregar a busca", "error"],
  ] as const) {
    await page.unrouteAll({ behavior: "ignoreErrors" });
    await prepareVisualPage(page, theme, true);
    await routeEntertainment(page);
    await routeEntertainmentSearch(page, mode);
    await page.goto(name === "hint" ? "/entertainment/search" : "/entertainment/search?q=frieren");
    await expect(page.getByText(ready)).toBeAttached();
    await waitForRender(page, theme);
    await expect(page.getByRole("main")).toHaveScreenshot(`entertainment-search-${name}.png`);
  }
  expect(unexpected).toEqual([]);
});
