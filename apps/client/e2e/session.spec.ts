import { createHash, randomBytes } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";
import { login } from "./helpers";
import { registerTestAccount, sessionsEnabled } from "./global-setup";

// ADR 018 / #196: the SPA signs in by an HttpOnly session cookie with CSRF, and keeps no token.
const API_BASE_URL = process.env.E2E_API_BASE_URL ?? "http://localhost:8080";
const MCP_REDIRECT = process.env.E2E_MCP_REDIRECT ?? "http://127.0.0.1/callback";
// The API accepts plain HTTP only on 127.0.0.1 as MCP issuer and frontend, so this flow uses that host.
const MCP_ORIGIN = process.env.E2E_MCP_ORIGIN ?? "http://127.0.0.1:5173";
const isSession = (name: string) => name.endsWith("ORIENS_SESSION");

/** Everything script can read in the page: no JWT-shaped value and no session cookie. */
async function scriptVisibleSecrets(page: Page) {
  return page.evaluate(() => ({
    storage: Object.entries(localStorage).filter(([key, value]) => key === "authToken" || /^ey[\w-]+\.[\w-]+\./.test(value)),
    cookie: document.cookie,
  }));
}

test.describe("sessão por cookie (session-enabled=true)", () => {
  test.beforeAll(async () => {
    test.skip(!(await sessionsEnabled()), "API com oriens.auth.session-enabled=false");
  });

  test("entra por cookie HttpOnly, apaga o token residual e não expõe credencial ao script", async ({ page, context }) => {
    await page.addInitScript(() => {
      if (!sessionStorage.getItem("seeded")) {
        sessionStorage.setItem("seeded", "1");
        // Token-shaped residue from the previous version, assembled so the literal is not a secret.
        localStorage.setItem("authToken", [btoa('{"alg":"none"}'), btoa('{"userId":1}'), "residual"].join("."));
      }
    });
    // Credentials force the sign-in through the UI instead of the shared session.
    await login(page, { email: process.env.E2E_EMAIL!, password: process.env.E2E_PASSWORD! });

    const session = (await context.cookies()).find((cookie) => isSession(cookie.name));
    expect(session).toMatchObject({ httpOnly: true, sameSite: "Lax", path: "/" });
    const visible = await scriptVisibleSecrets(page);
    expect(visible.storage).toEqual([]);
    expect(visible.cookie).not.toContain("ORIENS_SESSION");
    expect(visible.cookie).toMatch(/XSRF-TOKEN=/);

    // A reload restores the user by GET /auth/me.
    await page.reload();
    await expect(page.getByRole("heading", { level: 2, name: "Manhã" })).toBeVisible();
  });

  test("volta para /auth quando a sessão termina no servidor", async ({ page, context }) => {
    await login(page);
    const session = (await context.cookies()).find((cookie) => isSession(cookie.name))!;
    await context.clearCookies({ name: session.name });

    // Client-side navigation, without a reload: the next API call answers 401 and the guard sends to the login.
    await page.evaluate(() => {
      history.pushState({}, "", "/config");
      dispatchEvent(new PopStateEvent("popstate"));
    });
    await page.waitForURL("**/auth");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
  });

  test("sair encerra a sessão no servidor, não só na aba", async ({ page, context, request }) => {
    // Logout ends every session of the account (ADR 018), so it must not sign out the shared E2E account
    // that the tests running in parallel use.
    await login(page, await registerTestAccount());
    const session = (await context.cookies()).find((cookie) => isSession(cookie.name))!;

    await page.getByRole("button", { name: "Menu da conta" }).click();
    // Sair reaches /auth twice: first by the route guard, then by a full reload (AuthContext.leave). Wait for the
    // reload, or it interrupts the next navigation.
    const reload = page.waitForRequest((r) => r.isNavigationRequest() && new URL(r.url()).pathname === "/auth");
    await page.getByRole("menuitem", { name: "Sair" }).click();
    await reload;
    await page.waitForLoadState("load");
    expect((await context.cookies()).some((cookie) => isSession(cookie.name))).toBe(false);

    // Replaying the old cookie no longer authenticates: the row was deleted.
    const replay = await request.get(`${API_BASE_URL}/auth/me`, { headers: { Cookie: `${session.name}=${session.value}` } });
    expect(replay.status()).toBe(401);
    // A fresh tab of the same browser is not signed in either. It avoids a late navigation of the tab that
    // signed out, and the guard redirects while /tasks may still be loading, so wait only for the commit.
    const fresh = await context.newPage();
    await fresh.goto("/tasks", { waitUntil: "commit" });
    await fresh.waitForURL("**/auth");
  });

  test("esconde o cadastro quando a API responde registrationEnabled=false", async ({ page }) => {
    // Development keeps sign-up open; the answer is rewritten as production sends it (D17).
    await page.route("**/api/auth/csrf", async (route) => {
      const response = await route.fetch();
      await route.fulfill({ response, json: { ...(await response.json()), registrationEnabled: false } });
    });
    await page.goto("/auth");
    await expect(page.getByRole("button", { name: "Entrar" })).toBeVisible();
    await expect(page.getByRole("tab", { name: "Registrar" })).toHaveCount(0);
    await expect(page.getByText("Faça login para começar")).toBeVisible();
  });

  test("cadastro aberto cria a conta e entra pela sessão", async ({ page }) => {
    const email = `e2e-ui-${Date.now()}-${randomBytes(3).toString("hex")}@oriens.test`;
    const password = `E2e!${randomBytes(12).toString("hex")}`;
    await page.goto("/auth");
    await page.getByRole("tab", { name: "Registrar" }).click();
    await page.getByLabel("Nome completo").fill("Conta E2E cadastro");
    await page.locator("#register-email").fill(email);
    await page.locator("#register-password").fill(password);
    await page.locator("#register-confirm-password").fill(password);
    await page.getByLabel(/Eu li e concordo/).click();
    await page.getByRole("button", { name: "Criar conta" }).click();
    await page.waitForURL("**/tasks");
    expect((await scriptVisibleSecrets(page)).storage).toEqual([]);
  });

  test("conclui o consentimento MCP pela sessão e o cliente troca o código por token", async ({ page, request }) => {
    const metadata = await request.get(`${API_BASE_URL}/.well-known/oauth-protected-resource/mcp`);
    test.skip(!metadata.ok(), "API sem ORIENS_MCP_ENABLED");
    const { resource } = await metadata.json();
    const verifier = randomBytes(48).toString("base64url");
    const challenge = createHash("sha256").update(verifier).digest("base64url");
    const authorize = new URLSearchParams({
      response_type: "code", client_id: "oriens-codex", redirect_uri: MCP_REDIRECT, scope: "mcp:context projects:read",
      state: "e2e-state", resource, code_challenge: challenge, code_challenge_method: "S256",
    });
    let callback: URL | undefined;
    await page.route(`${MCP_REDIRECT}**`, async (route) => {
      callback = new URL(route.request().url());
      await route.fulfill({ contentType: "text/plain", body: "callback" });
    });

    // Signed out: the bridge sends to /config?mcpFlow=<id>, the guard to /auth, and the login resumes the flow.
    await page.goto(`${MCP_ORIGIN}/oauth2/authorize?${authorize}`);
    await page.waitForURL(/\/auth\?mcpFlow=/);
    await page.locator("#login-email").fill(process.env.E2E_EMAIL!);
    await page.locator("#login-password").fill(process.env.E2E_PASSWORD!);
    await page.getByRole("button", { name: "Entrar" }).click();
    await page.waitForURL(/\/config\?mcpFlow=/);
    await expect(page.getByRole("heading", { name: "Autorizar conexão" })).toBeVisible();
    await page.getByRole("button", { name: "Autorizar conexão" }).click();

    await expect.poll(() => callback?.searchParams.get("state")).toBe("e2e-state");
    const code = callback!.searchParams.get("code");
    expect(code).toBeTruthy();
    const token = await request.post(`${API_BASE_URL}/oauth2/token`, {
      form: { grant_type: "authorization_code", code: code!, redirect_uri: MCP_REDIRECT, client_id: "oriens-codex", code_verifier: verifier, resource },
    });
    expect(token.status()).toBe(200);
    expect((await token.json()).access_token).toBeTruthy();
  });
});

test.describe("JWT legado (session-enabled=false)", () => {
  test.beforeAll(async () => {
    test.skip(await sessionsEnabled(), "API com oriens.auth.session-enabled=true");
  });

  test("detecta a flag desligada por /auth/csrf e entra pelo token legado", async ({ page }) => {
    const probe = page.waitForResponse((response) => response.url().endsWith("/auth/csrf"));
    await page.goto("/auth");
    expect([401, 404]).toContain((await probe).status());
    await login(page, await registerTestAccount());
    expect(await page.evaluate(() => localStorage.getItem("authToken"))).toMatch(/^ey/);
  });
});
