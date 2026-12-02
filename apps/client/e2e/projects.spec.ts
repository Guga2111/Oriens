import { expect, test } from "@playwright/test";
import { login } from "./helpers";

// E2E 4 da SPEC §15 (P0.0): criar um projeto com objetivo e alternar o objetivo.
test("cria projeto com objetivo e alterna o objetivo", async ({ page }) => {
  await login(page);
  await page.goto("/projects");

  const projectName = `Projeto E2E ${Date.now()}`;
  // Título único: desktop e mobile compartilham a conta no mesmo run.
  const objectiveTitle = `Objetivo E2E ${Date.now()}`;
  const dialog = page.getByRole("dialog", { name: "Novo projeto" });

  await page.getByRole("button", { name: "Novo projeto" }).click();
  await expect(dialog).toBeVisible();

  await dialog.getByRole("textbox", { name: "Título do Projeto" }).fill(projectName);
  await dialog.getByRole("button", { name: "Adicionar objetivo" }).click();
  await dialog.getByRole("textbox", { name: "Objetivo 1" }).fill(objectiveTitle);

  const [createResp] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === "POST" && r.url().includes("/project/user/")
    ),
    dialog.getByRole("button", { name: "Criar Projeto" }).click(),
  ]);
  expect(createResp.ok()).toBe(true);

  await expect(dialog).toBeHidden();
  const main = page.locator("main");
  const projectLink = main.getByRole("link", { name: projectName, exact: true });
  await expect(projectLink).toBeVisible();
  await expect(main.getByRole("list", { name: `Resumo de ${projectName}` })).toContainText("Objetivos concluídos: 0 de 1");

  // O cartão mostra só o resumo; o status do objetivo muda na aba Objetivos do projeto.
  await page.goto(`${await projectLink.getAttribute("href")}?tab=objectives`);
  await page.getByRole("button", { name: `Status de ${objectiveTitle}: Planejado` }).click();
  const [patchResp] = await Promise.all([
    page.waitForResponse(
      (r) =>
        r.request().method() === "PATCH" &&
        /\/objectives\/\d+$/.test(r.url())
    ),
    page.getByRole("menuitemradio", { name: "Concluído" }).click(),
  ]);
  expect(patchResp.ok()).toBe(true);
  expect(patchResp.request().postDataJSON()).toMatchObject({ status: "CONCLUDED" });
  await expect(page.getByRole("button", { name: `Status de ${objectiveTitle}: Concluído` })).toBeVisible();

  // De volta à lista, o resumo do projeto conta o objetivo concluído.
  await page.goto("/projects");
  await expect(main.getByRole("list", { name: `Resumo de ${projectName}` })).toContainText("Objetivos concluídos: 1 de 1");
});
