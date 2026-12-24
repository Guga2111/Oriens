import { expect, test, type Page, type Response } from "@playwright/test";
import { apiSession, sessionCookies, type ApiAuth } from "./global-setup";

/** Abre o Dashboard (Dia) com uma sessão já aberta pela API, sem gastar o limite de login do Nginx. */
export async function openSession(page: Page, session: ApiAuth): Promise<void> {
  const url = test.info().project.use.baseURL!;
  await page.context().addCookies(
    sessionCookies(session).map(([name, value]) => ({ name, value, url, httpOnly: name.endsWith("ORIENS_SESSION"), sameSite: "Lax" as const })),
  );
  await page.goto("/tasks");
  await expect(page.getByRole("heading", { level: 2, name: "Manhã" })).toBeVisible();
}

/**
 * Entra e espera o Dashboard (Dia) carregar. Sem credenciais, reaproveita a sessão da conta compartilhada
 * aberta pelo globalSetup; com credenciais, entra pela UI.
 */
export async function login(page: Page, credentials?: { email: string; password: string }): Promise<void> {
  if (!credentials) return openSession(page, apiSession());
  await page.goto("/auth");
  await page.locator("#login-email").fill(credentials.email);
  await page.locator("#login-password").fill(credentials.password);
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
