import { randomUUID } from "node:crypto";
import { fileURLToPath } from "node:url";
import { expect, test } from "@playwright/test";
import { apiSession } from "./global-setup";
import { createTaskFromToday, login } from "./helpers";

const API_BASE_URL = process.env.E2E_API_BASE_URL ?? "http://localhost:8080";
const COVER = fileURLToPath(new URL("../public/icon-192.png", import.meta.url));

// The CI runs this file on every PR against the disposable environment (scripts/e2e.sh). Keep it short.
test("smoke: entra, cria uma tarefa e abre a capa enviada a um projeto", async ({ page, request }, testInfo) => {
  test.skip(testInfo.project.name !== "desktop", "Um login pela tela basta: o Nginx limita a 10 por minuto");
  await login(page, { email: process.env.E2E_EMAIL!, password: process.env.E2E_PASSWORD! });

  const taskTitle = `Tarefa smoke ${Date.now()}`;
  await createTaskFromToday(page, taskTitle);
  await expect(page.getByRole("listitem").filter({ hasText: taskTitle })).toBeVisible();

  const { userId, headers } = apiSession();
  const title = `Projeto smoke ${Date.now()}`;
  const created = await request.post(`${API_BASE_URL}/api/v1/project/user/${userId}`, {
    headers: { ...headers, "Idempotency-Key": randomUUID() },
    data: { title, mode: "SIMPLE" },
  });
  expect(created.ok(), await created.text()).toBe(true);
  await page.goto(`/tasks/project/${(await created.json()).id}`);
  await expect(page.getByRole("heading", { level: 1, name: title })).toBeVisible();

  const [image] = await Promise.all([
    page.waitForResponse((r) => r.url().includes("/projects-pictures/")),
    page.locator('input[type="file"][accept*="image/png"]').setInputFiles(COVER),
  ]);
  // Nginx redirects old URLs without /api (#185), so the first answer must already be the image, not a 308.
  expect(image.status(), image.url()).toBe(200);
  expect(image.headers()["content-type"]).toBe("image/png");
  // The browser decoded the file that was sent: icon-192.png is 192 px wide.
  await expect(page.getByRole("img", { name: `Capa de ${title}` })).toHaveJSProperty("naturalWidth", 192);
});
