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
