import { expect, test, type Page } from "@playwright/test";
import { DISCOVER_ROUTE, routeEntertainmentDiscover } from "./entertainment-discover-fixtures";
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
  await routeEntertainmentDiscover(page);

  await page.goto("/entertainment/search?q=frieren");
  await expect(page.getByRole("region", { name: "Livros" }).getByText("powered by Google")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-search-results.png", searchResultsScreenshot);

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentSearch(page, "partial");
  await routeEntertainmentDiscover(page);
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
    await routeEntertainmentDiscover(page);
    await page.goto(name === "hint" ? "/entertainment/search" : "/entertainment/search?q=frieren");
    await expect(page.getByText(ready)).toBeAttached();
    await waitForRender(page, theme);
    await expect(page.getByRole("main")).toHaveScreenshot(`entertainment-search-${name}.png`);
  }
  expect(unexpected).toEqual([]);
});

async function openDiscover(page: Page, theme: "light" | "dark", mode: Parameters<typeof routeEntertainmentDiscover>[1], route: string) {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentSearch(page);
  await routeEntertainmentDiscover(page, mode);
  await page.goto(route);
  return unexpected;
}

test("Descobrir com os filtros do protótipo e o painel aberto", async ({ page, colorScheme, viewport }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await openDiscover(page, theme, "ok", DISCOVER_ROUTE);
  const results = page.getByRole("region", { name: "Descobrir" });
  await expect(results.getByText("4 filtros ativos, ordem por popularidade")).toBeVisible();
  await expect(results.getByRole("heading", { name: "Ainda Estou Aqui" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-discover-results.png", searchResultsScreenshot);

  await page.getByRole("button", { name: /^Descobrir.*4 filtros ativos$/ }).click();
  const panel = page.getByRole("dialog", { name: "Descobrir" });
  await expect(panel.getByRole("radio", { name: "Filmes" })).toBeChecked();
  if ((viewport?.width ?? 0) >= 1024) await panel.getByRole("button", { name: "Lançamento" }).click();
  await expect(panel.getByRole("radio", { name: "Anos 2020" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-discover-panel.png");
  expect(unexpected).toEqual([]);
});

test("Descobrir carregando, sem resultado, com a fonte fora do ar, sem chave e sem assunto", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  for (const [mode, route, ready, name] of [
    ["slow", DISCOVER_ROUTE, "Carregando resultados…", "loading"],
    ["empty", DISCOVER_ROUTE, "Nada com estes filtros", "empty"],
    ["fail", DISCOVER_ROUTE, "O TMDB não respondeu a tempo.", "error"],
    ["ok", "/entertainment/search?discover=1&dtype=GAME", "A conexão com o IGDB não está configurada.", "unavailable"],
    ["ok", "/entertainment/search?discover=1&dtype=BOOK", "Escolha um assunto", "subject"],
  ] as const) {
    const unexpected = await openDiscover(page, theme, mode, route);
    await expect(page.getByText(ready)).toBeAttached();
    await waitForRender(page, theme);
    await expect(page.getByRole("main")).toHaveScreenshot(`entertainment-discover-${name}.png`);
    expect(unexpected).toEqual([]);
  }
});
