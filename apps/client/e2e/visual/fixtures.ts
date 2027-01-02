import { fileURLToPath } from "node:url";
import { expect, type Locator, type Page, type Route } from "@playwright/test";
import type { UserPreferences, Theme } from "../../src/types/settings";
import type { DayResponse, PlanningCount } from "../../src/types/work";
import type { Schema } from "../../src/api/schema";

const now = new Date("2026-11-25T15:00:00Z");
const date = "2026-11-25";
const timezone = "America/Recife";
// The client asks /auth/me for the session; all API requests terminate in fixtures.
const sessionUser = {
  id: 1,
  name: "Conta visual",
  email: "visual@oriens.test",
  profileImageUrl: null,
  phoneNumber: null,
  userPreferences: null,
  createdAt: "2026-11-01T12:00:00Z",
  role: "USER",
} satisfies Schema<"UserView">;

export async function prepareVisualPage(page: Page, theme: Theme, authenticated = false) {
  await page.clock.setFixedTime(now);
  await page.addInitScript((theme) => {
    localStorage.setItem("oriens-theme", theme);
  }, theme);

  const api = new Map<string, unknown>([
    ["/auth/csrf", { registrationEnabled: true } satisfies Schema<"CsrfView">],
    ["/user/1", { profileImageUrl: null, phoneNumber: null }],
    ["/user/1/preferences", { theme, notifications: false, sound: false } satisfies UserPreferences],
    ["/project/user/1/sidebar", []],
    ["/project/user/1", { content: [], totalElements: 0, totalPages: 0 }],
    ["/task/user/1", { date, timezone, planned: [], previousPlans: [], deadlineAttention: [], completed: [] } satisfies DayResponse],
    ["/task/user/1/planning-count", { date, activeCount: 0, completedCount: 0 } satisfies PlanningCount],
    ["/task-labels/user/1", []],
    ["/notifications/user/1/last-notifications", []],
    ["/goals/user/1/tree", { windowDays: 28, timezone, goals: [] }],
    ["/habits/user/1/occurrences", { timezone, startDate: date, endDate: date, items: [] }],
  ]);

  const unexpected: string[] = [];
  async function routeVisualRequest(route: Route) {
    const { origin, hostname, pathname } = new URL(route.request().url());
    if (hostname === "fonts.googleapis.com" && pathname === "/css2") {
      return route.fulfill({
        contentType: "text/css",
        body: "@font-face { font-family: Inter; font-weight: 100 900; src: url('https://fonts.gstatic.com/inter-latin.woff2') format('woff2'); }",
      });
    }
    if (hostname === "fonts.gstatic.com" && pathname === "/inter-latin.woff2") {
      return route.fulfill({
        path: fileURLToPath(new URL("./fixtures/inter-latin.woff2", import.meta.url)),
        headers: { "access-control-allow-origin": "*" },
        contentType: "font/woff2",
      });
    }
    if (origin === "http://127.0.0.1:4179") {
      if (!pathname.startsWith("/visual-api/")) return route.continue();
      const endpoint = pathname.slice("/visual-api".length);
      if (endpoint === "/auth/me") {
        return authenticated ? route.fulfill({ json: sessionUser }) : route.fulfill({ status: 401, json: {} });
      }
      if (route.request().method() === "GET" && api.has(endpoint)) {
        return route.fulfill({ json: api.get(endpoint) });
      }
    }
    unexpected.push(`${route.request().method()} ${origin}${pathname}`);
    return route.abort();
  }

  await page.route("**/*", routeVisualRequest);
  return unexpected;
}

/** Waits for what comes after timers, such as the failure that only shows after the retries of a query, without living them. */
export const skipTimersUntil = (page: Page, shown: Locator, visible = true) => expect(async () => {
  await page.clock.fastForward(5_000);
  await expect(shown).toBeVisible({ visible, timeout: 50 });
}).toPass({ intervals: [50], timeout: 20_000 });

/** The shell scrolls inside its panel: grow the viewport by what is hidden so the whole screen is visible. */
export async function showAll(page: Page) {
  const hidden = await page.evaluate(() => Math.max(0, ...[...document.querySelectorAll("*")]
    .filter((element) => ["auto", "scroll"].includes(getComputedStyle(element).overflowY))
    .map((element) => element.scrollHeight - element.clientHeight)));
  const viewport = page.viewportSize()!;
  await page.setViewportSize({ ...viewport, height: viewport.height + hidden });
}
