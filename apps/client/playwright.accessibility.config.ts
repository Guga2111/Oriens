import { defineConfig } from "@playwright/test";
import visual from "./playwright.visual.config";

const desktop = { width: 1440, height: 900 };

// Same simulated API and dev server as the visual suite; without screenshots, tests can run in parallel.
export default defineConfig({
  ...visual,
  testDir: "./e2e/accessibility",
  fullyParallel: true,
  workers: 4,
  outputDir: "./test-results/accessibility",
  reporter: [["list"], ["html", { open: "never", outputFolder: "playwright-report-accessibility" }]],
  // The failure message names the rule and the element; a trace of every test would only cost time.
  use: { ...visual.use, trace: "off" },
  // Dark changes colours, not layout: one size keeps the job within its time budget.
  projects: [
    { name: "390-light", use: { viewport: { width: 390, height: 844 }, colorScheme: "light", deviceScaleFactor: 1 } },
    { name: "768-light", use: { viewport: { width: 768, height: 1024 }, colorScheme: "light", deviceScaleFactor: 1 } },
    { name: "desktop-light", use: { viewport: desktop, colorScheme: "light", deviceScaleFactor: 1 } },
    { name: "desktop-dark", use: { viewport: desktop, colorScheme: "dark", deviceScaleFactor: 1 } },
  ],
});
