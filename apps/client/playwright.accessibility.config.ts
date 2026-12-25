import { defineConfig } from "@playwright/test";
import visual from "./playwright.visual.config";

const sizes = [
  { name: "390", viewport: { width: 390, height: 844 } },
  { name: "768", viewport: { width: 768, height: 1024 } },
  { name: "desktop", viewport: { width: 1440, height: 900 } },
];

// Same simulated API and dev server as the visual suite; without screenshots, tests can run in parallel.
export default defineConfig({
  ...visual,
  testDir: "./e2e/accessibility",
  fullyParallel: true,
  workers: process.env.CI ? "100%" : "50%",
  outputDir: "./test-results/accessibility",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-accessibility" }]],
  // The failure message names the rule and the element; a trace of every test would only cost time.
  use: { ...visual.use, trace: "off" },
  projects: sizes.flatMap(({ name, viewport }) =>
    (["light", "dark"] as const).map((colorScheme) => ({
      name: `${name}-${colorScheme}`,
      use: { viewport, colorScheme, deviceScaleFactor: 1 },
    })),
  ),
});
