import { expect, test } from "@playwright/test";
import { createTaskFromToday, login } from "./helpers";

test("semana em 1440: cabeçalho do dia leva à visão dia", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "Cobertura de 1440/1024 no projeto desktop"
  );

  await login(page);
  const title = `Revisar pull request de requisições urgentíssimas ${Date.now()}`;
  await createTaskFromToday(page, title);

  await page.getByRole("radio", { name: "Ver semana" }).click();
  await expect(
    page.getByRole("region", { name: "Grade semanal" })
  ).toBeVisible();

  const todayHeader = page.locator('button[aria-current="date"]');
  await expect(todayHeader).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();

  await todayHeader.click();

  await expect(page.getByRole("radio", { name: "Ver dia" })).toBeChecked();
  await expect(
    page.getByRole("heading", { level: 2, name: "Manhã" })
  ).toBeVisible();
  await expect(page.getByText(title, { exact: true })).toBeVisible();
});

test("semana em 1024: a grade cabe na largura sem rolar a página", async ({
  page,
}, testInfo) => {
  test.skip(
    testInfo.project.name !== "desktop",
    "Cobertura de 1440/1024 no projeto desktop"
  );

  await page.setViewportSize({ width: 1024, height: 768 });
  await login(page);
  await page.getByRole("radio", { name: "Ver semana" }).click();

  const region = page.getByRole("region", { name: "Grade semanal" });
  await expect(region).toBeVisible();

  // A página não rola na horizontal.
  const pageScroll = await page.evaluate(() => {
    const root = document.scrollingElement!;
    return { scrollWidth: root.scrollWidth, clientWidth: root.clientWidth };
  });
  expect(pageScroll.scrollWidth).toBeLessThanOrEqual(pageScroll.clientWidth);

  const scroll = await region.evaluate((element) => ({
    scrollWidth: element.scrollWidth,
    clientWidth: element.clientWidth,
  }));
  // Desde 3b8f3de a grade usa colunas com min-w-0 e cabe na largura, sem rolagem interna.
  expect(scroll.scrollWidth).toBeLessThanOrEqual(scroll.clientWidth);
});
