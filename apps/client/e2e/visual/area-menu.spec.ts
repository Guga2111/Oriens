import { expect, test, type Page } from "@playwright/test";
import { prepareVisualPage } from "./fixtures";
import { routeHealth } from "./health-fixtures";

const NEUTRAL = "rgba(0, 0, 0, 0)";
const AREAS = ["Trabalho", "Finanças", "Métricas", "Lazer", "Configurações"];
const AREAS_WITH_HEALTH = [...AREAS.slice(0, 4), "Saúde", "Configurações"];

const isMobile = (page: Page) => page.viewportSize()!.width < 640;
const themeOf = (colorScheme: string | null | undefined) => (colorScheme === "dark" ? "dark" : "light");
const drawerOf = (page: Page) => page.getByRole("dialog", { name: "Navegação Oriens" });
const railOf = (page: Page) => page.getByRole("navigation", { name: "Contextos" });

async function openDrawer(page: Page) {
  await page.getByRole("button", { name: "Alternar menu de navegação" }).click();
  await drawerOf(page).evaluate((sheet) => Promise.all(sheet.getAnimations().map(({ finished }) => finished)));
  // The pointer rests on the button, where the first area now is, and would show its hover.
  await page.mouse.move(-1, -1);
}

/** The fill each area shows: its own, or the indicator's when that is the one behind the icon. */
const fills = (page: Page) => railOf(page).evaluate((rail) => {
  const pill = rail.querySelector(".t-slide-pill");
  return [...rail.querySelectorAll("a")].map((link) => {
    const icon = link.querySelector("span")!;
    const [a, b] = [icon.getBoundingClientRect(), pill?.getBoundingClientRect()];
    const covered = b && Math.abs(a.x - b.x) < 1 && Math.abs(a.y - b.y) < 1 && Math.abs(a.width - b.width) < 1;
    return getComputedStyle(covered ? pill! : icon).backgroundColor;
  });
});

async function expectCurrent(page: Page, areas: string[], current: string, token: "primary" | "accent") {
  const color = await page.evaluate((name) => {
    const probe = document.body.appendChild(document.createElement("i"));
    probe.style.backgroundColor = `hsl(var(--${name}))`;
    const { backgroundColor } = getComputedStyle(probe);
    probe.remove();
    return backgroundColor;
  }, token);
  const links = railOf(page).getByRole("link");
  await expect(links).toHaveCount(areas.length);
  for (const [index, name] of areas.entries()) await expect(links.nth(index)).toHaveAccessibleName(name);
  await expect(railOf(page).locator("[aria-current=page]")).toHaveAccessibleName(current);
  await expect.poll(() => fills(page)).toEqual(areas.map((name) => (name === current ? color : NEUTRAL)));
}

test("no celular, a área atual é laranja e as outras são neutras, na ida e na volta à Saúde", async ({ page, colorScheme }) => {
  test.skip(!isMobile(page), "Menu do celular");
  const theme = themeOf(colorScheme);
  await prepareVisualPage(page, theme, true);
  await routeHealth(page);
  await page.goto("/health");

  await openDrawer(page);
  await expectCurrent(page, AREAS_WITH_HEALTH, "Saúde", "primary");
  await expect(railOf(page)).toHaveScreenshot("area-menu.png");

  await railOf(page).getByRole("link", { name: "Trabalho" }).click();
  await expect(page).toHaveURL(/\/home$/);
  await expect(drawerOf(page)).toBeHidden();
  await openDrawer(page);
  await expectCurrent(page, AREAS_WITH_HEALTH, "Trabalho", "primary");

  // Back by keyboard, which has to show where the focus is. The menu opens on "Esconder menu", right after the areas.
  const health = railOf(page).getByRole("link", { name: "Saúde" });
  for (let i = 0; i < 10 && !(await health.evaluate((link) => link === document.activeElement)); i++) await page.keyboard.press("Shift+Tab");
  await expect(health).toBeFocused();
  await expect(health).not.toHaveCSS("box-shadow", "none");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/health$/);
  await expect(drawerOf(page)).toBeHidden();
  await openDrawer(page);
  await expectCurrent(page, AREAS_WITH_HEALTH, "Saúde", "primary");
});

for (const motion of ["no-preference", "reduce"] as const) {
  test(`a troca de área no celular ${motion === "reduce" ? "vai direto com movimento reduzido" : "desliza o laranja"}`, async ({ page, colorScheme }) => {
    test.skip(!isMobile(page), "Menu do celular");
    await prepareVisualPage(page, themeOf(colorScheme), true);
    await page.emulateMedia({ reducedMotion: motion });
    await page.goto("/home");
    await openDrawer(page);
    await expect(railOf(page)).toHaveAttribute("data-slide", "ready");
    await railOf(page).locator(".t-slide-pill").evaluate((pill) => {
      pill.addEventListener("transitionend", ({ propertyName, elapsedTime }) => {
        document.body.dataset.slid = `${propertyName} ${elapsedTime}`;
      }, { once: true });
    });
    await railOf(page).getByRole("link", { name: "Lazer" }).click();
    await expect(drawerOf(page)).toBeHidden();
    const slid = await page.evaluate(() => document.body.dataset.slid);
    expect(slid).toBe(motion === "reduce" ? undefined : "transform 0.25");
  });
}

// A tap while the menu still slides out must not be undone by the menu that is leaving (radix-ui/primitives#4494).
test("no celular, o menu reabre logo depois de fechar", async ({ page, colorScheme }) => {
  test.skip(!isMobile(page), "Menu do celular");
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/home");
  await openDrawer(page);
  await page.keyboard.press("Escape");
  await openDrawer(page);
  await expect(drawerOf(page)).toHaveAttribute("data-state", "open");
});

test("com a Saúde desligada, o menu do celular só tem as outras áreas", async ({ page, colorScheme }) => {
  test.skip(!isMobile(page), "Menu do celular");
  const theme = themeOf(colorScheme);
  await prepareVisualPage(page, theme, true);
  await page.goto("/home");
  await openDrawer(page);
  await expectCurrent(page, AREAS, "Trabalho", "primary");
});

test("no desktop, o trilho marca a área atual só com o cinza", async ({ page, colorScheme }) => {
  test.skip(isMobile(page), "Trilho do desktop");
  const theme = themeOf(colorScheme);
  await prepareVisualPage(page, theme, true);
  await routeHealth(page);
  await page.goto("/health");
  await expectCurrent(page, AREAS_WITH_HEALTH, "Saúde", "accent");
  await expect(railOf(page).locator(".t-slide-pill")).toHaveCount(0);
});
