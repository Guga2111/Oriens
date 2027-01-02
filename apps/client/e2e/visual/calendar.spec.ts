import { expect, test } from "@playwright/test";
import { routeDiet } from "./diet-fixtures";
import { prepareVisualPage } from "./fixtures";

test("calendário pelo teclado: dias, semanas, meses, escolha, Esc e retorno do foco", async ({ page, colorScheme }) => {
  const unexpected = await prepareVisualPage(page, colorScheme === "dark" ? "dark" : "light", true);
  await routeDiet(page);
  await page.goto("/health/nutrition");
  const trigger = page.getByRole("button", { name: /^Escolher o dia:/ });
  const grid = page.getByRole("grid");
  await trigger.focus();
  await page.keyboard.press("Enter");
  const focused = grid.locator("button:focus");
  await expect(focused).toHaveAccessibleName("Hoje, sexta-feira, 25 de dezembro de 2026, selecionado");

  for (const [key, name] of [
    ["ArrowLeft", "quinta-feira, 24 de dezembro de 2026"],
    ["ArrowUp", "quinta-feira, 17 de dezembro de 2026"],
    ["ArrowRight", "sexta-feira, 18 de dezembro de 2026"],
    ["Home", "domingo, 13 de dezembro de 2026"],
    ["End", "sábado, 19 de dezembro de 2026"],
    ["PageUp", "quinta-feira, 19 de novembro de 2026"],
    ["PageDown", "sábado, 19 de dezembro de 2026"],
    ["ArrowUp", "sábado, 12 de dezembro de 2026"],
    ["ArrowDown", "sábado, 19 de dezembro de 2026"],
  ]) {
    await page.keyboard.press(key);
    await expect(focused).toHaveAccessibleName(name);
  }
  // Keyboard focus is visible, and the whole calendar fits the screen.
  expect(await focused.evaluate((day) => getComputedStyle(day).boxShadow)).not.toBe("none");
  const box = (await page.getByRole("dialog").filter({ has: grid }).boundingBox())!;
  expect(box.x).toBeGreaterThanOrEqual(0);
  expect(box.x + box.width).toBeLessThanOrEqual(page.viewportSize()!.width);

  await page.keyboard.press("Escape");
  await expect(grid).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText("Hoje");

  await page.keyboard.press("Enter");
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("Enter");
  await expect(grid).toBeHidden();
  await expect(trigger).toBeFocused();
  await expect(trigger).toContainText("24 dez");
  expect(unexpected).toEqual([]);
});

test("calendário com o mouse: os botões de mês respondem ao clique", async ({ page, colorScheme }) => {
  await prepareVisualPage(page, colorScheme === "dark" ? "dark" : "light", true);
  await routeDiet(page);
  await page.goto("/health/nutrition");
  await page.getByRole("button", { name: /^Escolher o dia:/ }).click();
  await page.getByRole("button", { name: "Mês anterior" }).click();
  await expect(page.getByRole("grid", { name: "novembro 2026" })).toBeVisible();
  await page.getByRole("button", { name: "Próximo mês" }).click();
  await expect(page.getByRole("grid", { name: "dezembro 2026" })).toBeVisible();
});
