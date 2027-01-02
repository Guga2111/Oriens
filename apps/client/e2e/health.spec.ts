import { expect, test } from "@playwright/test";
import { registerTestAccount, signInToApi } from "./global-setup";
import { openSession } from "./helpers";

// #327: the first steps, the weighing and the water against the real API, with an account of its own.
test("primeiros passos, pesagem e água chegam ao Resumo da Saúde", async ({ page }, testInfo) => {
  const mobile = testInfo.project.name === "mobile";
  const { email, password } = await registerTestAccount();
  await openSession(page, await signInToApi(email, password));
  await page.goto("/health");

  const about = page.getByRole("dialog", { name: "Sobre você" });
  await about.getByRole("button", { name: "Agora não" }).click();
  await expect(about).toBeHidden();
  await page.reload();
  await expect(page.getByText("Nenhum treino para hoje")).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  // A small person with a fast pace: the calories stop at the minimum.
  await page.getByRole("button", { name: "Definir metas" }).click();
  await about.getByRole("radio", { name: "Feminino" }).click();
  await about.getByRole("spinbutton", { name: "Ano" }).press("ArrowDown");
  await about.getByLabel("Altura").fill("160");
  await about.getByLabel("Peso de hoje").fill("60");
  await about.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: /^Pouca/ }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await page.getByRole("radio", { name: "Perder" }).click();
  await page.getByLabel("Peso desejado").fill("40");
  await page.getByRole("radio", { name: "0,5 kg" }).click();
  await page.getByRole("button", { name: "Continuar" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "a meta mínima é 47,4 kg" })).toBeVisible();
  await page.getByLabel("Peso desejado").fill("55");
  await page.getByRole("button", { name: "Continuar" }).click();
  const plan = page.getByRole("dialog", { name: "Seu plano" });
  await expect(plan.getByLabel("Calorias por dia")).toHaveValue("1.200");
  await expect(plan.getByText(/Paramos em 1.200 kcal/)).toBeVisible();
  await plan.getByRole("button", { name: "Salvar e ver o tour" }).click();

  const tour = page.getByRole("dialog", { name: "Resumo: como está o seu dia" });
  await expect(tour).toBeVisible();
  await tour.getByRole("button", { name: "Próximo" }).click();
  await expect(page.getByRole("dialog", { name: "Treinos: sua ficha pronta" })).toBeVisible();
  await expect(page).toHaveURL(/\/health\/workouts$/);
  await page.getByRole("dialog", { name: "Treinos: sua ficha pronta" }).getByRole("button", { name: "Próximo" }).click();
  await expect(page.getByRole("dialog", { name: "Dieta: marque o que comeu" })).toBeVisible();
  await expect(page).toHaveURL(/\/health\/nutrition$/);
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Abrir tour guiado" })).toBeFocused();
  await page.reload();
  await expect(page.getByText("de 1.200", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toBeHidden();

  // Two intentions, one of them a double click: 750 ml.
  await page.getByRole("button", { name: "Adicionar 250 ml de água" }).dblclick();
  // The notice stays while the pointer is on it, and on a phone it may cover the next button.
  await page.getByRole("button", { name: "Fechar aviso" }).click();
  await page.getByRole("button", { name: "Adicionar 500 ml de água" }).click();
  await expect(page.getByText("0,75 L", { exact: true }).last()).toBeVisible();

  if (mobile) await page.getByRole("tab", { name: /^Peso/ }).click();
  await expect(page.getByText("Balança 60,0 kg, hoje")).toBeVisible();
  await page.getByRole("button", { name: "Pesar" }).click();
  const weigh = page.getByRole("dialog", { name: "Registrar pesagem" });
  await expect(weigh.getByText("corrige a pesagem de hoje")).toBeVisible();
  const ruler = weigh.getByRole("slider", { name: "Régua de peso" });
  await ruler.press("ArrowRight");
  await expect(weigh.getByLabel("Peso na balança, em quilos")).toHaveValue("60,1");
  // hover waits for the drawer to stop moving.
  await ruler.hover();
  const box = (await ruler.boundingBox())!;
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2 - 50, box.y + box.height / 2, { steps: 5 });
  await page.mouse.up();
  await expect(weigh.getByLabel("Peso na balança, em quilos")).toHaveValue("60,6");
  await weigh.getByRole("button", { name: "Salvar pesagem" }).click();
  await expect(weigh).toBeHidden();
  await expect(page.getByText("Balança 60,6 kg, hoje")).toBeVisible();
});
