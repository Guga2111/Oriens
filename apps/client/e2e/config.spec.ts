import { expect, test } from "@playwright/test";
import { registerTestAccount, signInToApi } from "./global-setup";
import { login, openSession } from "./helpers";

// P2.1 (SPEC §11.8): seções de Configurações, tema por ToggleGroup e o
// WhatsApp mostrando apenas o estado (BE1 ainda não existe).
test("configurações tem as quatro seções e o tema em ToggleGroup", async ({
  page,
}) => {
  await login(page);
  await page.goto("/config");

  await expect(
    page.getByRole("heading", { level: 1, name: "Configurações" })
  ).toBeVisible();

  for (const section of [
    "Aparência",
    "Notificações e som",
    "Integrações",
    "Conta",
  ]) {
    await expect(
      page.getByRole("heading", { level: 2, name: section })
    ).toBeVisible();
  }

  await expect(page.getByRole("radio", { name: "Claro" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Escuro" })).toBeVisible();
  await expect(page.getByRole("radio", { name: "Sistema" })).toBeVisible();
});

test("WhatsApp mostra apenas o estado, sem botão de conexão", async ({
  page,
}) => {
  await login(page);
  await page.goto("/config");

  // A linha do WhatsApp não tem landmark: é o bloco com o rótulo e o estado, sem os títulos
  // do cartão de clientes de IA, que tem o próprio "Conectar via MCP".
  const whatsapp = page
    .getByRole("region", { name: "Integrações" })
    .locator("div")
    .filter({ has: page.getByText("WhatsApp", { exact: true }), hasText: "Não conectado" })
    .filter({ hasNot: page.getByRole("heading") });
  await expect(whatsapp).toHaveCount(1);
  await expect(whatsapp.getByText("Não conectado")).toBeVisible();
  await expect(
    whatsapp.getByRole("button", { name: /Conectar|Desconectar|Alterar/ })
  ).toHaveCount(0);
});

test("o tema alterna entre claro e escuro", async ({ page }) => {
  await login(page);
  // The preferences the page loads set the theme when they arrive: a click before that is overwritten.
  const loaded = page.waitForResponse((r) => r.request().method() === "GET" && /\/user\/\d+\/preferences$/.test(r.url()));
  await page.goto("/config");
  await loaded;

  await page.getByRole("radio", { name: "Escuro" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);

  await page.getByRole("radio", { name: "Claro" }).click();
  await expect(page.locator("html")).toHaveClass(/light/);
});

test("o tema Sistema fica salvo na conta e segue o aparelho", async ({ page }) => {
  // An account of its own: the other suites change the theme of the shared one.
  const { email, password } = await registerTestAccount();
  await page.emulateMedia({ colorScheme: "dark" });
  await openSession(page, await signInToApi(email, password));
  const loaded = () => page.waitForResponse((r) => r.request().method() === "GET" && /\/user\/\d+\/preferences$/.test(r.url()));
  await Promise.all([loaded(), page.goto("/config")]);

  // A new account starts light, whatever the device shows.
  await expect(page.getByRole("radio", { name: "Claro" })).toBeChecked();
  await expect(page.locator("html")).toHaveClass("light");

  const [saved] = await Promise.all([
    page.waitForResponse((r) => r.request().method() === "PATCH" && r.url().endsWith("/preferences")),
    page.getByRole("radio", { name: "Sistema" }).click(),
  ]);
  expect((await saved.json()).theme).toBe("system");
  await expect(page.locator("html")).toHaveClass("dark");

  // Without the copy in this browser, the choice comes from the API.
  await page.evaluate(() => localStorage.clear());
  await Promise.all([loaded(), page.reload()]);
  await expect(page.getByRole("radio", { name: "Sistema" })).toBeChecked();
  await expect(page.locator("html")).toHaveClass("dark");
  await page.emulateMedia({ colorScheme: "light" });
  await expect(page.locator("html")).toHaveClass("light");
});
