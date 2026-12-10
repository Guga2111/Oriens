import { expect, test, type Page } from "@playwright/test";
import { SUMMARY_NOW, routeEntertainment, routePick, routeSummary } from "./entertainment-fixtures";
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
  await page.mouse.move(-1, -1);
}

// The dialog refetches its counts on every choice; under linux/amd64 emulation that takes longer than the default.
test.setTimeout(120_000);

const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");

async function open(page: Page, theme: "light" | "dark", options: Parameters<typeof routePick>[1] = {}) {
  const unexpected = await prepareVisualPage(page, theme, true);
  await page.clock.setFixedTime(SUMMARY_NOW);
  await routeEntertainment(page);
  await routeSummary(page);
  await routePick(page, options);
  await page.goto("/entertainment");
  await page.getByRole("button", { name: "Escolher o que consumir" }).click();
  return { unexpected, dialog: page.getByRole("dialog", { name: "Escolher o que consumir" }) };
}

/** The prototype's opening filters: movies and anime, Fantasia and the duration limit at 1 h, with Mais filtros open. */
async function specExample(page: Page) {
  const dialog = page.getByRole("dialog");
  await expect(dialog.getByText("itens no sorteio")).toBeVisible();
  // Each choice refetches the counts: wait for it to register before the next one.
  for (const chip of [/^Filmes,/, /^Animes,/, /^Fantasia,/]) {
    await dialog.getByRole("button", { name: chip }).click();
    await expect(dialog.getByRole("button", { name: chip })).toHaveAttribute("aria-pressed", "true");
  }
  await dialog.getByRole("switch", { name: /Limitar a duração/ }).click();
  await expect(dialog.getByRole("switch", { name: /Limitar a duração/ })).toBeChecked();
  await dialog.getByRole("button", { name: /Mais filtros/ }).click();
  await expect(dialog.getByRole("button", { name: /Mais filtros/ })).toHaveAttribute("aria-expanded", "true");
  await expect(dialog.getByRole("button", { name: "Animes, 2 itens" })).toBeVisible();
}

test("Escolher o que consumir: filtros e item sorteado", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const { unexpected, dialog } = await open(page, theme);
  await specExample(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-pick-idle.png");

  await dialog.getByRole("button", { name: "Sortear" }).click();
  await expect(dialog.getByRole("button", { name: "Aceitar" })).toBeFocused();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("entertainment-pick-found.png");
  expect(unexpected).toEqual([]);
});

test("Escolher o que consumir carregando, sem itens e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const { dialog } = await open(page, theme, { hold: true });
  await expect(dialog.getByRole("status").first()).toHaveText("Carregando o sorteio…");
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("entertainment-pick-loading.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, theme, { empty: true });
  // The prototype's case: only games, with the duration limit on.
  await page.getByRole("dialog").getByRole("button", { name: /^Jogos,/ }).click();
  await expect(page.getByRole("dialog").getByRole("button", { name: /^Jogos,/ })).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("switch", { name: /Limitar a duração/ }).click();
  await expect(page.getByText("Jogos e livros não têm duração estimada, então o limite de duração tira todos.")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("dialog")).toHaveScreenshot("entertainment-pick-empty.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, theme, { fail: true });
  await expect(page.getByRole("dialog").getByRole("alert")).toContainText("Não foi possível carregar o sorteio", { timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page.getByRole("dialog")).toHaveScreenshot("entertainment-pick-error.png");
});
