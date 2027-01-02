import { expect, test, type Page } from "@playwright/test";
import { registerTestAccount, signInToApi } from "./global-setup";
import { openSession } from "./helpers";

// #330: the whole of Saúde against the real API, with an account of its own: first steps, a workout, meals and weighings,
// then what they became in Resumo and Evolução.
const API = `${process.env.E2E_API_BASE_URL ?? "http://localhost:8080"}/api/v1`;

const chart = (page: Page) => page.getByRole("slider", { name: /^Dia mostrado/ });
const history = (page: Page) => page.getByRole("region", { name: "Histórico de peso e meta física" });
/** On a phone a notice may cover the next thing to press, and it stays while the pointer is on it. */
async function noticeGone(page: Page) {
  await page.mouse.move(0, 0);
  await expect(page.locator("[data-sonner-toast]")).toHaveCount(0);
}
/** "24 dez", as the lists write it. */
const shortDay = (date: string) => `${Number(date.slice(8))} ${["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"][Number(date.slice(5, 7)) - 1]}`;
const before = (date: string, days: number) => new Date(Date.parse(date) - days * 86_400_000).toISOString().slice(0, 10);

test("primeiros passos, treino, refeição e pesagem chegam ao Resumo e à Evolução", async ({ page }, testInfo) => {
  test.setTimeout(120_000);
  const mobile = testInfo.project.name === "mobile";
  const { email, password } = await registerTestAccount();
  const auth = await signInToApi(email, password);
  const call = async (method: string, path: string, body?: unknown) => {
    const response = await fetch(`${API}${path}`, {
      method, body: body === undefined ? undefined : JSON.stringify(body),
      headers: { ...auth.headers, "Content-Type": "application/json", ...(method === "POST" && { "Idempotency-Key": crypto.randomUUID() }) },
    });
    expect(response.ok, `${method} ${path}: ${response.status}`).toBe(true);
    return response.json();
  };
  // The days go by the API's calendar, not by the one of this machine.
  const today: string = (await call("GET", "/health/summary")).date;
  const yesterday = before(today, 1);
  // What a new account cannot have from today alone: two older weighings, and a plan of meals for every day.
  await call("POST", "/health/weights", { weightKg: 82, weighedOn: before(today, 8) });
  await call("POST", "/health/weights", { weightKg: 81, weighedOn: yesterday });
  const [food] = (await call("GET", "/health/foods?q=arroz%20tipo%201%20cozido&external=false")).foods;
  await call("POST", "/health/diet/plans", { name: "Todo dia", weekdays: [1, 2, 3, 4, 5, 6, 7], meals: [{ meal: "LUNCH", items: [{ source: food.source, originId: food.id, quantity: 200 }] }] });
  await openSession(page, auth);

  await test.step("primeiros passos", async () => {
    await page.goto("/health");
    const about = page.getByRole("dialog", { name: "Sobre você" });
    await about.getByRole("radio", { name: "Masculino" }).click();
    await about.getByRole("spinbutton", { name: "Ano" }).press("ArrowDown");
    await about.getByLabel("Altura").fill("175");
    await about.getByLabel("Peso de hoje").fill("80,5");
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("radio", { name: /^Moderada/ }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("radio", { name: "Perder" }).click();
    await page.getByLabel("Peso desejado").fill("76");
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("button", { name: "Salvar e ver o tour" }).click();
    for (const [title, url] of [["Resumo", "/health"], ["Treinos", "/health/workouts"], ["Dieta", "/health/nutrition"]]) {
      const step = page.getByRole("dialog", { name: new RegExp(`^${title}: `) });
      await expect(step).toBeVisible();
      await expect(page).toHaveURL(new RegExp(`${url}$`));
      await step.getByRole("button", { name: "Próximo" }).click();
    }
    const last = page.getByRole("dialog", { name: "Evolução: seu caminho até a meta" });
    await expect(page).toHaveURL(/\/health\/evolution$/);
    await last.getByRole("button", { name: "Concluir" }).click();
    await expect(last).toBeHidden();
  });

  await test.step("treino", async () => {
    await page.goto("/health/workouts");
    await page.getByRole("button", { name: /^PPL Hipertrofia/ }).click();
    await page.getByRole("dialog", { name: "Criar ficha de treino" }).getByRole("button", { name: "Salvar ficha" }).click();
    await page.getByRole("main").getByRole("button", { name: "Iniciar Push" }).click();
    for (const [position, kg, reps] of [[1, "70", "10"], [2, "72,5", "9"]]) {
      await page.getByLabel(`Carga da série ${position} em kg`).fill(String(kg));
      await page.getByLabel(`Repetições da série ${position}`).fill(String(reps));
      const stored = page.waitForResponse((response) => response.request().method() === "PUT" && response.ok() && response.request().postDataJSON()?.done === true);
      await page.getByRole("button", { name: `Marcar série ${position}`, exact: true }).click();
      await stored;
    }
    await page.getByRole("button", { name: "Finalizar" }).click();
    await page.getByRole("dialog", { name: /^Encerrar com/ }).getByRole("button", { name: "Encerrar agora" }).click();
    await expect(page.getByRole("heading", { name: "Treino concluído" })).toBeVisible();
  });

  await test.step("refeições de ontem e de hoje", async () => {
    for (const path of [`/health/nutrition?date=${yesterday}`, "/health/nutrition"]) {
      await page.goto(path);
      if (path.includes("date")) {
        await page.getByRole("combobox", { name: "Cardápio deste dia" }).click();
        await page.getByRole("option", { name: "Todo dia" }).click();
      }
      const answered = page.waitForResponse((response) => response.url().endsWith("/meals/LUNCH/status") && response.ok());
      await page.getByRole("button", { name: "Comi: Almoço" }).click();
      await answered;
    }
  });

  await test.step("pesagem de hoje, no Resumo", async () => {
    await page.goto("/health");
    await expect(page.getByText("2 séries · 1.353 kg de volume")).toBeVisible();
    if (mobile) await page.getByRole("tab", { name: /^Peso/ }).click();
    await expect(page.getByText("Balança 80,5 kg, hoje")).toBeVisible();
    await page.getByRole("button", { name: "Pesar" }).click();
    const weigh = page.getByRole("dialog", { name: "Registrar pesagem" });
    await weigh.getByLabel("Peso na balança, em quilos").fill("80,2");
    await weigh.getByRole("button", { name: "Salvar pesagem" }).click();
    await expect(weigh).toBeHidden();
    await expect(page.getByText("Balança 80,2 kg, hoje")).toBeVisible();
    await noticeGone(page);
    await page.getByRole("link", { name: "Ver evolução" }).click();
    await expect(page).toHaveURL(/\/health\/evolution$/);
  });

  await test.step("Evolução", async () => {
    await expect(chart(page)).toHaveAttribute("aria-valuetext", /balança 80,2 kg; calorias 2\d\d kcal até agora, meta de [\d.]+; treino Push.*, volume de 1,4 t$/);
    await chart(page).press("ArrowLeft");
    await expect(chart(page)).toHaveAttribute("aria-valuetext", /balança 81,0 kg; calorias 2\d\d kcal, sem meta; sem treino$/);
    await chart(page).press("ArrowLeft");
    await expect(chart(page)).toHaveAttribute("aria-valuetext", /balança sem registro; calorias sem registro, sem meta; sem treino$/);
    // Only the days that are over count, and the only one with food has the value of the average.
    const evolution = await call("GET", `/health/evolution?startDate=${before(today, 29)}&endDate=${today}`);
    expect(evolution.average).toMatchObject({ days: 29, loggedDays: 1 });
    expect(evolution.average.nutrition.kcal).toBe(evolution.points[28].intake.nutrition.kcal);
    await expect(page.getByText("1/29 dias")).toBeVisible();
    await expect(page.getByRole("region", { name: "Síntese do período" })).toContainText("São poucos registros: a média vale só para esses dias.");
    await expect(page.getByRole("region", { name: "Síntese do período" })).toContainText("1 treino concluído, 1,4 t de volume");
    await expect(page.getByRole("region", { name: "Força por exercício" })).toContainText("Supino reto com barra");
    for (const [period, last] of [["14d", 13], ["1a", 364]] as const) {
      await page.getByRole("radio", { name: period, exact: true }).click();
      await expect(page).toHaveURL(new RegExp(`\\?period=${period}$`));
      await expect.poll(async () => Number(await chart(page).getAttribute("aria-valuemax"))).toBeGreaterThanOrEqual(last);
    }
    await page.getByRole("radio", { name: "30d", exact: true }).click();
    if (mobile) await page.getByRole("tab", { name: "Ritmo" }).click();
    await expect(page.getByRole("region", { name: "Séries por músculo" })).toContainText("2 diretas");
    await expect(page.getByRole("gridcell", { name: /: Push.* de volume$/ })).toHaveCount(1);
  });

  await test.step("corrigir e excluir pesagem", async () => {
    if (mobile) await page.getByRole("tab", { name: "Pesagens" }).click();
    await expect(history(page).getByText("balança 82,0 kg")).toBeVisible();
    await page.getByRole("button", { name: `Corrigir pesagem de ${shortDay(yesterday)}` }).click();
    const edit = page.getByRole("dialog", { name: "Corrigir pesagem" });
    await edit.getByLabel("Peso na balança, em quilos").fill("80,7");
    // A double click is one correction.
    await edit.getByRole("button", { name: "Salvar correção" }).dblclick();
    await expect(edit).toBeHidden();
    await expect(history(page).getByText("balança 80,7 kg")).toBeVisible();
    await noticeGone(page);
    await chart(page).press("End");
    await chart(page).press("ArrowLeft");
    await expect(chart(page)).toHaveAttribute("aria-valuetext", /balança 80,7 kg/);

    await page.getByRole("button", { name: `Excluir pesagem de ${shortDay(yesterday)}` }).click();
    await page.getByRole("alertdialog", { name: "Excluir pesagem?" }).getByRole("button", { name: "Excluir" }).click();
    await expect(page.getByText("Pesagem excluída")).toBeVisible();
    await expect(history(page).getByText("balança 80,7 kg")).toBeHidden();
    await expect(chart(page)).toHaveAttribute("aria-valuetext", /balança sem registro/);
    await noticeGone(page);
  });

  await test.step("editar metas", async () => {
    const profile = await call("GET", "/health/profile");
    await page.getByRole("button", { name: "Editar metas" }).click();
    await expect(page.getByLabel("Altura")).toHaveValue("175");
    await expect(page.getByLabel("Peso de hoje")).toBeHidden();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    await page.getByLabel("Peso desejado").fill("75");
    await page.getByRole("radio", { name: "0,5 kg" }).click();
    await page.getByRole("button", { name: "Continuar" }).click();
    const plan = page.getByRole("dialog", { name: "Seu plano" });
    await expect(plan.getByText(/até 75,0 kg/)).toBeVisible();
    const shown = Number((await plan.getByLabel("Calorias por dia").inputValue()).replace(".", ""));
    expect(shown).toBeLessThan(profile.plan.kcal);
    // Nothing changes before it is saved, and saving is not a weighing.
    expect((await call("GET", "/health/profile")).version).toBe(profile.version);
    const weights = await call("GET", `/health/weights?startDate=${before(today, 29)}&endDate=${today}`);
    await plan.getByRole("button", { name: "Salvar metas" }).click();
    await expect(plan).toBeHidden();
    await expect(history(page).getByText(/^Meta 75,0 kg/)).toBeVisible();
    expect((await call("GET", "/health/profile")).plan.kcal).toBe(shown);
    expect((await call("GET", `/health/weights?startDate=${before(today, 29)}&endDate=${today}`)).weights).toEqual(weights.weights);
  });

  await test.step("o Resumo acompanha", async () => {
    await page.goto("/health");
    if (mobile) await page.getByRole("tab", { name: /^Peso/ }).click();
    await expect(page.getByText(/^Meta 75,0 kg/)).toBeVisible();
  });
});
