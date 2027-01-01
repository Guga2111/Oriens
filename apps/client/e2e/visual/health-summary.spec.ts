import { expect, test, type Page } from "@playwright/test";
import { prepareVisualPage, showAll } from "./fixtures";
import { blankHealth, dismissedProfile, newProfile, restHealth, routeHealth, visualPlan } from "./health-fixtures";

async function waitForRender(page: Page, theme: "light" | "dark") {
  await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${theme}\\b`));
  expect(await page.evaluate(async () => {
    const fonts = await document.fonts.load("400 16px Inter");
    await document.fonts.ready;
    return fonts.some((font) => font.family === "Inter" && font.status === "loaded");
  })).toBe(true);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(
    await page.evaluate(() => document.documentElement.clientWidth),
  );
  await page.mouse.move(-1, -1);
}

const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");
const isMobile = (page: Page) => page.viewportSize()!.width < 640;

async function open(page: Page, theme: "light" | "dark", routes: Parameters<typeof routeHealth>[1] = {}) {
  const unexpected = await prepareVisualPage(page, theme, true);
  await routeHealth(page, routes);
  await page.goto("/health");
  return unexpected;
}

test("Resumo com treino em andamento", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await open(page, theme);
  await expect(page.getByText("3 de 13 séries feitas")).toBeVisible();
  const { width, height } = page.viewportSize()!;
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("health-summary.png");

  if (isMobile(page)) {
    for (const [tab, name] of [["Fadiga", "body"], ["Peso", "weight"]]) {
      await page.setViewportSize({ width, height });
      await page.getByRole("tab", { name: new RegExp(`^${tab}`) }).click();
      await showAll(page);
      await waitForRender(page, theme);
      await expect(page).toHaveScreenshot(`health-summary-${name}.png`);
    }
  }
  expect(unexpected).toEqual([]);
});

test("Resumo em um dia de descanso e na conta sem dados", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, { summary: restHealth });
  await expect(page.getByText("Hoje é descanso")).toBeVisible();
  const size = page.viewportSize()!;
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-summary-rest.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await page.setViewportSize(size);
  await open(page, theme, { summary: blankHealth, profile: dismissedProfile });
  await expect(page.getByText("Nenhum treino para hoje")).toBeVisible();
  await showAll(page);
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-summary-empty.png");
});

test("Resumo carregando e sem conexão", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  await open(page, theme, { hold: true });
  await expect(page.getByRole("status")).toHaveText("Carregando o resumo…");
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-summary-loading.png");

  await page.unrouteAll({ behavior: "ignoreErrors" });
  await open(page, theme, { fail: true });
  // The queries retry before they show the error.
  await expect(page.getByRole("alert")).toContainText("Não foi possível carregar o resumo", { timeout: 20_000 });
  await waitForRender(page, theme);
  await expect(page.getByRole("main")).toHaveScreenshot("health-summary-error.png");
});

test("Pesagem com observação", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await open(page, theme);
  if (isMobile(page)) await page.getByRole("tab", { name: /^Peso/ }).click();
  await page.getByRole("button", { name: "Pesar" }).click();
  const dialog = page.getByRole("dialog", { name: "Registrar pesagem" });
  await expect(dialog.getByText("80,08 kg")).toBeVisible();
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("health-weigh.png");

  await dialog.getByRole("button", { name: "Trocar observação" }).click();
  await dialog.getByRole("radio", { name: "Em jejum" }).click();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("health-weigh-note.png");
  expect(unexpected).toEqual([]);
});

test("Primeiros passos, plano com o mínimo de calorias e tour", async ({ page, colorScheme }) => {
  const theme = themeOf(colorScheme);
  const unexpected = await open(page, theme, {
    summary: blankHealth, profile: newProfile,
    plan: { ...visualPlan, expenditureKcal: 1680, suggestedKcal: 1200, kcal: 1200, minimumApplied: true, proteinG: 120, carbsG: 72, fatG: 48, fiberG: 17, expectedWeeklyChangeKg: -0.44, weeksToTarget: 11 },
  });
  const dialog = page.getByRole("dialog");
  await expect(dialog).toContainText("Sobre você");
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("health-setup-about.png");

  await dialog.getByRole("button", { name: "Continuar" }).click();
  await expect(dialog.getByRole("alert")).toHaveCount(4);
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("health-setup-errors.png");

  await dialog.getByRole("radio", { name: "Feminino" }).click();
  await dialog.getByRole("spinbutton", { name: "Ano" }).press("ArrowDown");
  await dialog.getByLabel("Altura").fill("175");
  await dialog.getByLabel("Peso de hoje").fill("80,5");
  await dialog.getByRole("button", { name: "Continuar" }).click();
  await dialog.getByRole("radio", { name: /^Moderada/ }).click();
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("health-setup-routine.png");
  await dialog.getByRole("button", { name: "Continuar" }).click();
  await dialog.getByRole("radio", { name: "Perder" }).click();
  await dialog.getByLabel("Peso desejado").fill("76");
  await waitForRender(page, theme);
  await expect(dialog).toHaveScreenshot("health-setup-goal.png");
  await dialog.getByRole("button", { name: "Continuar" }).click();
  await expect(dialog).toContainText("Paramos em 1.200 kcal");
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("health-setup-plan.png");

  await dialog.getByRole("button", { name: "Salvar e ver o tour" }).click();
  await expect(page.getByText("Tour guiado · 1 de 2")).toBeVisible();
  await expect(page.locator("[data-tour-spotlight]")).toBeVisible();
  // Its confirmation leaves after some seconds, at a moment that varies.
  await expect(page.getByText("Metas salvas")).toBeHidden({ timeout: 15_000 });
  await waitForRender(page, theme);
  await expect(page).toHaveScreenshot("health-tour.png");
  expect(unexpected).toEqual([]);
});
