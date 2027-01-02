import { defineConfig, devices } from "@playwright/test";

// scripts/e2e.sh points here at the disposable environment behind Nginx; without it, the suite uses the Vite dev server.
const DEPLOYED_URL = process.env.E2E_BASE_URL;
const BASE_URL = DEPLOYED_URL ?? "http://localhost:5173";

export default defineConfig({
  testDir: "./e2e",
  testIgnore: ["**/visual/**", "**/accessibility/**"],
  globalSetup: "./e2e/global-setup.ts",
  timeout: 60_000,
  expect: { timeout: 10_000 },
  retries: 0,
  use: {
    baseURL: BASE_URL,
    // The disposable environment signs its own certificate.
    ignoreHTTPSErrors: Boolean(DEPLOYED_URL),
    locale: "pt-BR",
    timezoneId: "America/Sao_Paulo",
    trace: "retain-on-failure",
  },
  // Servidor de dev local (reaproveitado quando já está no ar).
  webServer: DEPLOYED_URL ? undefined : {
    command: "bun run dev",
    url: BASE_URL,
    reuseExistingServer: !process.env.CI,
    timeout: 120_000,
  },
  projects: [
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], viewport: { width: 1440, height: 900 } },
    },
    {
      name: "mobile",
      use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 } },
    },
  ],
});
