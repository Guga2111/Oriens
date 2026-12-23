import { expect, test, type Locator, type Page } from "@playwright/test";
import { routeEntertainment } from "./entertainment-fixtures";
import {
  crowdedGame, crowdedRelated, crowdedWatch, dunaRewatched, gameWithoutData, gameWithoutTime, readableBook, rereadBook, routeEntertainmentItem, unsoldBook, visualQuotes, visualRelated, visualWatch,
} from "./entertainment-item-fixtures";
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

/** Scrolls only the page content, leaving `target` `offset` px below its top: scrollIntoView would also move the shell. */
async function scrollContentTo(target: Locator, offset = 0) {
  await target.evaluate((element, offset) => {
    const content = element.closest("[data-page-content]")!;
    content.scrollTop += element.getBoundingClientRect().top - content.getBoundingClientRect().top - offset;
  }, offset);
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
    if (visualWatch[id]) await expect(page.getByRole("heading", { level: 2, name: "Onde assistir" })).toBeVisible();
    if (visualRelated[id]) await expect(page.getByRole("heading", { level: 2, name: "Franquia e trailers" })).toBeVisible();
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

test("ciclos de consumo: comparação, Reassistir e o ciclo novo do zero", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page);

  await page.goto("/entertainment/library/7");
  const cycles = page.getByRole("heading", { level: 2, name: "Ciclos de consumo" });
  await expect(page.getByRole("table", { name: "Ciclos de consumo" }).getByRole("row")).toHaveCount(3);
  await expect(page.getByRole("heading", { level: 2, name: "Onde assistir" })).toBeVisible();
  await scrollContentTo(cycles);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-cycles.png");

  // Reassistir answers the 3rd cycle; from then on the detail is the rewatched one.
  await page.route("**/visual-api/entertainment/library/7/cycles", (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().headers()["if-match"]).toBe('"1"');
    return route.fulfill({ json: dunaRewatched.entry });
  });
  await page.route("**/visual-api/entertainment/library/7", (route) => route.fulfill({ json: dunaRewatched }));
  await page.getByRole("button", { name: "Reassistir" }).first().press("Enter");
  await expect(page.getByText("3º ciclo começou do zero")).toBeVisible();
  await expect(page.getByRole("table", { name: "Ciclos de consumo" }).getByRole("row")).toHaveCount(4);
  await page.getByRole("heading", { level: 2, name: "Duna: Parte Dois" }).evaluate((title) => title.scrollIntoView({ block: "end" }));
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-rewatch.png");

  await scrollContentTo(cycles);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-rewatch-cycles.png");
  expect(unexpected).toEqual([]);
});

test("onde assistir: serviços, nomes longos, teclado, fonte fora do ar e título sem oferta no Brasil", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page);
  const section = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Onde assistir" }) });
  const open = async () => {
    await page.goto("/entertainment/library/7");
    await expect(page.getByRole("heading", { level: 2, name: "Ciclos de consumo" })).toBeVisible();
  };

  await open();
  await expect(page.getByRole("list", { name: "Aluguel" })).toBeVisible();
  await scrollContentTo(section, 200);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-watch.png");
  await page.getByRole("list", { name: "Assinatura" }).getByRole("link").first().focus();
  await expect(section).toHaveScreenshot("entertainment-item-watch-focus.png");

  await routeEntertainmentItem(page, { watch: crowdedWatch });
  await open();
  await expect(page.getByRole("list", { name: "Compra" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(section).toHaveScreenshot("entertainment-item-watch-crowded.png");

  await routeEntertainmentItem(page, { watch: "fail" });
  await open();
  await expect(section.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(section).toHaveScreenshot("entertainment-item-watch-error.png");

  await routeEntertainmentItem(page, { watch: { url: null, offers: [] } });
  const answered = page.waitForResponse("**/library/7/watch-providers");
  await open();
  await answered;
  await expect(section).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("franquia e trailers: franquia, recomendações, teclado, textos longos, vazio e fonte fora do ar", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page);
  const heading = page.getByRole("heading", { level: 2, name: "Franquia e trailers" });
  const section = page.locator("section").filter({ has: heading });
  const open = async (id: number) => {
    await page.goto(`/entertainment/library/${id}`);
    await expect(page.getByRole("heading", { level: 2, name: "Ciclos de consumo" })).toBeVisible();
  };
  const show = async () => {
    await expect(heading).toBeVisible();
    await scrollContentTo(section, 100);
    await waitForRender(page, theme);
  };

  await open(7);
  await show();
  await expect(page).toHaveScreenshot("entertainment-item-related.png");
  await section.getByRole("button", { name: "Adicionar Duna: Messias à lista" }).focus();
  await expect(page.getByRole("tooltip", { name: "Adicionar à lista" })).toBeVisible();
  await page.keyboard.press("Tab");
  await expect(section.getByRole("link", { name: /Trailer oficial 3/ })).toBeFocused();
  await expect(page.getByRole("tooltip")).toHaveCount(0);
  // The section is taller than a phone: every capture is the screen, as an element capture would take the shell over it.
  const trailers = section.getByRole("heading", { level: 3, name: "Trailers" });
  await scrollContentTo(trailers, 100);
  await expect(page).toHaveScreenshot("entertainment-item-related-focus.png");

  await open(3);
  await show();
  await section.getByRole("link", { name: "O Urso" }).focus();
  await expect(page).toHaveScreenshot("entertainment-item-related-series.png");

  await routeEntertainmentItem(page, { related: crowdedRelated });
  await open(5);
  await show();
  await expect(page).toHaveScreenshot("entertainment-item-related-crowded.png");
  await scrollContentTo(trailers, 100);
  await expect(page).toHaveScreenshot("entertainment-item-related-crowded-trailers.png");

  await routeEntertainmentItem(page, { related: "fail" });
  await open(7);
  await expect(section.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await show();
  await expect(section).toHaveScreenshot("entertainment-item-related-error.png");

  await routeEntertainmentItem(page, { related: { works: [], trailers: [] } });
  const answered = page.waitForResponse(/\/library\/7\/related$/);
  await open(7);
  await answered;
  await expect(heading).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("lojas e tempo para zerar: jogo, teclado, listas longas, sem tempo e sem dados", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page);
  const section = page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name: "Lojas e tempo para zerar" }) });
  const open = async (detail?: typeof crowdedGame) => {
    if (detail) await page.route("**/visual-api/entertainment/library/4", (route) => route.fulfill({ json: detail }));
    await page.goto("/entertainment/library/4");
    await expect(page.getByRole("heading", { level: 2, name: "Ciclos de consumo" })).toBeVisible();
  };

  await open();
  await expect(section.getByText("30 h na história, 95 h para 100%")).toBeVisible();
  await scrollContentTo(section, 200);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-stores.png");
  await page.getByRole("list", { name: "Lojas" }).getByRole("link").first().focus();
  await expect(section).toHaveScreenshot("entertainment-item-stores-focus.png");

  await open(crowdedGame);
  await expect(section.getByText("95 h para 100%")).toBeVisible();
  await waitForRender(page, theme);
  await expect(section).toHaveScreenshot("entertainment-item-stores-crowded.png");

  await open(gameWithoutTime);
  await expect(page.getByRole("list", { name: "Lojas" })).toBeVisible();
  await expect(section.getByText("Para zerar", { exact: true })).toHaveCount(0);

  await open(gameWithoutData);
  await expect(section).toHaveCount(0);
  expect(unexpected).toEqual([]);
});

test("onde comprar e citações: livro, teclado, sem venda, texto longo, vazio, erro e diálogos", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeEntertainment(page);
  await routeEntertainmentItem(page);
  const sectionOf = (name: string) => page.locator("section").filter({ has: page.getByRole("heading", { level: 2, name }) });
  const buy = sectionOf("Onde comprar");
  const quotes = sectionOf("Citações e trechos");
  const open = async (detail?: typeof readableBook) => {
    if (detail) await page.route("**/visual-api/entertainment/library/6", (route) => route.fulfill({ json: detail }));
    await page.goto("/entertainment/library/6");
    await expect(page.getByRole("heading", { level: 2, name: "Ciclos de consumo" })).toBeVisible();
  };

  await open();
  await expect(quotes.getByRole("listitem")).toHaveCount(2);
  await scrollContentTo(buy, 200);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-book.png");
  await buy.getByRole("link").first().focus();
  await expect(buy).toHaveScreenshot("entertainment-item-buy-focus.png");

  await quotes.getByRole("button", { name: "Adicionar citação" }).press("Enter");
  await expect(page.getByLabel("Citação ou trecho")).toBeFocused();
  await page.getByRole("button", { name: "Salvar" }).click();
  await expect(page.getByText("Escreva a citação.")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-quote-form.png");

  await open(readableBook);
  await expect(buy.getByRole("list", { name: "Formatos" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(buy).toHaveScreenshot("entertainment-item-buy-reader.png");

  await routeEntertainmentItem(page, { quotes: [] });
  await open(unsoldBook);
  await expect(buy).toHaveCount(0);
  await expect(quotes.getByText("Nenhuma citação guardada.")).toBeVisible();
  await scrollContentTo(sectionOf("No Google Books"), 200);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-book-unsold.png");

  await routeEntertainmentItem(page, { quotes: "fail" });
  await open();
  await expect(quotes.getByRole("button", { name: "Tentar de novo" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(quotes).toHaveScreenshot("entertainment-item-quotes-error.png");

  const long = `${"Um trecho comprido que ocupa várias linhas da coluna. ".repeat(6)}\n\nOutro parágrafo com umapalavracompridademais${"semespaços".repeat(16)}.`;
  await routeEntertainmentItem(page, {
    quotes: [{ ...visualQuotes[0], cycleId: 526, cycleNumber: 2, text: long }, { ...visualQuotes[1], cycleId: 526, cycleNumber: 2 }],
  });
  await open(rereadBook);
  await expect(quotes.getByText("Página 96, 05/12/2026, 2º ciclo")).toBeVisible();
  await waitForRender(page, theme);
  await expect(quotes).toHaveScreenshot("entertainment-item-quotes-long.png");
  await page.getByRole("button", { name: "Descartar 2º ciclo" }).first().press("Enter");
  await expect(page.getByRole("alertdialog").getByText(/As 2 citações guardadas neste ciclo serão apagadas/)).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-item-discard-quotes.png");
  expect(unexpected).toEqual([]);
});
