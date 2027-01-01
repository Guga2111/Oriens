import { expect, test, type Page } from "@playwright/test";
import { prepareVisualPage, showAll } from "./fixtures";
import { freeSession, routeWorkouts, visualSession } from "./workout-fixtures";

type Theme = "light" | "dark";
const themeOf = (colorScheme: string | null | undefined): Theme => (colorScheme === "dark" ? "dark" : "light");
const isMobile = (page: Page) => page.viewportSize()!.width < 640;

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

async function open(page: Page, theme: Theme, path: string, routes: Parameters<typeof routeWorkouts>[1] = {}) {
  const unexpected = await prepareVisualPage(page, theme, true);
  const network = await routeWorkouts(page, routes);
  await page.goto(path);
  return { unexpected, network };
}
/** The same page again, with other answers and the size it had at first. */
async function reopen(page: Page, theme: Theme, size: { width: number; height: number }, ...[path, routes]: [string, Parameters<typeof routeWorkouts>[1]]) {
  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.setViewportSize(size);
  return open(page, theme, path, routes);
}
const LIVE = "/health/workouts/live/25";

test("Fichas com treino em andamento", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const { unexpected } = await open(page, theme, "/health/workouts");
  await expect(page.getByRole("region", { name: "Histórico recente" }).getByText("Pull A — Costas e Bíceps")).toBeVisible();
  await expect(page.getByRole("button", { name: "Continuar Pull B" })).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("workouts-routines.png");
  expect(unexpected).toEqual([]);
});

test("Primeira ficha e editor", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, "/health/workouts", { session: null, routines: [], history: [] });
  await expect(page.getByRole("region", { name: "Primeira ficha" })).toBeVisible();
  await expect(page.getByText("Nenhum treino feito ainda")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("workouts-first-routine.png");

  await page.getByRole("button", { name: /^PPL Hipertrofia/ }).click();
  await expect(page.getByRole("dialog", { name: "Criar ficha de treino" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("workouts-routine-editor.png");
});

test("Treinos carregando e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const size = page.viewportSize()!;
  await open(page, theme, "/health/workouts", { hold: true });
  await expect(page.getByRole("status", { name: "Carregando treinos" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("workouts-loading.png");

  await reopen(page, theme, size, "/health/workouts", { fail: true });
  await expect(page.getByRole("main").getByRole("alert").first()).toBeVisible({ timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("workouts-error.png");
});

test("Biblioteca com filtro de músculo, busca vazia e demonstração", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const size = page.viewportSize()!;
  await open(page, theme, "/health/workouts");
  await page.getByRole("radio", { name: /^Bib/ }).click();
  await expect(page.getByRole("button", { name: /^Puxada frontal na polia/ })).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("workouts-library.png");

  await page.setViewportSize(size);
  await page.getByRole("button", { name: /^Puxada frontal na polia/ }).click();
  await expect(page.getByRole("link", { name: "CC BY 4.0" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("workouts-demo.png");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Buscar exercício" }).click();
  await page.getByRole("searchbox", { name: "Buscar exercício" }).fill("remada no barco");
  await expect(page.getByRole("button", { name: /^Criar/ }).first()).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("workouts-library-empty.png");
});

test("Cadastro de exercício e mídia que não carrega", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, "/health/workouts", { noMedia: true });
  await page.getByRole("radio", { name: /^Bib/ }).click();
  await page.getByRole("button", { name: /^Puxada frontal na polia/ }).click();
  const demo = page.getByRole("dialog", { name: "Puxada frontal na polia" });
  await expect(demo.getByText("CC BY 4.0")).toBeVisible();
  await waitForRender(page, theme);
  await expect(demo).toHaveScreenshot("workouts-demo-no-media.png");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^(Criar|Novo) exercício/ }).first().click();
  await page.getByRole("dialog").getByLabel("Nome", { exact: false }).first().fill("Remada articulada");
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("workouts-custom-exercise.png");
});

test("Treino ao vivo, descanso e recorde de carga", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  // The party closes by itself; here it waits for the picture.
  await page.addInitScript(() => {
    const later = window.setTimeout;
    window.setTimeout = ((run: TimerHandler, ms?: number, ...rest: unknown[]) => (ms === 5000 ? 0 : later(run, ms, ...rest))) as typeof window.setTimeout;
  });
  const { unexpected, network } = await open(page, theme, LIVE);
  await expect(page.getByLabel("Carga da série 4 em kg")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-workout.png");

  await page.getByLabel("Carga da série 4 em kg").fill("77,5");
  await page.getByRole("button", { name: "Marcar série 4", exact: true }).click();
  const party = page.getByRole("dialog", { name: "Parabéns, novo PR!" });
  await expect(party).toContainText("+2,5 kg");
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-record.png");
  await page.keyboard.press("Escape");
  await expect(party).toBeHidden();

  // A set that does not reach the server, during the rest.
  await page.getByRole("button", { name: /^Próximo:/ }).click();
  network.drop = true;
  await page.getByRole("button", { name: "Marcar série 1", exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "não foi salva" })).toBeVisible();
  await expect(page.getByRole("timer")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-not-saved.png");
  expect(unexpected).toEqual([]);
});

test("Encerrar com séries pendentes e resultado", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const { unexpected, network } = await open(page, theme, LIVE);
  await page.getByRole("button", { name: "Finalizar" }).click();
  const ask = page.getByRole("dialog", { name: /^Encerrar com \d+ séries pendentes/ });
  await expect(ask).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-finish.png");

  // With reduced motion there is no animation between the two.
  await ask.getByRole("button", { name: "Encerrar agora" }).click();
  await expect(page.getByText("Exercícios realizados")).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-report.png");

  // A correction that was not saved stays in sight, and out of the numbers.
  await page.getByRole("button", { name: "Editar sessão" }).click();
  network.drop = true;
  await page.getByLabel("Carga da série 2 em kg").fill("200");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Série 2 de Puxada frontal na polia não foi salva.")).toBeVisible();
  await page.getByRole("button", { name: "Concluir edição" }).click();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-report-unsaved.png");
  expect(unexpected).toEqual([]);
});

test("Mapa de fadiga, troca de exercício e treino livre vazio", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, LIVE);
  await page.getByRole("button", { name: /^Abrir mapa de fadiga muscular/ }).click();
  await expect(page.getByRole("dialog", { name: "Fadiga muscular" }).getByText("Costas").first()).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-muscles.png");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: /^Substituir ou tirar/ }).click();
  await expect(page.getByRole("dialog", { name: /^Substituir/ }).getByRole("list", { name: "Exercícios para trocar" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-swap.png");

  await reopen(page, theme, page.viewportSize()!, "/health/workouts/live/26", { session: freeSession() });
  await expect(page.getByText("Monte o treino na hora")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-free.png");
  await page.getByRole("button", { name: "Adicionar exercícios" }).click();
  const picker = page.getByRole("dialog", { name: "Adicionar exercícios" }).getByRole("list", { name: "Exercícios encontrados" }).getByRole("button");
  await picker.nth(1).click();
  await picker.nth(0).click();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-add-exercises.png");
});

test("Treino carregando, sem conexão e que não existe", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const size = page.viewportSize()!;
  await open(page, theme, LIVE, { hold: true });
  await expect(page.getByRole("status", { name: "Carregando treino" })).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-loading.png");

  await reopen(page, theme, size, LIVE, { fail: true });
  await expect(page.getByText("Não foi possível abrir o treino")).toBeVisible({ timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-error.png");

  await reopen(page, theme, size, "/health/workouts/live/99", { session: visualSession() });
  await expect(page.getByText("Este treino não existe")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("live-missing.png");
});
