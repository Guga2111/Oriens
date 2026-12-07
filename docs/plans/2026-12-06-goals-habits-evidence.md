# Evidências — Metas, marcos e hábitos integrados à tela Hoje

Registro cumulativo de validação das fatias definidas na
[spec de Metas, marcos e hábitos](2026-12-06-goals-habits-design.md).

## S1 — Hábitos na tela Hoje (API `occurrences`, lock `FOR NO KEY UPDATE` e modo Dia)

- **Escopo entregue (sem alteração de schema):**
  - Backend: projeção de ocorrências em
    [`HabitCalendar`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitCalendar.java)
    (incluindo `UPCOMING` em dias futuros para hábitos fixos e omissão de meta semanal no futuro),
    `GET /habits/user/{userId}/occurrences` em
    [`HabitController`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/HabitController.java) e
    [`HabitService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitService.java)
    (4 leituras em lote sem N+1, posse via `WorkOwner.matching`, validação de intervalo até 31 dias),
    alinhamento do lock do dono para `FOR NO KEY UPDATE`, eliminação da auto-invocação `execute -> summary`
    e contrato [`HabitOccurrence`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/statistics/HabitViews.java).
  - Contratos: [`openapi.json`](../contracts/openapi.json) regerado por `OpenApiContractTest` e
    [`schema.gen.ts`](../../apps/client/src/api/schema.gen.ts) regerado por `npm run api:types`.
  - Cliente: [`useHabitOccurrences.ts`](../../apps/client/src/hooks/useHabitOccurrences.ts),
    [`HabitOccurrenceRow.tsx`](../../apps/client/src/components/dashboard/HabitOccurrenceRow.tsx),
    [`TodayHabits.tsx`](../../apps/client/src/components/dashboard/TodayHabits.tsx), extensão aditiva de
    [`TaskSection.tsx`](../../apps/client/src/components/dashboard/TaskSection.tsx), atualização de `describeDay` em
    [`lib/tasks.ts`](../../apps/client/src/lib/tasks.ts) e integração no modo Dia de
    [`DashboardPage.tsx`](../../apps/client/src/pages/DashboardPage.tsx) (sem alterar a visão Semana, D13).

### Comandos executados e resultados

| Área | Comando | Resultado |
| --- | --- | --- |
| API (unitário e contratos) | `cd apps/api && ./mvnw -B test -Dtest=HabitCalendarTest,CyclomaticComplexityTest,ControllerContractTest` | 14 testes executados, 0 falhas |
| API (PostgreSQL dedicado) | `scripts/postgres-tests.sh HabitOccurrencesPostgresTest StatisticsPostgresTest OpenApiContractTest` | `HabitOccurrencesPostgresTest` (4/4) e `StatisticsPostgresTest` (12/12) passaram; `OpenApiContractTest` regerou `docs/contracts/openapi.json` e passou na suíte completa |
| API (suíte completa) | `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 292 testes executados, 0 falhas, 0 erros, 5 ignorados (provas opt-in de navegador/cliente) |
| Cliente (tipos OpenAPI) | `cd apps/client && npm run api:types` | OK (`src/api/schema.gen.ts` atualizado) |
| Cliente (lint + tsc) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 63 arquivos de teste, 470 testes passaram, 0 falhas (inclui 7 testes novos em `today-habits.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S1

- **Ambiente local Node 26:** a máquina local usa Node `v26.3.0`, onde o WebStorage experimental conflita com `jsdom` em `auth-session.test.tsx`; a execução da suíte completa usou `NODE_OPTIONS=--no-experimental-webstorage`. O ambiente de CI usa Node 22.
- **Playwright / regressão visual:** não foram executados testes E2E em navegador nem capturas visuais de desktop/celular nos dois temas nesta rodada; a verificação visual e E2E fica registrada como lacuna para conferência com a API local ativa.
- **Fora do escopo S1 (mantido para S2+):** `startTime` (V18), página `/habits` (S3) e Metas/Marcos (V19, S4–S7).

## S2 — Horário opcional em hábitos (V19 `start_time`, vigência amanhã, editor e faixas horárias na Hoje)

- **Escopo entregue:**
  - Migração Flyway estritamente aditiva [`V19__habit_schedule_start_time.sql`](../../apps/api/src/main/resources/db/migration/postgresql/V19__habit_schedule_start_time.sql)
    (`ALTER TABLE habit_schedules ADD COLUMN start_time time;`) — numerada como V19 porque `V18__spring_session_and_drop_password_reset_token.sql` já existe na `main`. Revisões antigas permanecem com `start_time = NULL`.
  - Backend: `startTime` (`LocalTime`, opcional/anulável) adicionado em `Input`, `Update`, `Schedule`, `Habit` e `Occurrence` em
    [`HabitViews`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/statistics/HabitViews.java);
    persistência e projeção por revisão vigente em
    [`HabitService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitService.java) e
    [`HabitCalendar`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitCalendar.java)
    (alteração de horário entra em vigor amanhã, preservando revisões passadas e a revisão vigente hoje, D11);
    preservação do hash SHA-256 de recibos de criação antigos sem `startTime` em
    [`WorkCreationService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/WorkCreationService.java).
  - Contratos: [`openapi.json`](../contracts/openapi.json) regerado por `OpenApiContractTest` e
    [`schema.gen.ts`](../../apps/client/src/api/schema.gen.ts) regerado por `npm run api:types`.
  - Cliente: tipos e serviço atualizados em [`statistics.ts`](../../apps/client/src/types/statistics.ts) e
    [`statisticsService.ts`](../../apps/client/src/services/statisticsService.ts);
    campo opcional de horário com atalhos rápidos (`07:00`, `09:00`, `12:00`, `19:00`, `21:00`, `Sem horário`), validação inline, exibição em `tabular-nums` e aviso de vigência a partir de amanhã em
    [`HabitAnalysis.tsx`](../../apps/client/src/components/statistics/HabitAnalysis.tsx);
    agrupamento por faixa horária (`Manhã`, `Tarde`, `Noite`) reaproveitando `groupTasksByPeriod` em
    [`lib/tasks.ts`](../../apps/client/src/lib/tasks.ts), separação de ocorrências sem horário em
    [`useHabitOccurrences.ts`](../../apps/client/src/hooks/useHabitOccurrences.ts), exibição de `startTime` em `tabular-nums` em
    [`HabitOccurrenceRow.tsx`](../../apps/client/src/components/dashboard/HabitOccurrenceRow.tsx) e integração no modo Dia em
    [`DashboardPage.tsx`](../../apps/client/src/pages/DashboardPage.tsx).

### Comandos executados e resultados (S2)

| Área | Comando | Resultado |
| --- | --- | --- |
| API (unitário e contratos) | `cd apps/api && JAVA_HOME=/opt/homebrew/opt/openjdk@25 ./mvnw -B test -Dtest=HabitCalendarTest,CyclomaticComplexityTest,ControllerContractTest` | 15 testes executados, 0 falhas |
| API (PostgreSQL dedicado) | `JAVA_HOME=/opt/homebrew/opt/openjdk@25 scripts/postgres-tests.sh HabitOccurrencesPostgresTest StatisticsPostgresTest OpenApiContractTest` | `HabitOccurrencesPostgresTest` (6/6), `StatisticsPostgresTest` (12/12, 1 ignorado opt-in) e `OpenApiContractTest` passaram com V19 limpa |
| API (suíte completa) | `cd apps/api && JAVA_HOME=/opt/homebrew/opt/openjdk@25 ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 295 testes executados, 0 falhas, 0 erros, 5 ignorados (provas opt-in) |
| Cliente (tipos OpenAPI) | `cd apps/client && npm run api:types` | OK (`src/api/schema.gen.ts` atualizado) |
| Cliente (lint + tsc) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 63 arquivos de teste, 473 testes passaram, 0 falhas (inclui 3 novos testes S2 em `today-habits.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S2

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **Playwright / regressão visual:** não foram executados testes E2E em navegador nem capturas visuais de desktop/celular nos dois temas nesta rodada; a verificação visual e E2E permanece registrada como lacuna para validação com a API local ativa.
- **Fora do escopo S2 (mantido para S3+):** página `/habits` (S3) e Metas/Marcos (V20, S4–S7).

## S3 — Página Hábitos (`/habits`), retomar pausa, streak atual/maior e tour guiado

- **Escopo entregue (sem alteração de schema):**
  - Backend:
    - Encerramento/retomada de pausa via `DELETE /habits/user/{userId}/{id}/pauses/{startDate}` em
      [`HabitController`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/HabitController.java) e
      [`HabitService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitService.java)
      com posse via `WorkOwner.matching` (404 para recurso alheio ou inexistente), lock `FOR NO KEY UPDATE` no dono e
      controle otimista via header `If-Match` (`WorkHttp.version`, retornando `ETag` atualizado): pausa iniciada hoje ou
      no futuro é removida; pausa iniciada no passado ainda ativa tem `end_date` encerrado em ontem sem reescrever o passado;
      pausa já encerrada e hábito arquivado retornam 400.
    - Cálculo puro de `currentStreak` e `longestStreak` em
      [`HabitCalendar`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitCalendar.java)
      com varredura linear sobre todo o histórico (dias fixos consecutivos ignorando `OFF`/`PAUSED`/`OPTIONAL` e `PENDING` de hoje;
      meta semanal em semanas ISO consecutivas cumprindo a quota proporcional, sem quebrar na semana aberta alcançável ou em
      semanas integralmente pausadas), exposto em [`HabitViews`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/statistics/HabitViews.java)
      e carregado em lote único no `HabitService.summary` e `HabitService.current`.
  - Contratos: [`openapi.json`](../contracts/openapi.json) regerado por `OpenApiContractTest` e
    [`schema.gen.ts`](../../apps/client/src/api/schema.gen.ts) regerado por `npm run api:types`.
  - Cliente:
    - Navegação e rotas: item **Hábitos** (`/habits`) adicionado ao contexto Trabalho em
      [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts), breadcrumb em
      [`AppHeader.tsx`](../../apps/client/src/components/common/AppHeader.tsx), rota em
      [`App.tsx`](../../apps/client/src/App.tsx), link "Gerenciar hábitos" em
      [`StatisticsPage.tsx`](../../apps/client/src/pages/StatisticsPage.tsx) apontando para `/habits` e ação "Abrir hábito"
      em [`HabitOccurrenceRow.tsx`](../../apps/client/src/components/dashboard/HabitOccurrenceRow.tsx) navegando para
      `/habits?habit={id}`.
    - Página [`HabitsPage.tsx`](../../apps/client/src/pages/HabitsPage.tsx) na direção visual aprovada
      **C · Agrupado por propósito** (seção **Hábitos independentes** em grade de 2 colunas no desktop, pronta para
      receber hábitos ligados a metas em S4/S5A), com filtro **Ativos / Pausados / Arquivados**, botão `?` para reabrir o
      [`GuidedTour.tsx`](../../apps/client/src/components/habits/GuidedTour.tsx) (sem dependência externa, persistido em
      `localStorage`), cards em [`HabitCard.tsx`](../../apps/client/src/components/habits/HabitCard.tsx) com chips compactos
      (`h-6 text-xs`), barra de consistência de 4 semanas, faixa interativa de 14 dias para registro retroativo, sequência
      atual/maior e ações de editar, pausar, **retomar** e arquivar, além do editor modular em
      [`HabitEditorDialog.tsx`](../../apps/client/src/components/habits/HabitEditorDialog.tsx) e helpers em
      [`lib/habits.ts`](../../apps/client/src/lib/habits.ts).

### Comandos executados e resultados (S3)

| Área | Comando | Resultado |
| --- | --- | --- |
| API (unitário e contratos) | `cd apps/api && JAVA_HOME=/opt/homebrew/opt/openjdk@25 ./mvnw -B test -Dtest=HabitCalendarTest,CyclomaticComplexityTest,ControllerContractTest` | 18 testes executados, 0 falhas |
| API (PostgreSQL dedicado) | `JAVA_HOME=/opt/homebrew/opt/openjdk@25 scripts/postgres-tests.sh HabitOccurrencesPostgresTest StatisticsPostgresTest OpenApiContractTest` | `HabitOccurrencesPostgresTest` (8/8) e `StatisticsPostgresTest` (12/12, 1 ignorado opt-in) passaram; `OpenApiContractTest` regerou `docs/contracts/openapi.json` e passou na suíte completa |
| API (suíte completa) | `cd apps/api && JAVA_HOME=/opt/homebrew/opt/openjdk@25 ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 300 testes executados, 0 falhas, 0 erros, 5 ignorados (provas opt-in) |
| Cliente (tipos OpenAPI) | `cd apps/client && npm run api:types` | OK (`src/api/schema.gen.ts` atualizado) |
| Cliente (lint + tsc) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 64 arquivos de teste, 480 testes passaram, 0 falhas (inclui 6 testes novos em `habits-page.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S3

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **Playwright / regressão visual:** não foram executados testes E2E em navegador nem capturas visuais de desktop/celular nos dois temas nesta rodada; a verificação visual e E2E permanece registrada como lacuna para conferência com a API local ativa.
- **Fora do escopo S3 (mantido para S4+):** tabelas e vínculo de Metas/Marcos (S4–S7).

## S4 — Metas e marcos (API, migração Flyway V20, vínculos de hábito/tarefa e contrato MCP)

- **Escopo entregue (backend + contratos OpenAPI/tipos; sem telas de Metas):**
  - Migração Flyway estritamente aditiva [`V20__goals_and_milestones.sql`](../../apps/api/src/main/resources/db/migration/postgresql/V20__goals_and_milestones.sql):
    cria `goals` e `goal_milestones` com `CHECK` de status e período (`start_date <= due_date`) e FKs compostas com `user_id` (`ON DELETE RESTRICT`),
    adiciona `habits.goal_id` e `habits.milestone_id` com FK composta `(milestone_id, goal_id)` e `CHECK (milestone_id IS NULL OR goal_id IS NOT NULL)`,
    adiciona `tasks.milestone_id` com FK composta `(milestone_id, user_id)`, e cria os índices `(user_id, position, id)` em `goals` e `goal_milestones`,
    `habits(user_id, goal_id)` e parcial `tasks(milestone_id) WHERE milestone_id IS NOT NULL`.
  - Entidades JPA e repositórios: [`Goal`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/Goal.java),
    [`Milestone`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/Milestone.java),
    [`GoalRepository`](../../apps/api/src/main/java/com/oriens/oriens_api/repository/GoalRepository.java),
    [`MilestoneRepository`](../../apps/api/src/main/java/com/oriens/oriens_api/repository/MilestoneRepository.java)
    e campo `milestoneId` em [`Task`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/Task.java) / [`TaskRepository`](../../apps/api/src/main/java/com/oriens/oriens_api/repository/TaskRepository.java),
    validados com `ddl-auto=validate` e `spring.jpa.open-in-view=false`.
  - API de Metas e Marcos: [`GoalViews`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/work/GoalViews.java),
    [`PatchGoal`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/work/PatchGoal.java),
    [`PatchMilestone`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/work/PatchMilestone.java),
    [`GoalService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/GoalService.java) e
    [`GoalController`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/GoalController.java)
    (`/goals/user/{userId}/tree`, `/goals/user/{userId}/summary`, CRUD de metas/marcos e `PUT /goals/{id}/milestones/order`),
    com posse via `WorkOwner` (404 entre usuários), `Idempotency-Key` (`goal:create`, `milestone:create`),
    `If-Match` obrigatório com `@Version` e `ETag`, validação de catálogo fechado de 12 ícones `lucide-react` (D16),
    progresso sem alteração automática de status (D6), consistência em 28 dias, "Precisa de atenção" factual,
    desvinculação na exclusão sem apagar hábitos nem tarefas (D8) e leituras em lote sem N+1.
  - Vínculos em Hábitos e Tarefas + MCP (D14): [`HabitService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitService.java) e
    [`HabitViews`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/statistics/HabitViews.java) passam a aceitar `goalId`/`milestoneId` com validação de posse e pertencimento e expõem `goal`/`milestone` via `LEFT JOIN` em lote (mantendo 4 queries);
    [`ProjectWorkService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/ProjectWorkService.java),
    [`WorkCommands`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/work/WorkCommands.java),
    [`PatchTask`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/work/PatchTask.java),
    [`WorkResponses`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/work/WorkResponses.java) e
    [`WorkReadService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/WorkReadService.java) suportam `milestoneId` em tarefas preservando o hash de recibos legados em
    [`WorkCreationService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/WorkCreationService.java);
    contrato fechado MCP provado sem vazamento de `milestoneId` em [`McpP2PostgresTest`](../../apps/api/src/test/java/com/oriens/oriens_api/work/McpP2PostgresTest.java).
  - Contratos: [`openapi.json`](../contracts/openapi.json) regerado por `OpenApiContractTest` e
    [`schema.gen.ts`](../../apps/client/src/api/schema.gen.ts) regerado por `npm run api:types`.

### Comandos executados e resultados (S4)

| Área | Comando | Resultado |
| --- | --- | --- |
| API (unitário e contratos) | `cd apps/api && JAVA_HOME=/opt/homebrew/opt/openjdk@25 ./mvnw -B test -Dtest=ControllerContractTest,CyclomaticComplexityTest,HabitCalendarTest -Dsurefire.failIfNoSpecifiedTests=false` | 18 testes executados, 0 falhas |
| API (PostgreSQL dedicado Metas) | `JAVA_HOME=/opt/homebrew/opt/openjdk@25 scripts/postgres-tests.sh GoalsPostgresTest` | `GoalsPostgresTest` (6/6) passou com V20 limpa, `ddl-auto=validate`, IDOR 404, FKs compostas, `If-Match`/`Idempotency-Key`, D6/D8 e ausência de N+1 |
| API (PostgreSQL MCP) | `JAVA_HOME=/opt/homebrew/opt/openjdk@25 scripts/postgres-tests.sh` | 140 testes executados, 0 falhas, 0 erros, 9 ignorados (inclui `taskMilestoneIdDoesNotLeakThroughClosedMcpTaskContracts`) |
| API (suíte completa) | `cd apps/api && JAVA_HOME=/opt/homebrew/opt/openjdk@25 ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 306 testes executados, 0 falhas, 0 erros, 5 ignorados (`OpenInViewPostgresTest` e `OpenApiContractTest` verdes) |
| Cliente (tipos OpenAPI) | `cd apps/client && npm run api:types` | OK (`src/api/schema.gen.ts` atualizado) |
| Cliente (lint + tsc) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 64 arquivos de teste, 480 testes passaram, 0 falhas |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S4

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **Fora do escopo S4 (mantido para S5–S7):** telas de Metas (`/goals` Checklist, Resumo e Roadmap) e agrupamento por meta na página `/habits`.

## S5A — Metas: Shell (`/goals`), Sidebar, Editores, `Sheet` de detalhes e vínculos em Hoje e Hábitos

- **Escopo entregue (frontend; sem novas dependências, apenas shadcn + tokens semânticos):**
  - Camada de dados e utilitários:
    - [`types/goals.ts`](../../apps/client/src/types/goals.ts), [`services/goalService.ts`](../../apps/client/src/services/goalService.ts) e [`hooks/useGoals.ts`](../../apps/client/src/hooks/useGoals.ts) (`useGoalsTree`, `useGoalsSummary`, mutações com `Idempotency-Key` em `createGoal`/`createMilestone` e `If-Match` em `updateGoal`/`deleteGoal`/`updateMilestone`/`deleteMilestone`/`reorderMilestones`/`linkTaskMilestone`, invalidando queries relacionadas de `goals`, `habits` e `tasks`).
    - [`lib/goal-icons.ts`](../../apps/client/src/lib/goal-icons.ts): catálogo fechado de 12 ícones `lucide-react` com fallback `target`, além de helpers de progresso, período, prazo/atraso, status e verificação de marco fora do período da meta.
  - Navegação e Shell `/goals`:
    - Item **Metas** (`/goals`) adicionado ao contexto Trabalho em [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts) na ordem da spec (Início, Hoje, Projetos, Metas, Hábitos, Explorar), breadcrumb em [`AppHeader.tsx`](../../apps/client/src/components/common/AppHeader.tsx) e rota em [`App.tsx`](../../apps/client/src/App.tsx).
    - [`SidebarGoals.tsx`](../../apps/client/src/components/goals/SidebarGoals.tsx) integrado em [`AppSidebar.tsx`](../../apps/client/src/components/layout/AppSidebar.tsx) e [`AppLayout.tsx`](../../apps/client/src/components/layout/AppLayout.tsx) logo abaixo de **Projetos**, com atalho `+` para criar meta e sublinks *Resumo*, *Checklist* e *Roadmap* por meta ativa.
    - [`GoalsPage.tsx`](../../apps/client/src/pages/GoalsPage.tsx) em `/goals?view=summary|checklist|roadmap` com `PageHeader`, `ViewSwitcher`, `HeaderSearch`, `HeaderFilterButton` (Status e Meta sincronizados via `?goal=`), botão **Nova meta** e cards transitórios com abertura do `GoalDetailSheet`.
  - Editores e `Sheet` de detalhes:
    - [`GoalEditor.tsx`](../../apps/client/src/components/goals/GoalEditor.tsx): diálogos `DraftDialog` de **Nova/Editar meta** (título, descrição, critério de conclusão, categoria até 60 chars, seletor visual dos 12 ícones, `WorkDatePicker` nativo com `início ≤ término`, status) e **Novo/Editar marco** (com aviso contextual não bloqueante quando datas saem do período da meta), além de `DeleteGoalConfirmDialog` e `DeleteMilestoneConfirmDialog` exibindo contagens de hábitos e tarefas desvinculados (D8).
    - [`GoalDetailSheet.tsx`](../../apps/client/src/components/goals/GoalDetailSheet.tsx): cabeçalho com ícone/categoria/título, faixa única de propriedades (status, período/prazo, editar/excluir), progresso segmentado (`X/Y marcos` ou `X/Y tarefas`), navegação Meta ↔ Marco com breadcrumb `← <Nome da meta>`, checkboxes clicáveis (`Checkbox.task-completion`) para tarefas do marco, lista visual de hábitos (taxa e streak, sem checkbox) e botão `ghost` **Abrir no Checklist**.
  - Vínculos em Hoje e Hábitos:
    - [`HabitOccurrenceRow.tsx`](../../apps/client/src/components/dashboard/HabitOccurrenceRow.tsx): chip compacto `h-6 text-xs` exibindo `Hábito · Meta <título>` ou `Hábito · Marco <título>` quando presente.
    - [`HabitsPage.tsx`](../../apps/client/src/pages/HabitsPage.tsx), [`HabitCard.tsx`](../../apps/client/src/components/habits/HabitCard.tsx) e [`HabitEditorDialog.tsx`](../../apps/client/src/components/habits/HabitEditorDialog.tsx): agrupamento **Ligados a metas** vs **Hábitos independentes** (direção C), chip de meta/marco no card e seleção/limpeza de Meta e Marco no editor (limpar meta limpa o marco).

### Comandos executados e resultados (S5A)

| Área | Comando | Resultado |
| --- | --- | --- |
| Cliente (lint + tsc + complexidade) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 65 arquivos de teste, 492 testes passaram, 0 falhas (inclui 12 testes novos em `goals-shell-sheet.test.tsx`, `app-contexts.test.tsx`, `app-sidebar.test.tsx`, `today-habits.test.tsx` e `habits-page.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S5A

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **Playwright / regressão visual:** não foram executados testes E2E nem capturas visuais de navegador nesta rodada; fica registrado como lacuna para conferência visual com a API local ativa.
- **Fora do escopo S5A (mantido para S5B, S6 e S7):** visões dedicadas Checklist detalhada (S5B), Resumo editorial completo (S6) e Roadmap/Timeline (S7).

## S5B — Metas: Visão Checklist Editorial (`/goals?view=checklist`)

- **Escopo entregue (frontend; sem novas dependências, apenas shadcn + tokens semânticos):**
  - Camada de dados e regras puras:
    - [`hooks/useGoals.ts`](../../apps/client/src/hooks/useGoals.ts): adição de `useCreateMilestoneTask` (POST `/task/user/{userId}` com `milestoneId` e `Idempotency-Key`, invalidando queries de `goals` e `tasks`), mantendo consumo exclusivo de `useGoalsTree` (`/goals/user/{userId}/tree`) sem estado duplicado.
    - [`lib/goal-checklist.ts`](../../apps/client/src/lib/goal-checklist.ts): funções puras para estado do *stepper rail* (`concluded`, `overdue`, `in_progress`, `neutral`), rótulos acessíveis, regra D6 do banner contextual "Concluir marco" (`shouldShowConcludeMilestoneBanner`), contagens de itens abertos para avisos de conclusão, progresso `X/Y` com `—` sem itens e formatação de recorrência/horário dos hábitos.
  - Visão Checklist — B · Editorial:
    - [`GoalChecklist.tsx`](../../apps/client/src/components/goals/GoalChecklist.tsx) e [`GoalChecklistCard.tsx`](../../apps/client/src/components/goals/GoalChecklistCard.tsx): cada meta em `Card + Collapsible` com bloco de ícone (catálogo fechado) + ponto de status, título em destaque, categoria, descrição, progresso `X/Y marcos` (`—` sem marcos), período, prazo/atraso, consistência, seletor de status clicável (`If-Match`), ações (abrir `GoalDetailSheet`, adicionar marco, editar e excluir) e confirmação com aviso ao concluir meta com marcos abertos ou marco com tarefas abertas sem concluir filhos automaticamente.
    - [`GoalChecklistMilestoneItem.tsx`](../../apps/client/src/components/goals/GoalChecklistMilestoneItem.tsx): trilha vertical de marcos (*stepper rail*) com nó verde + `✓` apenas em `CONCLUDED`, ponto laranja em `ON_DOING`, neutro em `PENDING`/`BACKLOG`/`PAUSED` e vermelho (`negative`) em marco ativo atrasado; sinalização visual + textual para `outOfGoalRange`; superfície expandida (`bg-muted/20`) com tarefas em `Checkbox.task-completion` clicável, criação inline `+ Adicionar tarefa` com validação e `Idempotency-Key`, e banner contextual **Concluir marco** aos 100% mantendo status manual (D6).
    - [`GoalChecklistHabitsStrip.tsx`](../../apps/client/src/components/goals/GoalChecklistHabitsStrip.tsx): faixas dedicadas e separadas para hábitos de apoio do marco e hábitos ligados diretamente à meta, com ícone `Repeat`, recorrência, horário, taxa e streak — nunca misturados com checkboxes de conclusão.
    - [`GoalsPage.tsx`](../../apps/client/src/pages/GoalsPage.tsx): integração de `GoalChecklist` e `GoalChecklistSkeleton` em `/goals?view=checklist`, busca expandida (`HeaderSearch`) e filtros de Status + Meta (`HeaderFilterButton`, sincronizados via `?goal=`), preservando estados carregando, vazio (`"Crie sua primeira meta"`) e erro (`Alert` + nova tentativa).

### Comandos executados e resultados (S5B)

| Área | Comando | Resultado |
| --- | --- | --- |
| Cliente (lint + tsc + complexidade) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 66 arquivos de teste, 501 testes passaram, 0 falhas (inclui 9 testes novos em `goals-checklist.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S5B

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **Playwright / regressão visual:** não foram executados testes E2E em navegador nem capturas visuais de desktop/celular nos dois temas nesta rodada; a conferência visual com a API local ativa permanece registrada como lacuna.
- **Fora do escopo S5B (mantido para S6 e S7):** visão Resumo editorial completa (S6) e Roadmap/Timeline (S7).

## S6 — Metas: Visão Resumo Editorial (`/goals?view=summary`, visão padrão)

- **Escopo entregue (frontend; sem alteração de API nem novas dependências, apenas shadcn + tokens semânticos):**
  - Camada de dados e regras puras:
    - [`services/goalService.ts`](../../apps/client/src/services/goalService.ts): normalização defensiva de `goalService.summary` alinhada a `goalService.tree`.
    - [`lib/goal-summary.ts`](../../apps/client/src/lib/goal-summary.ts): funções puras fiéis à seção Métricas da spec (`formatSummaryProgress` com `—` sem itens, `rateToPercent`, `consistencyRateFromSums`, `segmentedConsistencyBlocks` em 10 blocos, `milestoneTaskSegments`, `selectUpcomingMilestones`, `formatAttentionItem` para os 3 fatos `GOAL_OVERDUE`, `MILESTONE_OVERDUE` e `HABIT_MISSED`, e filtros por metas visíveis).
  - Visão Resumo — B · Editorial:
    - [`GoalSummary.tsx`](../../apps/client/src/components/goals/GoalSummary.tsx): layout Bento assimétrico 8/4 no desktop (`lg:grid-cols-12`, empilhado no celular) com `GoalSummarySkeleton` e alternância entre visão geral e modo meta específica (`?goal=<id>`).
    - [`GoalSummaryCards.tsx`](../../apps/client/src/components/goals/GoalSummaryCards.tsx): `GoalPresentationCard` (ícone do catálogo fechado + ponto de status, título, descrição curta, metadados de categoria, período e prazo/atraso, indicador circular SVG de progresso `X/Y marcos`/`—` e barra linear sutil no rodapé; clique abre o `GoalDetailSheet` sem redirecionar), `GoalConsistencySection` (`Consistência · 28 dias` com ícone da meta, barra segmentada de 10 blocos, percentual e popover `Info` lembrando explicitamente que consistência de hábitos nunca altera o progresso da meta — D6) e `GoalUpcomingMilestonesSection` (`Próximos marcos` em grade de 2 colunas com barra segmentada por tarefa substituindo Consistência no modo `?goal=<id>`).
    - [`GoalSummarySidebar.tsx`](../../apps/client/src/components/goals/GoalSummarySidebar.tsx): `GoalWeeklyPulseCard` (`Pulso da semana` / `Pulso da meta` com gauge radial SVG semântico sem dependência externa + 3 mini cards explícitos derivados de `GoalWeeklyPulse`) e `GoalAttentionCard` (`Precisa de atenção` factual com hierarquia uniforme de 2 linhas, título + badge à direita e detalhe abaixo, abrindo o detalhe correspondente no `GoalDetailSheet`).
    - [`GoalsPage.tsx`](../../apps/client/src/pages/GoalsPage.tsx): integração de `useGoalsSummary`, `GoalSummary` e `GoalSummarySkeleton` com `summary` como visão padrão de `/goals`, preservando estados carregando, vazio (`"Crie sua primeira meta"`), erro (`Alert` + nova tentativa) e complexidade ≤ 20 por função.

### Comandos executados e resultados (S6)

| Área | Comando | Resultado |
| --- | --- | --- |
| Cliente (lint + tsc + complexidade) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 67 arquivos de teste, 506 testes passaram, 0 falhas (inclui 5 testes novos em `goals-summary.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S6

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **Playwright / regressão visual:** não foram executados testes E2E em navegador nem capturas visuais de desktop/celular nos dois temas nesta rodada; a conferência visual com a API local ativa permanece registrada como lacuna.
- **Fora do escopo S6 (mantido para S7):** visão Roadmap/Timeline (`/goals?view=roadmap`).

## S7 — Metas: Visão Roadmap (`/goals?view=roadmap`) e validação E2E/visual consolidada

- **Escopo entregue (frontend; sem alteração de API nem novas dependências, reutilizando `lib/timeline.ts` e `lib/objective-timeline.ts` — D9):**
  - Regras puras da timeline de metas:
    - [`lib/goal-timeline.ts`](../../apps/client/src/lib/goal-timeline.ts): `isGoalItemOverdue`, `goalTimelineTone`, `goalTimelineWindow` (reutilizando `objectiveWindow` sobre todas as metas e marcos datados, inclusive marcos fora do período da meta), `layoutGoalTimeline` (separa grupos datados e lista unificada `Sem prazo` com metas e marcos sem período) e `goalTimelineAccessibleLabel` (rótulo acessível completo com tipo, título, status por texto, período, duração, atraso e aviso de fora do período).
  - Componentes da visão Roadmap — B · Editorial:
    - [`GoalTimeline.tsx`](../../apps/client/src/components/goals/GoalTimeline.tsx): consome os mesmos dados da Checklist (`useGoalsTree` via `GoalsPage`, sem estado duplicado nem chamada a `/summary`), escalas **Semana | Mês | Trimestre** sincronizadas em `?scale=`, botão **Hoje** com rolagem respeitando `prefers-reduced-motion` (`useTimelineScroll`), botão de tela cheia (`Maximize2`/`Minimize2`), faixa vertical de Hoje (`bg-now/10` + `sr-only`), `GoalTimelineSkeleton`, estado vazio sem metas datadas com orientação e seção **`Sem prazo (N)`** clicável para abrir o `GoalDetailSheet`.
    - [`GoalTimelineGroup.tsx`](../../apps/client/src/components/goals/GoalTimelineGroup.tsx): linhas de Meta com Marcos como filhos recolhíveis (`Collapsible`), barras posicionadas por `startDate..dueDate` sem colisão visual (uma linha por meta/marco), destaque de metas e marcos ativos atrasados no token `negative` com ícone e texto (nunca só cor), foco acessível fora da coluna fixa (`scroll-ml-objective-timeline-sidebar` em [`tailwind.config.ts`](../../apps/client/tailwind.config.ts) + `scrollIntoView` em `:focus-visible`), tooltips de período/status e densidade compacta no celular.
    - [`GoalsPage.tsx`](../../apps/client/src/pages/GoalsPage.tsx): integração de `GoalTimeline` e `GoalTimelineSkeleton` em `/goals?view=roadmap`, remoção dos placeholders transitórios (`GoalOverviewCard` e `GoalsSkeleton`), sincronização completa com `HeaderSearch` e filtros de Status + Meta (`?goal=`).
  - Validação visual/Playwright:
    - [`e2e/visual/fixtures.ts`](../../apps/client/e2e/visual/fixtures.ts): adição das rotas sintéticas padrão `/goals/user/1/tree` e `/habits/user/1/occurrences` para compatibilidade da suíte visual com `SidebarGoals` e `DashboardPage`.
    - [`e2e/visual/goals-roadmap.spec.ts`](../../apps/client/e2e/visual/goals-roadmap.spec.ts): verificação em Chromium real nos 4 perfis (`desktop-light`, `desktop-dark`, `mobile-light`, `mobile-dark`) cobrindo renderização, faixa de hoje, ausência de overflow horizontal na página, escalas `?scale=`, marcos recolhíveis, lista `Sem prazo (N)` e abertura/fechamento do `GoalDetailSheet`.

### Comandos executados e resultados (S7)

| Área | Comando | Resultado |
| --- | --- | --- |
| Cliente (lint + tsc + complexidade) | `cd apps/client && npm run lint` | 0 erros (18 avisos pré-existentes fora dos arquivos alterados; complexidade ≤ 20 por função) |
| Cliente (Vitest) | `cd apps/client && NODE_OPTIONS=--no-experimental-webstorage npm test` | 68 arquivos de teste, 511 testes passaram, 0 falhas (inclui 5 testes novos em `goals-roadmap.test.tsx`) |
| Cliente (build) | `cd apps/client && npm run build` | OK (`vite build` concluído) |
| Cliente (Playwright visual — 4 perfis) | `cd apps/client && npx playwright test -c playwright.visual.config.ts e2e/visual/goals-roadmap.spec.ts` | 4/4 passaram (`desktop-light`, `desktop-dark`, `mobile-light`, `mobile-dark`, zero overflow horizontal) |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

### Lacunas e observações da S7

- **Ambiente local Node 26:** a execução local da suíte Vitest utilizou `NODE_OPTIONS=--no-experimental-webstorage` para evitar conflito com `jsdom` em Node `v26.3.0` (o CI usa Node 22).
- **E2E full-stack com API local (`npm run test:e2e`):** a verificação em navegador da S7 foi executada com Playwright (`playwright.visual.config.ts`) sobre rotas sintéticas nos 4 perfis (desktop/mobile, claro/escuro). A execução da suíte `npm run test:e2e` contra a API local ativa (PostgreSQL + Spring Boot em `127.0.0.1:8080`) permanece registrada como lacuna para integração full-stack.

## Validação de regressão visual em Docker (`linux/amd64`) e atualização de baselines

- **Contexto:** no workflow `Regressão visual / test-visual` do PR #140 (`main`), 76 testes passaram e 2 falharam em [`project-board.spec.ts`](../../apps/client/e2e/visual/project-board.spec.ts#L108) (`project-board-filters-desktop-light-linux.png` e `project-board-filters-desktop-dark-linux.png`).
- **Inspeção visual dos diffs (`expected` / `actual` / `diff`):** confirmou que 100% da divergência nos temas claro e escuro ocorre exclusivamente na sidebar de Trabalho devido à mudança esperada da spec (D10): inclusão dos itens **Metas** e **Hábitos** (ordem *Início, Hoje, Projetos, Metas, Hábitos, Explorar*), deslocamento da seção **Projetos** e inclusão do grupo recolhível **Metas** (`SidebarGoals`, com estado vazio *Nenhuma meta ativa.*) abaixo de **Projetos**. Nenhuma alteração ou regressão foi encontrada no cabeçalho, breadcrumb, colunas do quadro, cards ou painel de filtros.
- **Baselines atualizadas em Docker `linux/amd64` (`mcr.microsoft.com/playwright:v1.65.0-noble@sha256:9beb546099e11f52d62e505537914870e01a67e0e6b00ae41da4775324e73dbe`):**
  - [`project-board-filters-desktop-light-linux.png`](../../apps/client/e2e/visual/project-board.spec.ts-snapshots/project-board-filters-desktop-light-linux.png)
  - [`project-board-filters-desktop-dark-linux.png`](../../apps/client/e2e/visual/project-board.spec.ts-snapshots/project-board-filters-desktop-dark-linux.png)

### Comandos executados e resultados (regressão visual Docker)

| Área | Comando | Resultado |
| --- | --- | --- |
| Reprodução da divergência | `docker run --rm --platform linux/amd64 --ipc=host --user "$(id -u):$(id -g)" -e HOME=/tmp --mount "type=bind,source=$PWD/apps/client,target=/client" --tmpfs /client/node_modules:exec,mode=1777 --workdir /client mcr.microsoft.com/playwright:v1.65.0-noble@sha256:9beb546099e11f52d62e505537914870e01a67e0e6b00ae41da4775324e73dbe bash -euc 'npm ci --no-audit --no-fund; npm run test:visual -- --grep "painel de filtros do quadro em claro e escuro"'` | 2 falhas reproduzidas (`desktop-light` e `desktop-dark`, 3366 px / 1% restritos à sidebar de Trabalho); 2 passaram (`mobile-light` e `mobile-dark`) |
| Atualização das baselines | `docker run --rm --platform linux/amd64 --ipc=host --user "$(id -u):$(id -g)" -e HOME=/tmp --mount "type=bind,source=$PWD/apps/client,target=/client" --tmpfs /client/node_modules:exec,mode=1777 --workdir /client mcr.microsoft.com/playwright:v1.65.0-noble@sha256:9beb546099e11f52d62e505537914870e01a67e0e6b00ae41da4775324e73dbe bash -euc 'npm ci --no-audit --no-fund; npm run test:visual -- --update-snapshots=all --grep "painel de filtros do quadro em claro e escuro"'` | 4/4 passaram; apenas `project-board-filters-desktop-light-linux.png` e `project-board-filters-desktop-dark-linux.png` regenerados |
| Suíte visual completa (sem `--update-snapshots`) | `docker run --rm --platform linux/amd64 --ipc=host --user "$(id -u):$(id -g)" -e HOME=/tmp --mount "type=bind,source=$PWD/apps/client,target=/client" --tmpfs /client/node_modules:exec,mode=1777 --workdir /client mcr.microsoft.com/playwright:v1.65.0-noble@sha256:9beb546099e11f52d62e505537914870e01a67e0e6b00ae41da4775324e73dbe bash -euc 'npm ci --no-audit --no-fund; npm run test:visual'` | 78 testes passaram, 14 ignorados (por viewport desktop/mobile), 0 falhas |
| Documentação | `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | OK |

## Resumo consolidado (S1–S7)

| Fatia | Entrega principal | Status | Cobertura de validação |
| --- | --- | --- | --- |
| **S1** | Ocorrências virtuais de hábitos na Hoje (`GET /habits/user/{id}/occurrences`, `FOR NO KEY UPDATE`, `HabitOccurrenceRow`) | Concluída | API unitário + PostgreSQL dedicado + Vitest + lint/build |
| **S2** | Horário opcional de hábito (Flyway `V19`, vigência amanhã, faixas horárias na Hoje) | Concluída | API unitário + PostgreSQL dedicado (V19) + Vitest + lint/build |
| **S3** | Página `/habits`, `DELETE …/pauses/{startDate}`, streak atual/maior e tour guiado | Concluída | API unitário + PostgreSQL dedicado + Vitest + lint/build |
| **S4** | Domínio Metas/Marcos (Flyway `V20`, CRUD `If-Match`/`Idempotency-Key`, vínculos hábito/tarefa, contrato MCP fechado) | Concluída | API unitário + PostgreSQL dedicado (`GoalsPostgresTest`, `McpP2PostgresTest`) + OpenAPI/tipos + Vitest |
| **S5A** | Shell `/goals`, `SidebarGoals`, editores, `GoalDetailSheet` e vínculos em Hoje e Hábitos | Concluída | Vitest + lint/build + docs |
| **S5B** | Visão Checklist Editorial (`/goals?view=checklist`) com stepper rail, tarefas inline, banner D6 e faixas de hábitos | Concluída | Vitest + lint/build + docs |
| **S6** | Visão Resumo Editorial (`/goals?view=summary`, padrão) com bento 8/4, Consistência 28d, Pulso e Atenção factual | Concluída | Vitest + lint/build + docs |
| **S7** | Visão Roadmap Editorial (`/goals?view=roadmap`) sobre `lib/timeline.ts` + validação Playwright em 4 perfis + regressão visual Docker `linux/amd64` | Concluída | Vitest (68 arquivos / 511 testes) + suíte visual Docker `linux/amd64` (78/78, 0 falhas) + lint/build + docs |
