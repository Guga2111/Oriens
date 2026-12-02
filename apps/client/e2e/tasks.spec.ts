import { expect, test } from "@playwright/test";
import { createTaskFromToday, login } from "./helpers";

// P1.1: concluir, marcar em andamento e voltar para a fazer (D9).
test("cria, conclui e alterna o status de uma tarefa", async ({ page }) => {
  await login(page);

  const title = `Tarefa E2E ${Date.now()}`;
  await createTaskFromToday(page, title);

  const row = page.getByRole("listitem").filter({ hasText: title });
  await expect(row).toBeVisible();

  // Concluir: PENDING → CONCLUDED.
  const [concludeResp] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === "PATCH" && /\/task\/\d+$/.test(r.url())
    ),
    row.getByRole("checkbox", { name: `Concluir ${title}` }).click(),
  ]);
  expect(concludeResp.ok()).toBe(true);
  expect(concludeResp.request().postDataJSON()).toMatchObject({
    status: "CONCLUDED",
  });
  await expect(row.getByText(title, { exact: true })).toHaveClass(
    /line-through/
  );

  // Recarrega para sair de qualquer refetch em andamento antes do menu.
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 2, name: "Manhã" })
  ).toBeVisible();
  let currentRow = page.getByRole("listitem").filter({ hasText: title });
  await expect(currentRow.getByText(title, { exact: true })).toHaveClass(
    /line-through/
  );

  // Voltar para a fazer: CONCLUDED → PENDING.
  await currentRow
    .getByRole("button", { name: `Ações da tarefa ${title}` })
    .click();
  const [reopenResp] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === "PATCH" && /\/task\/\d+$/.test(r.url())
    ),
    page.getByRole("menuitem", { name: "Voltar para a fazer" }).click(),
  ]);
  expect(reopenResp.ok()).toBe(true);
  expect(reopenResp.request().postDataJSON()).toMatchObject({
    status: "PENDING",
  });
  await expect(currentRow.getByText(title, { exact: true })).not.toHaveClass(
    /line-through/
  );

  await page.reload();
  await expect(
    page.getByRole("heading", { level: 2, name: "Manhã" })
  ).toBeVisible();
  currentRow = page.getByRole("listitem").filter({ hasText: title });

  // Marcar como em andamento: PENDING → ON_DOING.
  await currentRow
    .getByRole("button", { name: `Ações da tarefa ${title}` })
    .click();
  const [doingResp] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === "PATCH" && /\/task\/\d+$/.test(r.url())
    ),
    page.getByRole("menuitem", { name: "Marcar como em andamento" }).click(),
  ]);
  expect(doingResp.ok()).toBe(true);
  expect(doingResp.request().postDataJSON()).toMatchObject({
    status: "ON_DOING",
  });
  await expect(
    currentRow.getByText("Em andamento", { exact: true })
  ).toBeVisible();
  await expect(
    currentRow.getByRole("checkbox", {
      name: `Concluir ${title} (em andamento)`,
    })
  ).toHaveAttribute("aria-checked", "mixed");

  // ON_DOING persiste após recarregar.
  await page.reload();
  await expect(
    page.getByRole("heading", { level: 2, name: "Manhã" })
  ).toBeVisible();
  currentRow = page.getByRole("listitem").filter({ hasText: title });
  await expect(
    currentRow.getByText("Em andamento", { exact: true })
  ).toBeVisible();

  // E volta para a fazer pelo menu.
  await currentRow
    .getByRole("button", { name: `Ações da tarefa ${title}` })
    .click();
  const [backResp] = await Promise.all([
    page.waitForResponse(
      (r) => r.request().method() === "PATCH" && /\/task\/\d+$/.test(r.url())
    ),
    page.getByRole("menuitem", { name: "Voltar para a fazer" }).click(),
  ]);
  expect(backResp.ok()).toBe(true);
  await expect(
    currentRow.getByText("Em andamento", { exact: true })
  ).toBeHidden();
});
