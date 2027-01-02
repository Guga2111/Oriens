import type { Page } from "@playwright/test";
import type { Schema } from "../../src/api/schema";
import type { AdminPage, AdminUser, SupportStats, SupportTicket, UserRoleTotals } from "../../src/types/admin";
import type { EntryDTO, Page as ResultPage, TagDTO } from "../../src/types/financial";
import type { McpConnection, McpEvent, McpPage, McpSetup } from "../../src/types/mcp";
import type { ActivityData, ActivityStreakData, FinanceData, PlanningData } from "../../src/types/statistics";
import { habitsSummary } from "../visual/today-habits-fixtures";

const period = { ...habitsSummary.period, partial: true };
const createdAt = "2026-11-10T12:00:00Z";

const tags: TagDTO[] = [
  { id: 1, name: "Salário", color: "#16A34A" },
  { id: 2, name: "Moradia", color: "#2563EB" },
  { id: 3, name: "Mercado", color: "#EA580C" },
];
const entry = { version: 0, kind: "STANDARD", isRecurring: false, recurrencePattern: null, recurrenceEndDate: null, createdAt } as const;
const entries: EntryDTO[] = [
  { ...entry, id: 1, amount: 5200, entryDate: "2026-11-05", description: "Salário de novembro", tagId: 1 },
  { ...entry, id: 2, amount: -1450, entryDate: "2026-11-10", description: "Aluguel", tagId: 2 },
  { ...entry, id: 3, amount: -386.4, entryDate: "2026-11-21", description: "Compras da semana", tagId: 3 },
  { ...entry, id: 4, amount: -1450, entryDate: "2026-10-10", description: "Aluguel", tagId: 2 },
];

export async function routeFinancial(page: Page) {
  const ledger: ResultPage<EntryDTO> = {
    content: entries, totalPages: 1, totalElements: entries.length, size: 500, number: 0, first: true, last: true,
  };
  await page.route("**/visual-api/financial/user/1/entries?*", (route) => route.fulfill({ json: ledger }));
  await page.route("**/visual-api/financial/user/1/tags", (route) => route.fulfill({ json: tags }));
}

export async function routeStatistics(page: Page) {
  const activity: ActivityData = {
    period, coverageFrom: "2026-10-01", total: 9, previousTotal: 6, previousDays: [{ date: "2026-10-20", completed: 6 }],
    days: [{ date: "2026-11-12", completed: 2 }, { date: "2026-11-18", completed: 4 }, { date: "2026-11-24", completed: 3 }],
  };
  const planning: PlanningData = {
    period, current: { planned: 12, completed: 9 }, previous: { planned: 10, completed: 6 }, overdue: 2,
    overdueByProject: [{ projectId: 9, title: "Lançamento do portfólio", total: 2 }],
  };
  const finance: FinanceData = {
    period, automaticEntries: 1,
    current: { income: "5200.00", expenses: "1836.40", result: "3363.60", entries: 3 },
    previous: { income: "5200.00", expenses: "1450.00", result: "3750.00", entries: 2 },
    days: [
      { date: "2026-11-05", income: "5200.00", expenses: "0.00" },
      { date: "2026-11-10", income: "0.00", expenses: "1450.00" },
      { date: "2026-11-21", income: "0.00", expenses: "386.40" },
    ],
    categories: [
      { tagId: 2, name: "Moradia", amount: "1450.00", entries: 1 },
      { tagId: 3, name: "Mercado", amount: "386.40", entries: 1 },
    ],
  };
  const streak: ActivityStreakData = {
    days: 5, lowerBound: false, startDate: "2026-11-20", throughDate: "2026-11-24", today: period.today, coverageFrom: "2026-10-01",
  };
  await page.route("**/visual-api/statistics/user/1/activity?*", (route) => route.fulfill({ json: activity }));
  await page.route("**/visual-api/statistics/user/1/planning?*", (route) => route.fulfill({ json: planning }));
  await page.route("**/visual-api/statistics/user/1/finance?*", (route) => route.fulfill({ json: finance }));
  await page.route("**/visual-api/statistics/user/1/streak", (route) => route.fulfill({ json: streak }));
  await page.route("**/visual-api/habits/user/1?*", (route) => route.fulfill({ json: habitsSummary }));
}

const person = { profileImageUrl: null, phoneNumber: null, userPreferences: null, createdAt };
const admin: Schema<"UserView"> = { ...person, id: 1, name: "Conta visual", email: "visual@oriens.test", role: "ADMIN" };

function adminPage<T>(content: T[]): AdminPage<T> {
  return {
    content, totalElements: content.length, totalPages: 1, number: 0, numberOfElements: content.length, size: 20,
    first: true, last: true, empty: false,
  } as AdminPage<T>;
}

export async function routeAdmin(page: Page) {
  const users: AdminUser[] = [admin, { ...person, id: 2, name: "Pessoa de teste", email: "pessoa@oriens.test", role: "USER" }];
  const totals: UserRoleTotals = { total: 2, users: 1, admins: 1 };
  const ticket = { message: "Mensagem sintética.", createdAt, updatedAt: createdAt, userEmail: "pessoa@oriens.test" };
  const tickets: SupportTicket[] = [
    { ...ticket, id: 1, subject: "Não consigo exportar os dados", status: "OPEN", priority: "URGENT" },
    { ...ticket, id: 2, subject: "Dúvida sobre metas", status: "IN_PROGRESS", priority: "MEDIUM" },
    { ...ticket, id: 3, subject: "Sugestão para o quadro", status: "CLOSED", priority: "LOW" },
  ];
  const stats: SupportStats = { totalTickets: 3, openTickets: 1, inProgressTickets: 1, closedTickets: 1, averageResolutionTime: 5.5 };
  await page.route("**/visual-api/auth/me", (route) => route.fulfill({ json: admin }));
  await page.route("**/visual-api/user/admin/all-users?*", (route) => route.fulfill({ json: adminPage(users) }));
  await page.route("**/visual-api/user/admin/stats", (route) => route.fulfill({ json: totals }));
  await page.route("**/visual-api/support/admin/tickets?*", (route) => route.fulfill({ json: adminPage(tickets) }));
  await page.route("**/visual-api/support/admin/stats", (route) => route.fulfill({ json: stats }));
}

export async function routeMcp(page: Page) {
  const scopes = ["mcp:context", "projects:read", "tasks:read", "tasks:create"];
  const connection: McpConnection = {
    id: "00000000-0000-4000-8000-000000000001", clientId: "oriens-codex", name: "Revisão semanal", version: 1, policyRevision: 1,
    allowStandaloneTasks: true, allowedProjectIds: [9], allowedProjects: [{ id: 9, title: "Lançamento do portfólio", archived: false }],
    scopes, createdAt, authorizedAt: createdAt, expiresAt: "2026-12-10T12:00:00Z", lastUsedAt: "2026-11-24T12:00:00Z", revokedAt: null,
  };
  const setup: McpSetup = {
    client: "codex", resource: "https://oriens.test/mcp", issuer: "https://oriens.test", clientId: "oriens-codex",
    redirectUris: ["http://127.0.0.1/callback"], scopes, auditRetentionDays: 90,
  };
  const connections: McpPage<McpConnection> = { items: [connection], page: 0, pageSize: 5, totalElements: 1, hasNext: false };
  const events: McpPage<McpEvent> = {
    page: 0, pageSize: 5, totalElements: 1, hasNext: false,
    items: [{
      id: "1", occurred_at: "2026-11-24T12:00:00Z", action: "authorization", result: "SUCCESS", request_id: "pedido-1",
      resource_ids: [], field_names: ["title"], result_count: 1, duration_ms: 12,
    }],
  };
  const base = "**/visual-api/integrations/mcp";
  await page.route(`${base}/connections?*`, (route) => route.fulfill({ json: connections }));
  await page.route(`${base}/connections/${connection.id}`, (route) => route.fulfill({ json: connection }));
  await page.route(`${base}/connections/${connection.id}/events?*`, (route) => route.fulfill({ json: events }));
  await page.route(`${base}/setup?*`, (route) => route.fulfill({ json: setup }));
}
