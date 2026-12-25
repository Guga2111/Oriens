import AxeBuilder from "@axe-core/playwright";
import { expect, type Page, type TestInfo } from "@playwright/test";
import { showAll } from "../visual/fixtures";
import { exceptions } from "./exceptions";

const WCAG = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22a", "wcag22aa"];

/** Fails on a violation outside the exceptions of this screen, and on an exception that no longer occurs. */
export async function expectAccessible(page: Page, screen: string, testInfo: TestInfo) {
  // A skeleton passes almost every rule: the screen must have finished loading.
  await expect(page.locator(".animate-pulse, .animate-spin")).toHaveCount(0);
  await page.evaluate(() => document.fonts.ready);
  // A pointer left over a control would test its hover colour.
  await page.mouse.move(-1, -1);
  // axe skips the contrast and size of what is scrolled out of view. A dialog takes 90% of the viewport, so the
  // first growth still leaves some of it hidden.
  await showAll(page);
  await showAll(page);

  const { violations } = await new AxeBuilder({ page }).withTags(WCAG).analyze();
  const accepted = exceptions
    .filter(({ screen: name, projects, platform }) => name === screen
      && (!projects || projects.includes(testInfo.project.name)) && (!platform || platform === process.platform))
    .map((exception) => ({ ...exception, occurs: false }));
  const unexpected: string[] = [];
  for (const { id, impact, help, helpUrl, nodes } of violations) {
    for (const { target, html } of nodes) {
      const selector = target.join(" ");
      const element = page.locator(selector);
      const matches = await Promise.all(accepted.map(({ rule, elements }) =>
        rule === id && element.evaluate((node, css) => node.matches(css), elements)));
      const index = matches.indexOf(true);
      if (index >= 0) accepted[index].occurs = true;
      else unexpected.push(`${id} (${impact}): ${help}\n  ${selector}\n  ${html}\n  ${helpUrl}`);
    }
  }
  expect.soft(unexpected, `Violações novas em "${screen}"`).toEqual([]);
  const stale = accepted.filter(({ occurs }) => !occurs).map(({ rule, elements }) => `${rule} em ${elements}`);
  expect.soft(stale, `Exceções que não ocorrem mais em "${screen}": remova de exceptions.ts`).toEqual([]);
}
