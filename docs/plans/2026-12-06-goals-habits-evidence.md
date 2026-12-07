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
