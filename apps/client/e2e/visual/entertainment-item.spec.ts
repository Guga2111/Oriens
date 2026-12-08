import { expect, test, type Page } from "@playwright/test";
import { routeEntertainment } from "./entertainment-fixtures";
import { routeEntertainmentItem } from "./entertainment-item-fixtures";
import { prepareVisualPage } from "./fixtures";

async function waitForRender(page: Page, theme: "light" | "dark") {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load("400 16px Inter");
    await document.fonts.ready;
    await Promise.all([...document.images].map((image) => image.decode().catch(() => undefined)));
    return fonts.some((font) => font.family === "Inter" && font.status === "loaded");
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await page.mouse.move(-1, -1);
}

const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");

const pages = [
  { id: 3, title: "Ruptura", ready: "13/19 episódios" },
  { id: 5, title: "Chainsaw Man — 2ª temporada", ready: "Aguardando lançamento" },
  { id: 4, title: "Hades II", ready: "Jogadas no ciclo atual" },
  { id: 6, title: "Torto Arado", ready: "Página 112 de 264" },
  { id: 7, title: "Duna: Parte Dois", ready: "Assistido em" },
];

for (const { id, title, ready } of pages) {
  test(`página do item ${title}`, async ({ page, colorScheme }) => {
    const theme = themeOf(colorScheme);
    const unexpected = await prepareVisualPage(page, theme, true);
    await routeEntertainment(page);
    await routeEntertainmentItem(page);

    await page.goto(`/entertainment/library/${id}`);
    await expect(page.getByRole("heading", { level: 2, name: title })).toBeVisible();
    await expect(page.getByText(ready).first()).toBeVisible();
    await waitForRender(page, theme);
    // The shell scrolls inside main: the capture is the first screen, as the prototype shows it.
    await expect(page).toHaveScreenshot(`entertainment-item-${id}.png`);
    expect(unexpected).toEqual([]);
  });
}

test("página do item com a fonte fora do ar, carregando e não encontrada", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page, { guide: "fail" });

  await page.goto("/entertainment/library/3");
  await expect(page.getByText("Dados da fonte desatualizados")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-item-source-error.png");

  await page.goto("/entertainment/library/999");
  await expect(page.getByText("Item não encontrado")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-item-not-found.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page, { detail: "slow" });
  await page.goto("/entertainment/library/3");
  await expect(page.getByRole("status").filter({ hasText: "Carregando o item…" })).toBeAttached();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("entertainment-item-loading.png");
  expect(unexpected).toEqual([]);
});
