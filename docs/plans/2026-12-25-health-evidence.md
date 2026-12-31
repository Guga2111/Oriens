# Evidências — Saúde

Registro cumulativo de validação das entregas da [spec de Saúde](2026-12-25-health-design.md).

## #322 — Fundação: perfil físico, metas e peso de tendência (31/12/2026)

- **Aprovações do dono (28/12/2026):** schema `health_*`, rotas `/api/v1/health/**`, fórmula e limites, conforme a spec. Registradas na tabela de decisões no primeiro commit da branch, antes do código.
- **Entrega:** pacote [`health/`](../../apps/api/src/main/java/com/oriens/oriens_api/health) ([ADR 028](../decisions/028-pacote-health-por-funcionalidade.md)), migração [`V30`](../../apps/api/src/main/resources/db/migration/postgresql/V30__health_foundation.sql), contrato OpenAPI e tipos do cliente. O contrato está descrito na [spec](2026-12-25-health-design.md#contrato-da-fundação-322).

### Critérios e provas

| Critério | Prova |
| --- | --- |
| Posse e 404 | `aWeighingOfAnotherAccountIsNotFoundAndStaysIntact`, `eachAccountOnlySeesAndChangesItsOwnProfile`. As rotas do perfil não recebem ID |
| `If-Match` | `aStaleOrMissingVersionIsRefused`, `anEditReplacesTheWeightAndTheNoteByVersion`, `oneOfTwoFirstSavesAtTheSameTimeWinsAndTheOtherConflicts` |
| `Idempotency-Key` | `repeatingTheRequestWithTheSameKeyDoesNotWeighTwice` |
| Uma pesagem por dia, inclusive simultâneas | `aWeighingWaitsForAnotherOfTheSameDayAndTheLastValueStays`, `manyWeighingsAtTheSameTimeLeaveOneRowPerDay` (8 gravações), `theDatabaseRefusesASecondWeighingOfTheDay` |
| Exemplo do plano (`2.900`, `2.630`, `158/358/63`, `3 L`, 27 semanas) | `HealthPlanTest.matchesTheExampleOfTheSpec` e, por HTTP, `theFirstSaveAnswersThePlanOfTheSpecAndTheWeightBecomesTheFirstWeighing` |
| Idade e limites | `HealthPlanTest`, `ProfileLimitsTest` (os dois lados de cada limite), `theEighteenthBirthdayOpensThePlanInRecifeAndNotInUtc`, `theAnswerSaysWhenTheLowestCaloriesPrevail` |
| Tendência `80,0` → `80,08`, `Δd > 1`, primeira pesagem | `WeightTrendTest`, `theTrendFollowsTheExampleOfTheSpec` |
| Edição e exclusão de pesagem antiga | `changingAnOldWeighingRecalculatesEveryLaterTrend` |
| Dados insuficientes | `theWeeklyPaceNeedsTwoWeighingsInTheLastSevenDays` |
| Sem N+1 | `theHistoryReadsInAFixedNumberOfQueries`: 2 consultas com 1 e com 25 pesagens |
| Exclusão de conta | `AccountDeletionPostgresTest`, com as duas tabelas e uma pesagem concorrente |
| Nada em log | `thePhysicalDataNeverReachesTheLog`, `theWeightAndTheNoteNeverReachTheLog` |

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test` sem as classes `Mcp*PostgresTest`, com `-DforkCount=2` | 746 testes, 0 falhas, 3 ignorados |
| `scripts/postgres-tests.sh McpPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 166 testes, 0 falhas, 11 ignorados |
| `bun run lint` | 0 erros, 19 avisos de Fast Refresh |
| `bun run test` com Node 22.24.0 | 690 testes, 0 falhas |
| `bun run build` | concluído |
| `check-docs-links.py` e o teste dele | sem erros |

Os testes ignorados são provas opcionais, ligadas por variável de ambiente. As duas suítes da API rodaram ao mesmo tempo, em cópias separadas; juntas, cada classe roda uma vez.

### Lacunas

- Com Node 26, `auth-session.test.tsx` e `habits-page.test.tsx` falham (23 testes) na `main` e nesta branch, por falta de `localStorage`. O projeto usa o Node 22, em que passam.
- E2E e regressão visual não se aplicam: não há mudança de tela.
- O plano só é calculado ao salvar. O quarto passo do protótipo mostra o plano antes disso, então a #327 precisa decidir entre repetir a fórmula no cliente e pedir uma rota de prévia.
- Só as metas atuais existem. Comparar dias passados com a meta daquela época, na #326 ou na #330, exigiria guardar o histórico.
