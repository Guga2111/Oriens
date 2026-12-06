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
