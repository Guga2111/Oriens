import { expect, test, type Page, type Response } from "@playwright/test";
import { sharedSession } from "./global-setup";

function requireEnv(name: string): string {
  const value = process.env[name];
  if (!value) {
    throw new Error(`${name} ausente — o globalSetup do Playwright não rodou?`);
  }
  return value;
}

/**
 * Entra e espera o Dashboard (Dia) carregar. Sem credenciais e com sessões ligadas, reaproveita a sessão
 * da conta compartilhada aberta pelo globalSetup; com credenciais, ou no modo legado, entra pela UI.
 */
export async function login(page: Page, credentials?: { email: string; password: string }): Promise<void> {
  const shared = credentials ? null : sharedSession();
  if (shared) {
    const url = test.info().project.use.baseURL!;
    await page.context().addCookies(
      shared.cookies.map(([name, value]) => ({ name, value, url, httpOnly: name.endsWith("ORIENS_SESSION"), sameSite: "Lax" as const })),
    );
    await page.goto("/tasks");
    await expect(page.getByRole("heading", { level: 2, name: "Manhã" })).toBeVisible();
    return;
  }
  await page.goto("/auth");
  await page.locator("#login-email").fill(credentials?.email ?? requireEnv("E2E_EMAIL"));
  await page.locator("#login-password").fill(credentials?.password ?? requireEnv("E2E_PASSWORD"));
  await page.getByRole("button", { name: "Entrar" }).click();
  await page.waitForURL("**/tasks");
  await expect(page.getByRole("heading", { level: 2, name: "Manhã" })).toBeVisible();
}

/**
 * Cria uma tarefa pelo editor da tela Hoje, com horário e prioridade Média.
 * O botão fica no `main`, porque a sidebar tem o atalho "Nova tarefa" com o mesmo nome.
 */
export async function createTaskFromToday(page: Page, title: string): Promise<Response> {
  const dialog = page.getByRole("dialog", { name: "Nova tarefa" });
  await page.getByRole("main").getByRole("button", { name: "Nova Tarefa", exact: true }).click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("textbox", { name: "Título" }).fill(title);
  // O dia planejado já vem preenchido com o dia visível (P1.1).
  await expect(dialog.getByRole("button", { name: /^Dia planejado: \d{2}\/\d{2}\/\d{4}$/ })).toBeVisible();
  await dialog.getByRole("textbox", { name: "Horário (HH:mm)" }).fill("09:00");
  await dialog.getByRole("combobox", { name: "Prioridade" }).click();
  await page.getByRole("option", { name: "Média" }).click();

  const [created] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === "POST" && r.url().includes("/task/user/")),
    dialog.getByRole("button", { name: "Salvar tarefa" }).click(),
  ]);
  expect(created.ok()).toBe(true);
  await expect(dialog).toBeHidden();
  return created;
}

/** Explorar usa Popover no desktop e Sheet em telas estreitas. */
export async function openExploreFilters(page: Page): Promise<void> {
  await page.getByRole("button", { name: /^Filtros/ }).click();
  await expect(page.getByRole("heading", { name: "Filtros" })).toBeVisible();
}
