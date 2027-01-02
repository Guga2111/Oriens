import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { Theme } from "../../src/types/settings";
import type { DayResponse } from "../../src/types/work";
import { SUMMARY_NOW, routeEntertainment, routeSummary, visualSummary } from "../visual/entertainment-fixtures";
import { blankDiet, routeDiet } from "../visual/diet-fixtures";
import { routeEvolution } from "../visual/evolution-fixtures";
import { prepareVisualPage } from "../visual/fixtures";
import { blankHealth, dismissedProfile, newProfile, routeHealth } from "../visual/health-fixtures";
import { freeSession, routeWorkouts } from "../visual/workout-fixtures";
import { board, project, task } from "../visual/project-board-fixtures";
import { DATE, TIMEZONE, goalTree, habitsSummary, todayOccurrences, todayTasks } from "../visual/today-habits-fixtures";
import { expectAccessible } from "./axe";
import { routeAdmin, routeFinancial, routeMcp, routeStatistics } from "./fixtures";

const themeOf = (colorScheme: string | null | undefined): Theme => (colorScheme === "dark" ? "dark" : "light");

async function openToday(page: Page) {
  const day: DayResponse = { date: DATE, timezone: TIMEZONE, planned: todayTasks, completed: [], previousPlans: [], deadlineAttention: [] };
  await page.route("**/visual-api/task/user/1?*", (route) => route.fulfill({ json: day }));
  await page.route("**/visual-api/habits/user/1/occurrences?*", (route) => route.fulfill({ json: todayOccurrences }));
  await page.route("**/visual-api/goals/user/1/tree*", (route) => route.fulfill({ json: goalTree }));
  await page.goto("/tasks");
  await expect(page.getByRole("button", { name: "Revisar PR do Oriens", exact: true })).toBeVisible();
  await expect(page.getByText("Estudar SQL", { exact: true })).toBeVisible();
}

async function openHabits(page: Page) {
  await page.addInitScript(() => localStorage.setItem("oriens.habits.tour.v1", "seen"));
  await page.route("**/visual-api/habits/user/1?*", (route) => route.fulfill({ json: habitsSummary }));
  await page.route("**/visual-api/goals/user/1/tree*", (route) => route.fulfill({ json: goalTree }));
  await page.goto("/habits");
  await expect(page.getByRole("heading", { name: "Ligados a metas (3)" })).toBeVisible();
}

async function openSettings(page: Page) {
  await routeMcp(page);
  await page.goto("/config");
  await expect(page.getByRole("button", { name: "Gerenciar Revisão semanal" })).toBeVisible();
}

async function openMcpSetup(page: Page) {
  await openSettings(page);
  await page.getByRole("button", { name: "Conectar via MCP" }).click();
  await expect(page.getByRole("dialog").getByLabel("URL do servidor")).toHaveValue("https://oriens.test/mcp");
}

async function openMcpConnection(page: Page) {
  await openSettings(page);
  await page.getByRole("button", { name: "Gerenciar Revisão semanal" }).click();
  await expect(page.getByRole("dialog").getByText("Conexão autorizada · Sucesso")).toBeVisible();
}

async function openWorkouts(page: Page, options: Parameters<typeof routeWorkouts>[1] = {}) {
  const network = await routeWorkouts(page, options);
  await page.goto("/health/workouts");
  return network;
}

async function openDiet(page: Page, options?: Parameters<typeof routeDiet>[1]) {
  const network = await routeDiet(page, options);
  await page.goto("/health/nutrition");
  await expect(page.getByRole("region", { name: "Resumo nutricional do dia" })).toBeVisible();
  return network;
}

async function openAdd(page: Page, tab?: string) {
  await openDiet(page, { partial: true });
  await page.getByRole("button", { name: "Adicionar alimento" }).first().click();
  const dialog = page.getByRole("dialog", { name: "Adicionar em Ceia" });
  if (tab) await dialog.getByRole("tab", { name: tab }).click();
  return dialog;
}

async function openEvolution(page: Page, options?: Parameters<typeof routeEvolution>[1], tab?: string) {
  await routeEvolution(page, options);
  await page.goto("/health/evolution");
  await expect(page.getByRole("region", { name: "Números do período" })).toBeVisible();
  // On a desktop the sections are one below the other.
  if (tab && page.viewportSize()!.width < 768) await page.getByRole("tab", { name: tab }).click();
}

async function openLibrary(page: Page) {
  await openWorkouts(page);
  await page.getByRole("radio", { name: /^Bib/ }).click();
  await expect(page.getByRole("button", { name: /^Puxada frontal na polia/ })).toBeVisible();
}

async function openLive(page: Page) {
  const network = await routeWorkouts(page);
  await page.goto("/health/workouts/live/25");
  await expect(page.getByLabel("Carga da série 4 em kg")).toBeVisible();
  return network;
}

/** Each entry ends with the screen's own data on it. */
const screens: { name: string; signedOut?: boolean; open: (page: Page) => Promise<void> }[] = [
  { name: "login", signedOut: true, open: async (page) => {
    await page.goto("/auth");
    await expect(page.getByRole("tab", { name: "Registrar" })).toBeVisible();
    await expect(page.getByLabel("E-mail")).toBeVisible();
  } },
  { name: "cadastro", signedOut: true, open: async (page) => {
    await page.goto("/auth");
    await page.getByRole("tab", { name: "Registrar" }).click();
    await expect(page.getByLabel("Nome completo")).toBeVisible();
  } },
  { name: "hoje", open: openToday },
  { name: "projetos", open: async (page) => {
    await page.route("**/visual-api/project/user/1?*", (route) => route.fulfill({ json: { content: [project], totalElements: 1, totalPages: 1 } }));
    await page.goto("/projects");
    await expect(page.getByRole("main").getByText(project.title)).toBeVisible();
  } },
  { name: "quadro", open: async (page) => {
    await page.route("**/visual-api/work/home/recents", (route) => route.fulfill({ status: 204 }));
    await page.route("**/visual-api/project/9", (route) => route.fulfill({ json: project }));
    await page.route("**/visual-api/project/9/board", (route) => route.fulfill({ json: board }));
    await page.goto("/tasks/project/9?tab=board");
    await expect(page.getByRole("button", { name: task.title, exact: true })).toBeVisible();
  } },
  { name: "hábitos", open: openHabits },
  { name: "finanças", open: async (page) => {
    await routeFinancial(page);
    await page.goto("/financial");
    await expect(page.getByRole("main").getByText("Moradia").first()).toBeVisible();
  } },
  { name: "estatísticas", open: async (page) => {
    await routeStatistics(page);
    await page.goto("/stats");
    await expect(page.getByRole("region", { name: "Planejamento" })).toContainText("12 previstas");
    await expect(page.getByRole("region", { name: "Hábitos" })).toContainText("Estudar SQL");
    await expect(page.getByRole("region", { name: "Despesas por categoria" })).toContainText("Moradia");
  } },
  { name: "calendário de intervalo", open: async (page) => {
    await routeStatistics(page);
    await page.goto("/stats");
    await page.getByRole("button", { name: /^Escolher intervalo:/ }).click();
    await expect(page.getByRole("button", { name: /^Hoje, .*, selecionado$/ })).toBeVisible();
  } },
  { name: "lazer", open: async (page) => {
    await page.clock.setFixedTime(SUMMARY_NOW);
    await routeEntertainment(page);
    await routeSummary(page);
    await page.goto("/entertainment");
    await expect(page.getByRole("link", { name: "Frieren e a Jornada para o Além — 2ª temporada" }).first()).toBeVisible();
  } },
  { name: "lazer: minha lista", open: async (page) => {
    await routeEntertainment(page);
    await page.goto("/entertainment/library");
    await expect(page.getByText("Mostrando 21 de 21 itens, fixados primeiro")).toBeVisible();
  } },
  { name: "saúde", open: async (page) => {
    await routeHealth(page);
    await page.goto("/health");
    await expect(page.getByText("3 de 13 séries feitas")).toBeVisible();
  } },
  { name: "saúde: fadiga e peso", open: async (page) => {
    await routeHealth(page);
    await page.goto("/health");
    // On a desktop they are already on the page.
    if (page.viewportSize()!.width < 1100) await page.getByRole("tab", { name: /^Fadiga/ }).click();
    await expect(page.getByText("Fatigado · 25%")).toBeVisible();
  } },
  { name: "saúde: conta sem dados", open: async (page) => {
    await routeHealth(page, { summary: blankHealth, profile: dismissedProfile });
    await page.goto("/health");
    await expect(page.getByText("Nenhum treino para hoje")).toBeVisible();
  } },
  { name: "evolução", open: async (page) => {
    await openEvolution(page, {}, "Ritmo");
    await expect(page.getByRole("grid", { name: /^Dias com treino/ })).toBeVisible();
  } },
  { name: "evolução: pesagens de conta sem metas", open: async (page) => {
    await openEvolution(page, { profile: dismissedProfile }, "Pesagens");
    await expect(page.getByText("25 dez (hoje)")).toBeVisible();
  } },
  { name: "diálogo: corrigir pesagem", open: async (page) => {
    await openEvolution(page, {}, "Pesagens");
    await page.getByRole("button", { name: "Corrigir pesagem de 24 dez" }).click();
    await expect(page.getByRole("dialog", { name: "Corrigir pesagem" })).toContainText("80,20 kg");
  } },
  { name: "treinos: fichas", open: async (page) => {
    await openWorkouts(page);
    await expect(page.getByText("Pull A — Costas e Bíceps")).toBeVisible();
    await expect(page.getByRole("button", { name: "Continuar Pull B" })).toBeVisible();
  } },
  { name: "treinos: primeira ficha", open: async (page) => {
    await openWorkouts(page, { session: null, routines: [], history: [] });
    await expect(page.getByRole("button", { name: /^PPL Hipertrofia/ })).toBeVisible();
  } },
  { name: "treinos: biblioteca", open: async (page) => {
    await openLibrary(page);
    await page.getByRole("radio", { name: /^Costas/ }).click();
    await expect(page.getByRole("heading", { name: "Costas como apoio" })).toBeVisible();
  } },
  { name: "treino ao vivo: descanso e série que não foi salva", open: async (page) => {
    const network = await openLive(page);
    network.drop = true;
    await page.getByRole("button", { name: "Marcar série 4", exact: true }).click();
    await expect(page.getByRole("alert")).toContainText("não foi salva");
    await expect(page.getByRole("timer")).toBeVisible();
  } },
  { name: "treino ao vivo: vazio", open: async (page) => {
    await routeWorkouts(page, { session: freeSession() });
    await page.goto("/health/workouts/live/26");
    await expect(page.getByText("Monte o treino na hora")).toBeVisible();
  } },
  { name: "treino ao vivo: recorde de carga", open: async (page) => {
    await openLive(page);
    await page.getByLabel("Carga da série 4 em kg").fill("80");
    await page.getByRole("button", { name: "Marcar série 4", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Parabéns, novo PR!" })).toBeVisible();
  } },
  { name: "treino ao vivo: resultado", open: async (page) => {
    await openLive(page);
    await page.getByRole("button", { name: "Finalizar" }).click();
    await page.getByRole("button", { name: "Encerrar agora" }).click();
    await page.getByRole("button", { name: /^Puxada frontal na polia/ }).click();
    await expect(page.getByText("88%")).toBeVisible();
  } },
  { name: "treino ao vivo: resultado com correção que não foi salva", open: async (page) => {
    const network = await openLive(page);
    await page.getByRole("button", { name: "Finalizar" }).click();
    await page.getByRole("button", { name: "Encerrar agora" }).click();
    await page.getByRole("button", { name: "Editar sessão" }).click();
    network.drop = true;
    await page.getByLabel("Carga da série 2 em kg").fill("200");
    await page.keyboard.press("Tab");
    await expect(page.getByText("Série 2 de Puxada frontal na polia não foi salva.")).toBeVisible();
  } },
  { name: "treino que não existe", open: async (page) => {
    await routeWorkouts(page);
    await page.goto("/health/workouts/live/99");
    await expect(page.getByText("Este treino não existe")).toBeVisible();
  } },
  { name: "dieta: dia com refeição aberta", open: async (page) => {
    await openDiet(page);
    await page.getByRole("region", { name: "Almoço" }).getByRole("button", { expanded: false }).click();
    await expect(page.getByRole("button", { name: "Não comi" })).toBeVisible();
  } },
  { name: "dieta: conta sem dados", open: async (page) => {
    await openDiet(page, blankDiet());
    await expect(page.getByText("Nenhum cardápio ainda")).toBeVisible();
  } },
  { name: "dieta: marcação que não foi salva", open: async (page) => {
    const network = await openDiet(page);
    network.drop = true;
    await page.getByRole("button", { name: "Comi: Lanche" }).click();
    await expect(page.getByRole("alert")).toContainText("não foi salva");
  } },
  { name: "configurações", open: openSettings },
  { name: "admin: suporte", open: async (page) => {
    await routeAdmin(page);
    await page.goto("/admin/support");
    await expect(page.getByText("Não consigo exportar os dados")).toBeVisible();
    await expect(page.getByText("Tempo médio de resolução: 5.5 h")).toBeVisible();
  } },
  { name: "admin: permissões", open: async (page) => {
    await routeAdmin(page);
    await page.goto("/admin/management");
    await expect(page.getByText("pessoa@oriens.test")).toBeVisible();
  } },
  { name: "diálogo: nova tarefa", open: async (page) => {
    await openToday(page);
    await page.getByRole("main").getByRole("button", { name: "Nova Tarefa", exact: true }).click();
    await expect(page.getByRole("dialog", { name: "Nova tarefa" }).getByText("0 outras tarefas ativas planejadas · 0 concluídas")).toBeVisible();
  } },
  { name: "diálogo: pesagem", open: async (page) => {
    await routeHealth(page);
    await page.goto("/health");
    if (page.viewportSize()!.width < 1100) await page.getByRole("tab", { name: /^Peso/ }).click();
    await page.getByRole("button", { name: "Pesar" }).click();
    await expect(page.getByRole("dialog").getByText("80,08 kg")).toBeVisible();
  } },
  { name: "diálogo: primeiros passos da saúde", open: async (page) => {
    await routeHealth(page, { summary: blankHealth, profile: newProfile });
    await page.goto("/health");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Feminino" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await expect(dialog.getByRole("alert")).toHaveCount(3);
  } },
  { name: "diálogo: plano da saúde", open: async (page) => {
    await routeHealth(page, { summary: blankHealth, profile: newProfile });
    await page.goto("/health");
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("radio", { name: "Masculino" }).click();
    await dialog.getByRole("spinbutton", { name: "Ano" }).press("ArrowDown");
    await dialog.getByLabel("Altura").fill("175");
    await dialog.getByLabel("Peso de hoje").fill("80,5");
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.getByRole("radio", { name: /^Moderada/ }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await dialog.getByRole("radio", { name: "Manter" }).click();
    await dialog.getByRole("button", { name: "Continuar" }).click();
    await expect(dialog.getByLabel("Calorias por dia")).toHaveValue("2.430");
  } },
  { name: "diálogo: demonstração do exercício", open: async (page) => {
    await openLibrary(page);
    await page.getByRole("button", { name: /^Puxada frontal na polia/ }).click();
    await expect(page.getByRole("dialog").getByText("CC BY 4.0")).toBeVisible();
  } },
  { name: "diálogo: novo exercício", open: async (page) => {
    await openLibrary(page);
    await page.getByRole("button", { name: "Novo exercício" }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Criar exercício" }).click();
    await expect(page.getByText("Dê um nome para o exercício.")).toBeVisible();
  } },
  { name: "diálogo: ficha de treino", open: async (page) => {
    await openWorkouts(page);
    await page.getByRole("button", { name: /^Editar/ }).click();
    await expect(page.getByRole("dialog").getByText("3 treinos · 9 exercícios")).toBeVisible();
  } },
  { name: "diálogo: mapa de fadiga do treino", open: async (page) => {
    await openLive(page);
    await page.getByRole("button", { name: /^Abrir mapa de fadiga/ }).click();
    await expect(page.getByRole("dialog").getByText("Pronto · 88%")).toBeVisible();
  } },
  { name: "diálogo: adicionar exercícios", open: async (page) => {
    await openLive(page);
    await page.getByRole("button", { name: "Adicionar exercício ao treino" }).click();
    await page.getByRole("dialog").getByRole("button", { name: /^Supino reto/ }).click();
    await expect(page.getByRole("button", { name: "Adicionar 1 exercício" })).toBeVisible();
  } },
  { name: "diálogo: substituir exercício", open: async (page) => {
    await openLive(page);
    await page.getByRole("button", { name: /^Substituir ou tirar/ }).click();
    await expect(page.getByRole("dialog").getByRole("button", { name: /^Remada baixa/ })).toBeVisible();
  } },
  { name: "diálogo: adicionar alimento", open: async (page) => {
    const dialog = await openAdd(page);
    await dialog.getByRole("button", { name: /^Adicionar .* de Tapioca/ }).click();
    await expect(dialog.getByText("1 item · 339 kcal")).toBeVisible();
  } },
  { name: "diálogo: porção do alimento", open: async (page) => {
    const dialog = await openAdd(page);
    await dialog.getByRole("searchbox").fill("leite");
    await page.keyboard.press("Enter");
    await expect(dialog.getByText(/O Open Food Facts não respondeu/)).toBeVisible();
    await dialog.getByText("Leite desnatado").click();
    await expect(dialog.getByRole("region", { name: /^Porção de/ })).toBeVisible();
  } },
  { name: "diálogo: lançamento rápido com erro", open: async (page) => {
    const dialog = await openAdd(page, "Rápido");
    await dialog.getByRole("button", { name: "Salvar em Ceia" }).click();
    await expect(dialog.getByRole("alert")).toBeVisible();
  } },
  { name: "diálogo: cadastrar alimento", open: async (page) => {
    const dialog = await openAdd(page, "Criar");
    await dialog.getByRole("button", { name: "Cadastrar e adicionar" }).click();
    await expect(dialog.getByRole("alert").first()).toBeVisible();
  } },
  { name: "diálogo: ajustar item da refeição", open: async (page) => {
    await openDiet(page);
    await page.getByRole("region", { name: "Almoço" }).getByRole("button", { expanded: false }).click();
    await page.getByRole("button", { name: /^Ajustar ou trocar Peito/ }).click();
    await expect(page.getByRole("dialog", { name: "Peito de frango grelhado" })).toBeVisible();
  } },
  { name: "diálogo: editor de cardápio", open: async (page) => {
    await openDiet(page);
    await page.getByRole("button", { name: "Cardápios", exact: true }).click();
    await page.getByRole("button", { name: /^Editar Descanso/ }).click();
    await page.getByRole("button", { name: "Alimento em Almoço" }).click();
    await expect(page.getByRole("button", { name: /^Incluir Banana/ })).toBeVisible();
  } },
  { name: "diálogo: refeição salva", open: async (page) => {
    await openAdd(page, "Refeições");
    await page.getByRole("button", { name: "Editar PF Clássico" }).click();
    await expect(page.getByRole("dialog", { name: "Editar refeição" })).toBeVisible();
  } },
  { name: "menu: ações do hábito", open: async (page) => {
    await openHabits(page);
    await page.getByRole("button", { name: "Ações de Estudar SQL" }).click();
    await expect(page.getByRole("menuitem", { name: "Editar" })).toBeVisible();
  } },
  { name: "diálogo: conectar via MCP", open: openMcpSetup },
  { name: "diálogo: gerenciar conexão MCP", open: openMcpConnection },
];

for (const { name, signedOut, open } of screens) {
  test(name, async ({ page, colorScheme }, testInfo) => {
    const unexpected = await prepareVisualPage(page, themeOf(colorScheme), !signedOut);
    await open(page);
    await expect(page.locator("html")).toHaveClass(new RegExp(`\\b${themeOf(colorScheme)}\\b`));
    await expectAccessible(page, name, testInfo);
    expect(unexpected).toEqual([]);
  });
}

/** The targets under 44 px, counting what grows the touch without growing the look: an ::after around them, or the label of a field. */
const smallTargets = (page: Page, where: string) => page.evaluate((within) => [...document.querySelectorAll<HTMLElement>("button, input, [role=combobox]")]
  .filter((target) => target.checkVisibility() && target.closest(within))
  .flatMap((target) => {
    const around = getComputedStyle(target, "::after");
    const grown = (size: string) => (around.content !== "none" && around.position === "absolute" ? Number.parseFloat(size) : 0);
    const { width, height } = (target.closest("label") ?? target).getBoundingClientRect();
    return Math.min(Math.max(width, grown(around.width)), Math.max(height, grown(around.height))) < 44 ? [`${target.getAttribute("aria-label") ?? target.textContent}: ${width}×${height}`] : [];
  }), where);

test("Treinos e o treino ao vivo têm alvos de ao menos 44 px no celular", async ({ page, colorScheme }, testInfo) => {
  test.skip(testInfo.project.name !== "390-light", "Só a largura do celular muda a altura; o tema, não.");
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await openLive(page);
  await page.getByRole("button", { name: "Marcar série 4", exact: true }).click();
  await expect(page.getByRole("timer")).toBeVisible();
  expect(await smallTargets(page, "main, header, [role=timer]")).toEqual([]);
  await page.goto("/health/workouts");
  await expect(page.getByRole("button", { name: "Continuar Pull B" })).toBeVisible();
  expect(await smallTargets(page, "main, header:not([aria-label='Barra superior'])")).toEqual([]);
  await page.getByRole("radio", { name: /^Bib/ }).click();
  await expect(page.getByRole("button", { name: /^Puxada frontal/ })).toBeVisible();
  // Without the magnifier, which is the one of every header of the app.
  expect(await smallTargets(page, "[aria-label='Biblioteca de exercícios'], [role=group][aria-label='Visão de treinos']")).toEqual([]);
});

test("a Dieta e os seus diálogos têm alvos de ao menos 44 px no celular", async ({ page, colorScheme }, testInfo) => {
  test.skip(testInfo.project.name !== "390-light", "Só a largura do celular muda a altura; o tema, não.");
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await openDiet(page);
  await page.getByRole("region", { name: "Almoço" }).getByRole("button", { expanded: false }).click();
  await expect(page.getByRole("button", { name: "Não comi" })).toBeVisible();
  expect(await smallTargets(page, "main, header:not([aria-label='Barra superior'])")).toEqual([]);
  await page.getByRole("button", { name: /^Ajustar ou trocar Peito/ }).click();
  await expect(page.getByRole("button", { name: "Salvar porção" })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);

  let dialog = await openAdd(page);
  await expect(dialog.getByRole("button", { name: /^Adicionar .* de Tapioca/ })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
  await dialog.getByText("Peito de frango grelhado").click();
  await expect(dialog.getByRole("region", { name: /^Porção de/ })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
  for (const tab of ["Rápido", "Criar"]) {
    await dialog.getByRole("tab", { name: tab }).click();
    await expect(dialog.getByLabel("Calorias em kcal")).toBeVisible();
    expect(await smallTargets(page, "[role=dialog]"), tab).toEqual([]);
  }
  dialog = await openAdd(page, "Refeições");
  await dialog.getByRole("button", { name: "Editar PF Clássico" }).click();
  const meal = page.getByRole("dialog", { name: "Editar refeição" });
  await meal.getByRole("button", { name: "Alimento em Alimentos" }).click();
  await expect(meal.getByRole("button", { name: /^Incluir Banana/ })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
  await openDiet(page);
  await page.getByRole("button", { name: "Cardápios", exact: true }).click();
  await page.getByRole("button", { name: /^Editar Descanso/ }).click();
  await expect(page.getByRole("dialog", { name: "Editar cardápio" })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
});

test("a Evolução e os seus diálogos têm alvos de ao menos 44 px no celular", async ({ page, colorScheme }, testInfo) => {
  test.skip(testInfo.project.name !== "390-light", "Só a largura do celular muda a altura; o tema, não.");
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await openEvolution(page);
  const where = "main, header:not([aria-label='Barra superior'])";
  await expect(page.getByRole("region", { name: "Força por exercício" })).toBeVisible();
  expect(await smallTargets(page, where)).toEqual([]);
  for (const [tab, ready] of [["Carga", "Reps por série"], ["Ritmo", "Sem treino"], ["Pesagens", "25 dez (hoje)"]]) {
    await page.getByRole("tab", { name: tab }).click();
    await expect(page.getByRole("tabpanel").getByText(ready, { exact: true }).first()).toBeVisible();
    expect(await smallTargets(page, where), tab).toEqual([]);
  }
  await page.getByRole("button", { name: "Corrigir pesagem de 24 dez" }).click();
  await expect(page.getByRole("button", { name: "Salvar correção" })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
  await page.getByRole("button", { name: "Cancelar" }).click();
  await page.getByRole("button", { name: "Editar metas" }).click();
  await expect(page.getByRole("button", { name: "Continuar" })).toBeVisible();
  expect(await smallTargets(page, "[role=dialog]")).toEqual([]);
});

test("campos do MCP têm ao menos 44 px no celular", async ({ page, colorScheme }, testInfo) => {
  test.skip(testInfo.project.name !== "390-light", "Só a largura do celular muda a altura; o tema, não.");
  const height = async (label: string) =>
    (await page.getByRole("dialog").getByLabel(label, { exact: true }).boundingBox())?.height;
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await openMcpSetup(page);
  expect.soft(await height("Cliente"), "Cliente").toBeGreaterThanOrEqual(44);
  expect.soft(await height("URL do servidor"), "URL do servidor").toBeGreaterThanOrEqual(44);
  await openMcpConnection(page);
  expect.soft(await height("Resultado"), "Resultado").toBeGreaterThanOrEqual(44);
});

test("botão e selo destrutivos mantêm o contraste no hover", async ({ page, colorScheme }, testInfo) => {
  test.skip(!testInfo.project.name.startsWith("desktop"), "O hover não depende da largura.");
  const expectContrast = async (selector: string) => {
    await page.locator(selector).hover();
    const { violations, passes } = await new AxeBuilder({ page }).include(selector).withRules("color-contrast").analyze();
    expect.soft(violations, selector).toEqual([]);
    expect.soft(passes, selector).toHaveLength(1);
  };
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await openSettings(page);
  await expectContrast("button.bg-destructive");
  await routeAdmin(page);
  await page.goto("/admin/support");
  await expectContrast("td .bg-destructive");
});

test("faixa de hábitos cabe no cartão com alvos de 24 px", async ({ page, colorScheme }, testInfo) => {
  test.skip(testInfo.project.name === "desktop-dark", "O tema não muda o tamanho.");
  if (testInfo.project.name === "390-light") await page.setViewportSize({ width: 360, height: 844 });
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await openHabits(page);
  const strip = page.getByRole("group", { name: "Histórico de 14 dias de Estudar SQL" });
  const { days, overflow } = await strip.evaluate((group) => {
    const limit = group.parentElement!.getBoundingClientRect().right;
    const boxes = [...group.querySelectorAll("button, [role=img]")].map((day) => day.getBoundingClientRect());
    return {
      days: boxes.map(({ width, height }) => Math.min(width, height)),
      overflow: Math.max(...boxes.map(({ right }) => right - limit), group.scrollWidth - group.clientWidth),
    };
  });
  expect(days).toHaveLength(14);
  expect(Math.min(...days)).toBeGreaterThanOrEqual(24);
  expect(overflow).toBeLessThanOrEqual(0);
});

test("selo de variação do Lazer cabe no indicador com valores longos", async ({ page, colorScheme }, testInfo) => {
  test.skip(testInfo.project.name === "desktop-dark", "O tema não muda o tamanho.");
  await prepareVisualPage(page, themeOf(colorScheme), true);
  await page.clock.setFixedTime(SUMMARY_NOW);
  await routeEntertainment(page);
  const { YEAR } = visualSummary;
  await routeSummary(page, { summary: { ...YEAR,
    indicators: { ...YEAR.indicators, completed: 1234, watchedMinutes: 599_999, playedMinutes: 123_456, pagesRead: 1_234_567, completionRate: 100 },
    previous: { ...YEAR.previous!, indicators: { ...YEAR.previous!.indicators, completed: 1, watchedMinutes: 100, playedMinutes: 122_900, pagesRead: 1000, completionRate: 0 } },
  } });
  await page.goto("/entertainment");
  await expect(page.getByText("+1.233.567")).toBeVisible();
  const overflow = await page.locator('section[aria-labelledby^="kpi-"] .rounded-full.whitespace-nowrap').evaluateAll((pills) =>
    pills.map((pill) => pill.getBoundingClientRect().right - pill.parentElement!.getBoundingClientRect().right));
  expect(overflow).toHaveLength(7);
  expect(Math.max(...overflow)).toBeLessThanOrEqual(0);
});
