import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import AdminManagementPage from "@/pages/AdminManagementPage";
import AdminSupportPage from "@/pages/AdminSupportPage";
import api from "@/services/api";
import type { AdminUser, SupportTicket } from "@/types/admin";
import { renderWork } from "./work-fixtures";

vi.mock("@/context/AuthContext", () => ({ useAuth: () => ({ userId: 7 }) }));
vi.mock("@/services/api", () => ({ default: { get: vi.fn(), patch: vi.fn() } }));

const get = vi.mocked(api.get);
const patch = vi.mocked(api.patch);
const baseWidth = window.innerWidth;
const forever = new Promise<never>(() => {});
let tickets: SupportTicket[];
let users: AdminUser[];

const ticket = (id: number, status: SupportTicket["status"] = "OPEN"): SupportTicket => ({
  id, status, subject: `Assunto ${id}`, message: "Texto", userEmail: "exemplo@oriens.test", priority: "HIGH",
  createdAt: "2026-11-13T10:00:00", updatedAt: "2026-11-13T10:00:00",
});
const user = (id: number, role: AdminUser["role"] = "USER"): AdminUser => ({
  id, role, name: `Pessoa ${id}`, email: `p${id}@oriens.test`, phoneNumber: "", profileImageUrl: "", createdAt: "2026-11-13T10:00:00",
  userPreferences: { notifications: true, sound: true, theme: "light", taskView: "peek" },
});
const many = <T,>(count: number, make: (id: number) => T) => Array.from({ length: count }, (_, index) => make(index + 1));

/** Pages like the API: the filter runs before the page, and a page beyond the last is empty with the real totals. */
function serve(url: string, params: Record<string, unknown> = {}): unknown {
  if (url === "/support/admin/stats") {
    const count = (status: string) => tickets.filter(row => row.status === status).length;
    return { totalTickets: tickets.length, openTickets: count("OPEN"), inProgressTickets: count("IN_PROGRESS"), closedTickets: count("CLOSED"), averageResolutionTime: 0 };
  }
  if (url === "/user/admin/stats") {
    const admins = users.filter(row => row.role === "ADMIN").length;
    return { total: users.length, admins, users: users.length - admins };
  }
  const rows = url === "/support/admin/tickets" ? tickets.filter(row => !params.status || row.status === params.status) : users;
  const page = params.page as number, size = params.size as number;
  return { content: rows.slice(page * size, (page + 1) * size), number: page, size, totalElements: rows.length, totalPages: Math.ceil(rows.length / size) };
}
const lastList = (url: string) => get.mock.calls.filter(([path]) => path === url).at(-1)?.[1]?.params;
const next = () => screen.getByRole("button", { name: "Próxima página" });

beforeEach(() => {
  vi.clearAllMocks();
  tickets = many(21, id => ticket(id));
  users = [user(1, "ADMIN"), ...many(40, id => user(id + 1))];
  get.mockImplementation(async (url, config) => ({ data: serve(url, config?.params) }));
  patch.mockImplementation(async (url, _body, config) => {
    const id = Number(/\/(\d+)\//.exec(url)?.[1]);
    if (url.startsWith("/support")) tickets = tickets.map(row => row.id === id ? { ...row, status: config?.params.status } : row);
    else users = users.map(row => row.id === id ? { ...row, role: url.endsWith("ADMIN") ? "ADMIN" : "USER" } : row);
    return { data: {} };
  });
});
afterEach(() => { window.innerWidth = baseWidth; });

describe.each([390, 1440])("telas de admin em %ipx", width => {
  beforeEach(() => { window.innerWidth = width; });

  it("navega entre as páginas de tickets que o servidor devolve", async () => {
    renderWork(<AdminSupportPage />);
    expect(await screen.findByText("Assunto 1")).toBeVisible();
    expect(screen.getByText("Mostrando 1 a 20 de 21 tickets")).toBeVisible();
    expect(screen.getByRole("button", { name: "Página anterior" })).toBeDisabled();
    expect(lastList("/support/admin/tickets")).toEqual({ page: 0, size: 20 });

    await userEvent.click(next());
    expect(await screen.findByText("Assunto 21")).toBeVisible();
    expect(screen.queryByText("Assunto 1")).not.toBeInTheDocument();
    expect(screen.getByText("Página 2 de 2")).toBeVisible();
    expect(next()).toBeDisabled();

    await userEvent.click(screen.getByRole("button", { name: "Página anterior" }));
    expect(await screen.findByText("Assunto 1")).toBeVisible();
  });

  it("navega entre as páginas de usuários com os totais do servidor", async () => {
    renderWork(<AdminManagementPage />);
    expect(await screen.findByText("Pessoa 1")).toBeVisible();
    const total = screen.getByText("Total de usuários").parentElement!;
    await waitFor(() => expect(within(total).getByText("41")).toBeVisible());
    expect(within(screen.getByText("Administradores").parentElement!).getByText("1")).toBeVisible();

    await userEvent.click(next());
    await screen.findByText("Pessoa 21");
    await userEvent.click(next());
    expect(await screen.findByText("Pessoa 41")).toBeVisible();
    expect(screen.getByText("Página 3 de 3")).toBeVisible();
  });
});

it("trocar o filtro volta à primeira página e filtra no servidor", async () => {
  tickets = [...many(21, id => ticket(id)), ...many(21, id => ticket(id + 100, "CLOSED"))];
  renderWork(<AdminSupportPage />);
  await screen.findByText("Assunto 1");
  await userEvent.click(next());
  await screen.findByText("Assunto 21");

  await userEvent.click(screen.getByRole("tab", { name: "Fechados" }));
  expect(await screen.findByText("Assunto 101")).toBeVisible();
  expect(lastList("/support/admin/tickets")).toEqual({ page: 0, size: 20, status: "CLOSED" });
  expect(screen.getByText("Página 1 de 2")).toBeVisible();

  // The arrows of the tab list change the filter too, not only the click.
  await userEvent.keyboard("{ArrowLeft}");
  expect(await screen.findByText("Nenhum ticket encontrado")).toBeVisible();
  expect(lastList("/support/admin/tickets")).toEqual({ page: 0, size: 20, status: "IN_PROGRESS" });
});

it("volta à última página existente quando a ação esvazia a atual", async () => {
  renderWork(<AdminSupportPage />);
  await screen.findByText("Assunto 1");
  await userEvent.click(screen.getByRole("tab", { name: "Abertos" }));
  await screen.findByText("Mostrando 1 a 20 de 21 tickets");
  await userEvent.click(next());
  await screen.findByText("Assunto 21");

  await userEvent.click(screen.getByRole("button", { name: "Iniciar" }));
  expect(await screen.findByText("Assunto 1")).toBeVisible();
  expect(await screen.findByText("Mostrando 1 a 20 de 20 tickets")).toBeVisible();
  expect(screen.getByText("Página 1 de 1")).toBeVisible();
  expect(screen.queryByText("Nenhum ticket encontrado")).not.toBeInTheDocument();
  expect(patch).toHaveBeenCalledExactlyOnceWith("/support/ticket/21/status", null, { params: { status: "IN_PROGRESS" } });
});

it("mostra o vazio quando a ação tira o único ticket do filtro", async () => {
  tickets = [ticket(1)];
  renderWork(<AdminSupportPage />);
  await screen.findByText("Assunto 1");
  await userEvent.click(screen.getByRole("tab", { name: "Abertos" }));
  await userEvent.click(await screen.findByRole("button", { name: "Iniciar" }));
  expect(await screen.findByText("Nenhum ticket encontrado")).toBeVisible();
  expect(screen.queryByRole("navigation", { name: "Paginação de tickets" })).not.toBeInTheDocument();
});

it("atualiza a lista e os totais depois de trocar um papel, na mesma página", async () => {
  Element.prototype.scrollIntoView = vi.fn();
  Element.prototype.hasPointerCapture = vi.fn();
  renderWork(<AdminManagementPage />);
  await screen.findByText("Pessoa 1");
  await userEvent.click(next());
  await screen.findByText("Pessoa 21");
  await userEvent.click(screen.getAllByRole("button", { name: "Alterar" })[0]);
  await userEvent.click(screen.getByRole("combobox"));
  await userEvent.click(await screen.findByRole("option", { name: "Administrador" }));
  await userEvent.click(screen.getByRole("button", { name: "Confirmar" }));

  await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument());
  expect(patch).toHaveBeenCalledExactlyOnceWith("/user/admin/21/role/ADMIN");
  await waitFor(() => expect(within(screen.getByText("Administradores").parentElement!).getByText("2")).toBeVisible());
  expect(screen.getByText("Página 2 de 3")).toBeVisible();
});

it.each([
  ["tickets", "/support/admin/tickets", "/support/admin/stats", AdminSupportPage, "Nenhum ticket encontrado"],
  ["usuários", "/user/admin/all-users", "/user/admin/stats", AdminManagementPage, "Nenhum usuário encontrado"],
] as const)("trata carregamento, erro e vazio na lista de %s", async (name, url, statsUrl, Page, empty) => {
  tickets = [];
  users = [];
  get.mockImplementation(() => forever);
  const loading = renderWork(<Page />);
  expect(screen.getByText(`Carregando ${name}…`)).toBeInTheDocument();
  expect(screen.queryByText(empty)).not.toBeInTheDocument();
  loading.unmount();

  get.mockRejectedValue(new Error("falha"));
  renderWork(<Page />);
  const alerts = await screen.findAllByRole("alert");
  expect(alerts.map(alert => alert.textContent)).toEqual([
    expect.stringContaining("Não foi possível atualizar os totais."), expect.stringContaining(`Não foi possível atualizar os ${name}.`),
  ]);
  expect(screen.queryByText(empty)).not.toBeInTheDocument();

  get.mockImplementation(async (path, config) => ({ data: serve(path, config?.params) }));
  for (const alert of alerts) await userEvent.click(within(alert).getByRole("button", { name: "Recarregar dados" }));
  expect(await screen.findByText(empty)).toBeVisible();
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  expect(get).toHaveBeenCalledWith(url, expect.anything());
  expect(get).toHaveBeenCalledWith(statsUrl, expect.anything());
});
