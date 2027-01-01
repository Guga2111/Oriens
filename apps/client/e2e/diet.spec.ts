import { fileURLToPath } from "node:url";
import { expect, test, type Locator, type Page } from "@playwright/test";
import { registerTestAccount, signInToApi } from "./global-setup";
import { openSession } from "./helpers";

// #329: Dieta against the real API and its food table, each test with an account of its own.
const PHOTO = fileURLToPath(new URL("../public/icon-192.png", import.meta.url));

async function openDiet(page: Page) {
  const { email, password } = await registerTestAccount();
  await openSession(page, await signInToApi(email, password));
  // The suite does not ask Open Food Facts for anything: the search stays on what the API already has.
  await page.route(/\/health\/foods\?.*external=true/, (route) => route.continue({ url: route.request().url().replace("external=true", "external=false") }));
  await page.goto("/health/nutrition");
  await expect(page.getByText("Nenhum cardápio ainda")).toBeVisible();
}
const meal = (page: Page, name: string) => page.getByRole("region", { name, exact: true });
const check = (page: Page, name: string) => page.getByRole("button", { name: `Comi: ${name}` });
/** The number at the top as it is read out: the digits that roll are only for the eyes. */
const expectTop = (page: Page, text: string) => expect(page.getByRole("region", { name: "Resumo nutricional do dia" }).getByRole("paragraph").first()).toMatchAriaSnapshot(`- paragraph: ${text}`);
/** The screen answers before the API does. Nothing is left to send when the browser would no longer ask before leaving. */
const saved = (page: Page) => expect.poll(() => page.evaluate(() => window.dispatchEvent(new Event("beforeunload", { cancelable: true })))).toBe(true);
const expand = (page: Page, name: string) => meal(page, name).getByRole("button", { expanded: false }).click();
const undo = (page: Page) => page.getByRole("button", { name: /^Desfazer/ }).first().click();
const closeNotice = (page: Page) => page.getByRole("button", { name: "Fechar aviso" }).first().click();

/** Searches for a food inside a form and puts it there in grams. */
async function include(page: Page, form: Locator, target: string, food: string, grams: string) {
  await form.getByRole("button", { name: `Alimento em ${target}` }).click();
  await form.getByRole("searchbox", { name: "Buscar alimento" }).fill(food);
  await form.getByRole("button", { name: `Incluir ${food}` }).first().click();
  await form.getByRole("button", { name: `Pronto em ${target}` }).click();
  await form.getByRole("combobox", { name: `Porção de ${food}` }).click();
  await page.getByRole("option", { name: "gramas" }).click();
  await form.getByRole("textbox", { name: `Quantidade de ${food}` }).fill(grams);
}
async function createPlan(page: Page, name: string, days: string[], foods: [meal: string, food: string, grams: string][]) {
  const form = page.getByRole("dialog", { name: "Novo cardápio" });
  await form.getByRole("textbox", { name: "Nome" }).fill(name);
  for (const day of days) await form.getByRole("button", { name: day, exact: true }).click();
  for (const [slot, food, grams] of foods) await include(page, form, slot, food, grams);
  await form.getByRole("button", { name: "Salvar cardápio" }).click();
  await expect(form).toBeHidden();
}

test("monta o cardápio, marca, ajusta, desfaz, troca o cardápio do dia e responde um dia que passou", async ({ page }) => {
  await openDiet(page);
  await page.getByRole("button", { name: "Montar cardápio" }).click();
  await createPlan(page, "Todo dia", ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"], [
    ["Café da manhã", "Banana, prata, crua", "100"], ["Almoço", "Arroz, tipo 1, cozido", "150"], ["Almoço", "Feijão, carioca, cozido", "100"],
  ]);
  await expect(page.getByRole("combobox", { name: "Cardápio deste dia" })).toHaveText("Todo dia");

  // A double click is one answer.
  await check(page, "Almoço").dblclick();
  await expectTop(page, "268 kcal");
  await saved(page);
  await page.reload();
  await expect(check(page, "Almoço")).toHaveAttribute("aria-pressed", "true");
  await expectTop(page, "268 kcal");

  await expand(page, "Almoço");
  await page.getByRole("button", { name: /^Ajustar ou trocar Arroz/ }).click();
  const item = page.getByRole("dialog", { name: "Arroz, tipo 1, cozido" });
  await item.getByRole("textbox", { name: "Quantidade em g" }).fill("75,5");
  const preview = (await item.getByRole("definition").first().innerText()).trim();
  expect(preview).toBe("97");
  await item.getByRole("button", { name: "Salvar porção" }).click();
  await expectTop(page, "173 kcal");
  await expect(meal(page, "Almoço").getByText("Ajustada")).toBeVisible();
  await undo(page);
  await expectTop(page, "268 kcal");
  await expect(meal(page, "Almoço").getByText("Ajustada")).toBeHidden();

  // The other plan only takes the place of what was not answered.
  await page.getByRole("button", { name: "Cardápios", exact: true }).click();
  await page.getByRole("button", { name: "Novo cardápio" }).click();
  await createPlan(page, "Folga", [], [["Café da manhã", "Pão, trigo, francês", "50"]]);
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Cardápio deste dia" }).click();
  await page.getByRole("option", { name: "Folga" }).click();
  await expect(meal(page, "Café da manhã")).toContainText("Pão, trigo, francês");
  await expect(meal(page, "Almoço")).toContainText("Arroz, tipo 1, cozido");
  await expectTop(page, "268 kcal");

  // Yesterday had no plan: it gets one, and its breakfast is answered now.
  await page.getByRole("button", { name: "Dia anterior" }).click();
  await expect(page).toHaveURL(/\/health\/nutrition\?date=\d{4}-\d{2}-\d{2}$/);
  await expectTop(page, "Sem registro");
  await page.getByRole("combobox", { name: "Cardápio deste dia" }).click();
  await page.getByRole("option", { name: "Todo dia" }).click();
  await check(page, "Café da manhã").click();
  await expectTop(page, "98 kcal");
  await saved(page);
  await page.reload();
  await expectTop(page, "98 kcal");
  await page.goto("/health/nutrition?date=2026-02-31");
  await page.getByRole("button", { name: "Ver hoje" }).click();
  await expectTop(page, "268 kcal");
});

test("cria refeição com foto, lança, usa o lançamento rápido, perde a conexão no check e vê o dia no Resumo", async ({ page }) => {
  await openDiet(page);
  await page.getByRole("button", { name: "Adicionar alimento" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Adicionar em Café da manhã" });
  await dialog.getByRole("tab", { name: "Refeições" }).click();
  await dialog.getByRole("button", { name: "Nova refeição" }).click();
  const form = page.getByRole("dialog", { name: "Nova refeição" });
  await form.getByRole("textbox", { name: "Nome da refeição" }).fill("Banana da manhã");
  await include(page, form, "Alimentos", "Banana, prata, crua", "150");
  await form.getByLabel("Foto da refeição").setInputFiles(PHOTO);
  await expect(form.getByRole("button", { name: "Trocar foto" })).toBeVisible();
  await form.getByRole("button", { name: "Salvar refeição" }).click();
  await expect(form).toBeHidden();
  const photo = dialog.getByRole("list", { name: "Refeições salvas" }).locator("img");
  await expect(photo).toBeVisible();
  expect(await photo.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  await dialog.getByRole("button", { name: "Lançar Banana da manhã" }).click();
  await expect(dialog.getByText("1 item · 147 kcal")).toBeVisible();
  await dialog.getByRole("button", { name: "Concluir" }).click();
  await expectTop(page, "147 kcal");
  await closeNotice(page);

  await page.getByRole("button", { name: "Rápido", exact: true }).click();
  const quick = page.getByRole("dialog", { name: "Adicionar em Almoço" });
  await quick.getByRole("button", { name: "500", exact: true }).click();
  await quick.getByRole("button", { name: "Salvar em Almoço" }).click();
  await expectTop(page, "647 kcal");
  await closeNotice(page);

  // Without a connection the answer stays in sight and out of the number, and goes by itself when it is back.
  await page.context().setOffline(true);
  await check(page, "Almoço").click();
  await expect(page.getByRole("alert")).toContainText("A resposta de Almoço não foi salva.");
  await expectTop(page, "647 kcal");
  await expect(check(page, "Almoço")).toHaveAttribute("aria-pressed", "true");
  await page.context().setOffline(false);
  await expect(page.getByRole("alert")).toBeHidden();
  await expectTop(page, "147 kcal");

  // The first answer gets to the API and its reply is lost, when the person has already changed their mind: the last one stays.
  await saved(page);
  let lose = () => {};
  const lost = new Promise<void>((resolve) => { lose = resolve; });
  await page.route(/\/meals\/LUNCH\/status$/, async (route) => { await route.fetch(); await lost; await route.abort("connectionfailed"); }, { times: 1 });
  // Sooner than this after the last one, a click is the second of a double click.
  await page.waitForTimeout(700);
  await check(page, "Almoço").click();
  await expectTop(page, "647 kcal");
  await page.waitForTimeout(700);
  await check(page, "Almoço").click();
  await expectTop(page, "147 kcal");
  const reread = page.waitForResponse((response) => response.request().method() === "PUT" && response.url().endsWith("/LUNCH/status") && response.ok());
  lose();
  await reread;
  await expect(page.getByRole("alert")).toBeHidden();
  await saved(page);
  await page.reload();
  await expectTop(page, "147 kcal");
  await expect(check(page, "Almoço")).toHaveAttribute("aria-pressed", "false");

  // Deleting the saved meal does not change the day that has it.
  await page.getByRole("button", { name: "Adicionar alimento" }).first().click();
  await page.getByRole("tab", { name: "Refeições" }).click();
  await page.getByRole("button", { name: "Editar Banana da manhã" }).click();
  await page.getByRole("dialog", { name: "Editar refeição" }).getByRole("button", { name: "Excluir" }).click();
  await page.getByRole("alertdialog").getByRole("button", { name: "Excluir" }).click();
  await expect(page.getByText("Nenhuma refeição salva")).toBeVisible();
  await page.getByRole("button", { name: "Concluir" }).click();
  await expectTop(page, "147 kcal");

  await page.goto("/health");
  await page.getByRole("dialog", { name: "Sobre você" }).getByRole("button", { name: "Agora não" }).click();
  await expect(page.getByRole("main")).toContainText("147");
  await page.getByRole("link", { name: "Abrir diário alimentar" }).click();
  await expect(page).toHaveURL(/\/health\/nutrition$/);
  await expectTop(page, "147 kcal");
});
