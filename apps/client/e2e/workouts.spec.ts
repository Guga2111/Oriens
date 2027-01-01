import { expect, test, type Page } from "@playwright/test";
import { registerTestAccount, signInToApi, type ApiAuth } from "./global-setup";
import { openSession } from "./helpers";

// #328: Treinos and the live workout against the real API, each test with an account of its own.
const API = `${process.env.E2E_API_BASE_URL ?? "http://localhost:8080"}/api/v1`;

async function newAccount(page: Page): Promise<ApiAuth> {
  const { email, password } = await registerTestAccount();
  const auth = await signInToApi(email, password);
  await openSession(page, auth);
  return auth;
}
const setRow = (page: Page, position: number) => page.getByRole("listitem").filter({ has: page.getByLabel(`Carga da série ${position} em kg`) });

/** Types the load and the repetitions of a set and marks it. */
async function markSet(page: Page, position: number, kg: string, reps: string) {
  await page.getByLabel(`Carga da série ${position} em kg`).fill(kg);
  await page.getByLabel(`Repetições da série ${position}`).fill(reps);
  await page.getByRole("button", { name: `Marcar série ${position}`, exact: true }).click();
  // A record may open its celebration at once, which hides the rest of the page from the roles.
  await expect(page.getByRole("button", { name: `Marcar série ${position}`, exact: true, includeHidden: true })).toHaveAttribute("aria-pressed", "true");
}
async function doSet(page: Page, position: number, kg: string, reps: string) {
  const saved = page.waitForResponse((response) => response.request().method() === "PUT" && response.ok() && response.request().postDataJSON()?.done === true);
  await markSet(page, position, kg, reps);
  await saved;
}

test("monta a ficha de um modelo, treina, recarrega, troca um exercício e encerra", async ({ page }) => {
  await newAccount(page);
  await page.goto("/health/workouts");
  await page.getByRole("button", { name: /^PPL Hipertrofia/ }).click();
  const editor = page.getByRole("dialog", { name: "Criar ficha de treino" });
  await editor.getByRole("button", { name: "Salvar ficha" }).click();
  await expect(editor).toBeHidden();

  await page.getByRole("main").getByRole("button", { name: "Iniciar Push" }).click();
  await expect(page).toHaveURL(/\/health\/workouts\/live\/\d+$/);
  await expect(page.getByRole("heading", { level: 2, name: "Supino reto com barra" })).toBeVisible();

  // The first time in the exercise: the rest starts and nothing celebrates, not even the heavier second set.
  await doSet(page, 1, "70", "10");
  await expect(page.getByRole("timer", { name: "Descanso entre séries" })).toBeVisible();
  await page.getByRole("button", { name: "Pular descanso" }).click();
  await doSet(page, 2, "77,5", "9");
  await expect(page.getByText("Parabéns", { exact: false })).toBeHidden();

  await page.reload();
  await expect(page.getByLabel("Carga da série 2 em kg")).toHaveValue("77,5");
  await expect(page.getByRole("button", { name: "Marcar série 2", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("timer")).toBeHidden();

  await page.getByRole("button", { name: /^Próximo:/ }).click();
  await page.getByRole("button", { name: /^Substituir ou tirar/ }).click();
  const swap = page.getByRole("dialog", { name: /^Substituir/ });
  const other = swap.getByRole("list", { name: "Exercícios para trocar" }).getByRole("button").first();
  const name = (await other.locator("span > span").first().innerText()).trim();
  await other.click();
  await expect(page.getByRole("heading", { level: 2, name, exact: true })).toBeVisible();
  await doSet(page, 1, "20", "12");

  await page.getByRole("button", { name: "Finalizar" }).click();
  await page.getByRole("dialog", { name: /^Encerrar com \d+ séries pendentes/ }).getByRole("button", { name: "Encerrar agora" }).click();
  await expect(page.getByRole("heading", { name: "Treino concluído" })).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByText("Exercícios realizados")).toBeVisible();
  await expect(page.getByRole("button", { name: new RegExp(`^${name}`) })).toBeVisible();

  // Opened again, it goes straight to the result.
  await page.reload();
  await expect(page.getByText("Exercícios realizados")).toBeVisible();

  // A correction without a connection stays in sight, out of the numbers, and goes by itself when the connection is back.
  await page.getByRole("button", { name: "Editar sessão" }).click();
  await page.context().setOffline(true);
  await page.getByLabel("Carga da série 1 em kg").first().fill("80");
  await page.keyboard.press("Tab");
  await expect(page.getByText("Série 1 de Supino reto com barra não foi salva.")).toBeVisible();
  await page.getByRole("button", { name: "Concluir edição" }).click();
  await expect(page.getByText("Série 1 de Supino reto com barra não foi salva.")).toBeVisible();
  await expect(page.getByText("1.638kg", { exact: true })).toBeVisible();
  await page.context().setOffline(false);
  await expect(page.getByText("1.738kg", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Voltar ao Resumo" }).click();
  await page.getByRole("button", { name: "Agora não" }).click();
  await expect(page.getByText("3 séries · 1.738 kg de volume")).toBeVisible();
  await page.goto("/health/workouts");
  await expect(page.getByRole("region", { name: "Histórico recente" }).getByText(/1\.738 kg · 3 séries/)).toBeVisible();
});

test("uma queda ao salvar a série não perde nem repete, e a carga nova comemora", async ({ page }) => {
  const auth = await newAccount(page);
  const call = async (method: string, path: string, body?: unknown, version?: number) => {
    const response = await fetch(`${API}${path}`, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: {
        ...auth.headers, "Content-Type": "application/json",
        ...(method === "POST" && version === undefined && { "Idempotency-Key": crypto.randomUUID() }), ...(version !== undefined && { "If-Match": `"${version}"` }),
      },
    });
    expect(response.ok, `${method} ${path}: ${response.status}`).toBe(true);
    return response.json();
  };
  const library = await call("GET", "/health/exercises?q=supino%20reto&size=1");
  const { source, id } = library.content[0];
  const first = await call("POST", "/health/workouts/sessions", {});
  const filled = await call("POST", `/health/workouts/sessions/${first.id}/exercises`, { exercises: [{ source, id }] });
  await call("PUT", `/health/workouts/sessions/${first.id}/sets/${filled.exercises[0].sets[0].id}`, { type: "WORKING", weightKg: 77.5, reps: 9, done: true }, filled.exercises[0].sets[0].version);
  await call("POST", `/health/workouts/sessions/${first.id}/finish`, undefined, (await call("GET", `/health/workouts/sessions/${first.id}`)).version);

  await page.goto("/health");
  await page.getByRole("button", { name: "Agora não" }).click();
  await page.getByRole("button", { name: "Repetir" }).click();
  await expect(page.getByText("77,5kg × 9").first()).toBeVisible();

  let drops = 0;
  await page.route("**/workouts/sessions/*/sets/*", (route) => (route.request().method() === "PUT" && drops++ === 0 ? route.abort("connectionfailed") : route.continue()));
  await markSet(page, 1, "77,5", "9");
  const notice = page.getByRole("alert").filter({ hasText: "Série 1 de" });
  await expect(notice).toContainText("não foi salva");
  await expect(page.getByRole("timer")).toBeVisible();
  await notice.getByRole("button", { name: "Tentar de novo" }).click();
  await expect(notice).toBeHidden();
  await expect(page.getByLabel("Carga da série 1 em kg")).toHaveValue("77,5");

  await doSet(page, 2, "80", "9");
  const party = page.getByRole("dialog", { name: "Parabéns, novo PR!" });
  await expect(party).toContainText("+2,5 kg sobre o recorde de 77,5 kg");
  await page.keyboard.press("Escape");
  await expect(party).toBeHidden();
  await expect(page.getByRole("timer")).toBeVisible();
  await expect(setRow(page, 2).getByText("PR", { exact: true })).toBeVisible();

  // The same load again is not news.
  await doSet(page, 3, "80", "9");
  await page.reload();
  await expect(page.getByRole("button", { name: "Marcar série 3", exact: true })).toHaveAttribute("aria-pressed", "true");
  await expect(party).toBeHidden();
});

test("o treino livre vazio não deixa rastro, e trocar de treino pede confirmação", async ({ page }) => {
  const mobile = test.info().project.name === "mobile";
  await newAccount(page);
  await page.goto("/health/workouts");
  const free = async () => {
    await page.getByRole("button", { name: "Ao vivo" }).click();
    await (mobile ? page.getByRole("button", { name: /^Treino livre/ }) : page.getByRole("menuitem", { name: /^Treino livre/ })).click();
    await expect(page.getByText("Monte o treino na hora")).toBeVisible();
  };
  await free();
  const url = page.url();
  await page.getByRole("button", { name: "Minimizar treino ao vivo" }).click();
  await expect(page.getByRole("region", { name: "Primeira ficha" })).toBeVisible();
  await page.goto(url);
  await expect(page.getByText("Este treino não existe")).toBeVisible();

  await page.getByRole("link", { name: "Ir para Treinos" }).click();
  await free();
  await page.getByRole("button", { name: "Adicionar exercícios" }).click();
  const picker = page.getByRole("dialog", { name: "Adicionar exercícios" });
  await picker.getByLabel("Buscar exercício, músculo ou equipamento").fill("agachamento livre");
  await picker.getByRole("list", { name: "Exercícios encontrados" }).getByRole("button").first().click();
  await picker.getByRole("button", { name: "Adicionar 1 exercício" }).click();
  await doSet(page, 1, "100", "5");
  await page.getByRole("button", { name: "Minimizar treino ao vivo" }).click();

  await page.getByRole("button", { name: /^PPL Hipertrofia/ }).click();
  await page.getByRole("dialog", { name: "Criar ficha de treino" }).getByRole("button", { name: "Salvar ficha" }).click();
  await page.getByRole("main").getByRole("button", { name: "Iniciar Push" }).click();
  const ask = page.getByRole("dialog", { name: "Treino livre ainda está em andamento" });
  await expect(ask).toContainText("é encerrado com a série que você fez");
  await ask.getByRole("button", { name: "Salvar e começar Push" }).click();
  await expect(page.getByRole("heading", { level: 2, name: "Supino reto com barra" })).toBeVisible();
  await page.getByRole("button", { name: "Minimizar treino ao vivo" }).click();
  await expect(page.getByRole("region", { name: "Histórico recente" }).getByText(/500 kg · 1 série/)).toBeVisible();
});
