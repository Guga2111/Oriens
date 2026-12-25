import { expect, test, type Page } from "@playwright/test";
import type { Theme } from "../../src/types/settings";
import { prepareVisualPage } from "./fixtures";

const BACKGROUND = { light: "rgb(242, 242, 243)", dark: "rgb(15, 15, 16)" };

/** Opens Settings with the preference already cached, recording the theme from the first frame on. */
async function open(page: Page, theme: Theme) {
  await prepareVisualPage(page, theme, true);
  await page.addInitScript((theme) => {
    localStorage.setItem("oriens-user-preferences", JSON.stringify({ theme, notifications: false, sound: false }));
    const seen = new Set<string>();
    Object.assign(window, { seenThemes: seen });
    const record = () => {
      if (document.body) seen.add(`${document.documentElement.className} ${getComputedStyle(document.body).backgroundColor}`);
      requestAnimationFrame(record);
    };
    requestAnimationFrame(record);
  }, theme);
  await page.route("**/visual-api/integrations/mcp/**", (route) => route.fulfill({ status: 503, json: {} }));
  // The API answers late: until then only the script of index.html can have chosen the theme.
  let answer = () => {};
  const held = new Promise<void>((resolve) => { answer = resolve; });
  await page.route("**/visual-api/auth/csrf", async (route) => { await held; await route.fallback(); });
  await page.goto("/config");
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  const beforeApi = await seenThemes(page);
  answer();
  await expect(page.getByRole("group", { name: "Tema" })).toBeVisible();
  return beforeApi;
}

const seenThemes = (page: Page) => page.evaluate(() => [...(window as unknown as { seenThemes: Set<string> }).seenThemes]);

test("com Sistema, a carga já nasce no tema do aparelho e a troca vale na hora", async ({ page, colorScheme }) => {
  const [device, other] = colorScheme === "dark" ? (["dark", "light"] as const) : (["light", "dark"] as const);
  const expected = [`${device} ${BACKGROUND[device]}`];

  expect(await open(page, "system")).toEqual(expected);
  await expect(page.getByRole("radio", { name: "Sistema" })).toBeChecked();
  expect(await seenThemes(page)).toEqual(expected);

  await page.emulateMedia({ colorScheme: other });
  await expect(page.locator("html")).toHaveClass(other);
  await expect(page.locator("body")).toHaveCSS("background-color", BACKGROUND[other]);
  await page.emulateMedia({ colorScheme: device });
  await expect(page.locator("html")).toHaveClass(device);
});

test("a escolha fixa ignora o aparelho na carga e na troca", async ({ page, colorScheme }) => {
  const [device, chosen] = colorScheme === "dark" ? (["dark", "light"] as const) : (["light", "dark"] as const);
  const expected = [`${chosen} ${BACKGROUND[chosen]}`];

  expect(await open(page, chosen)).toEqual(expected);
  await page.emulateMedia({ colorScheme: chosen });
  await page.emulateMedia({ colorScheme: device });
  await page.evaluate(() => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))));
  expect(await seenThemes(page)).toEqual(expected);
});
