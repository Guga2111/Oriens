# Lazer: evidência de implementação

Registro de evidência do objetivo #20 do Oriens, “Lazer — MVP”, definido na
[spec do Lazer](2026-12-07-entertainment-design.md). As tarefas entram por PR na
branch de integração `Guga2111/entertainment-mvp-main`, que não roda o CI. Por
isso, cada PR registra aqui a validação local completa.

Cada tarefa tem uma seção com o PR, os SHAs revisados, os comandos executados e
os resultados, os critérios de aceite com a prova de cada um, as capturas
(quando houver tela) e as lacunas.

## #223 — Fundação do catálogo

Branch `feat/entertainment-223-catalog-foundation`, base
`origin/Guga2111/entertainment-mvp-main` em `312a67c`. O PR registra o head
revisado.

**Entregue.** ADR 019 do pacote `entertainment/`, migração
`V21__entertainment_catalog.sql` (`media_item`, `media_external_ref` com
`UNIQUE (provider, external_id)` e `anime_season_slice`), portas
`CatalogProvider` e `AnimeSliceSource` com tipos só do Oriens, seleção de
adapter por `oriens.entertainment.providers.<tipo>`, busca unificada
(`GET /entertainment/search`), resolver item (`POST /entertainment/items/resolve`),
cache Caffeine (busca 1 h, detalhe 24 h), allowlist de imagens, HTML reduzido a
texto e as quatro variáveis no `.env.example`. Nenhum adapter real: os testes
usam `FakeCatalogProvider`.

**Critérios de aceite.**

| Critério | Prova |
| --- | --- |
| Uma fonte falhando devolve os outros grupos e indica qual falhou | `EntertainmentCatalogPostgresTest.searchWithOneSourceFailingReturnsTheOtherGroupsAndFlagsTheFailedOne` (HTTP 200, grupo `GAME` com `FAILED` e “Jogos indisponíveis no momento.”); `CatalogSearchTest.aFailingSourceOnlyFailsItsOwnGroups` e `aSlowSourceTimesOutWithoutHoldingTheOthers` |
| Resolver o mesmo item duas vezes não duplica | `resolvingTheSameItemTwiceDoesNotDuplicate` (mesmo id, uma linha em `media_external_ref` e em `media_item`) e `concurrentFirstResolutionsKeepOneItem` (6 resoluções simultâneas, um item) |
| URL de imagem fora da allowlist é descartada | `CatalogSanitizerTest.dropsImagesOutsideTheAllowlist`, `CatalogSearchTest.resultsLeaveWithImagesOnAllowedHostsOnly` e, no banco, `resolvingTheSameItemTwiceDoesNotDuplicate` (`cover_large_url` e `banner_url` nulos) |
| Sem chave, a API sobe e o tipo responde 503 | O contexto de `EntertainmentCatalogPostgresTest` sobe com `BOOK` sem propriedade e `ANIME` apontando para um adapter que não é bean; `typeWithoutKeyAnswers503AndTheRestOfTheSearchStillWorks` (503 `TEMPORARILY_UNAVAILABLE` na busca e no resolver). `OpenInViewPostgresTest` sobe sem nenhuma fonte e recebe 503 da busca |
| Testes de unidade e PostgreSQL verdes, com validação local completa | Tabela abaixo |

Também cobertos: cache por termo normalizado e expiração em 1 h com relógio
falso (`repeatedSearchWithinOneHourUsesTheCacheByNormalizedTerm`), falha não
cacheada, chamadas em paralelo, termo de 2 a 100 caracteres, cliente sem campos
de catálogo (`theClientOnlyNamesTheReference`, 400 para campo extra e para
`externalId` fora do padrão), 404 para referência desconhecida ou de outra
fonte, 503 para falha da fonte e 401 sem conta válida.

**Validação local** (macOS, JDK 25, Docker com Testcontainers e PostgreSQL 17,
Node 26.3.0).

| Comando | Resultado |
| --- | --- |
| `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 346 testes, 0 falhas, 5 ignorados (pré-existentes); BUILD SUCCESS |
| `scripts/postgres-tests.sh` (McpP2, McpP3 e McpP4) | 140 testes, 0 falhas, 9 ignorados |
| `scripts/postgres-tests.sh CatalogSanitizerTest CatalogSearchTest CatalogProvidersTest EntertainmentCatalogPostgresTest OpenApiContractTest OpenInViewPostgresTest ControllerContractTest` | verde após as correções da revisão |
| `cd apps/client && npm ci && npm run lint && npm run build` | 0 erros de lint (18 avisos já existentes); build ok |
| `cd apps/client && NODE_OPTIONS=--no-webstorage npm test` | 68 arquivos, 518 testes verdes, inclusive a conferência do `schema.gen.ts` |
| `python3 -B scripts/check-docs-links.py` e testes do checker | 0 erros; 8 testes ok |

O `docs/contracts/openapi.json` mudou só de forma aditiva (duas rotas e os
schemas novos), e o `schema.gen.ts` foi regerado com `npm run api:types`.

**Lacunas.**

- `npm test` sem a flag falha em `auth-session.test.tsx` e `habits-page.test.tsx`
  (23 testes) com `window.localStorage` indefinido. A falha é do Node 26 da
  máquina, cujo Web Storage nativo encobre o do jsdom, e se repete na base
  `312a67c` com o `schema.gen.ts` original. O guia pede Node 22, que não está
  instalado. Com `NODE_OPTIONS=--no-webstorage`, a suíte inteira passa.
- Sem capturas: a tarefa não muda telas.
- Nenhum adapter real nem chamada de rede: os adapters chegam na #225 a #228.

## #224 — Tracking: biblioteca, ciclos e registros

Branch `feat/entertainment-224-tracking`, base
`origin/Guga2111/entertainment-mvp-main` em `839234d`. O PR registra o head
revisado.

**Entregue.** Migração `V22__entertainment_tracking.sql` (`library_entry`,
`consumption_cycle` e `consumption_record`, com `CHECK` por tipo de registro,
índices únicos parciais por episódio e por filme assistido, FKs compostas com
`user_id` e `ON DELETE CASCADE` para `users`), as rotas `/entertainment/library`
(listar, adicionar com `Idempotency-Key`, detalhe, `PATCH` e exclusão com
`If-Match`, `PATCH` do ciclo, marcar e desmarcar episódios, sessões de jogo e de
leitura com `Idempotency-Key`, filme assistido e exclusão de registro), o
recálculo do progresso a partir dos registros na mesma transação, a conclusão
automática, o próximo episódio e **Aguardando lançamento** pelo `Clock` do
produto. O `data-inventory.md` registra as três tabelas.

**Critérios de aceite.**

| Critério | Prova |
| --- | --- |
| Os exemplos da seção “Tracking” reproduzem os totais | `EntertainmentLibraryPostgresTest`: `frierenSecondSeasonIsFiveOfTenAndTheTenthEpisodeCompletesTheCycle` (5/10 depois de “até aqui” no 4 e “marcar próximo”; o 10º conclui), `airingSeriesCaughtUpIsAwaitingReleaseAndRefusesUnreleasedEpisodes` (8/12 e Aguardando lançamento), `markingTheSameEpisodeAgainDoesNotDuplicateAndAnUnmarkedOneIsNext` (ep. 3 é o próximo), `gameSessionsAddUpToTwoHoursFifteenWithoutAPercentage` (135 min, sem percentual) e `bookPageIsEightyOfThreeThirtySixAndTwentyFourAfterTheCorrection` (80/336, 24%, 80 páginas; 24/336, 7%, 24 páginas). As regras puras estão em `EpisodeScheduleTest` e `LibraryViewsTest` |
| Entrada, ciclo ou registro de outra conta responde 404 em todas as rotas | `anotherAccountGets404OnEveryRouteAndTheOwnersDataStaysIntact`: dez rotas com a entrada alheia, mais ciclo e registro alheios sob uma entrada própria; versão, favorito, nota e registros do dono intactos |
| Marcar o mesmo episódio duas vezes não duplica, e uma versão divergente responde 409 | `markingTheSameEpisodeAgain…`, `concurrentMarksOfOneEpisodeKeepOneRecord` (6 chamadas simultâneas, um registro e um ciclo), `watchingAMovieCompletesItOnce` e `stateFavoritePinRatingAndNotesFollowTheVersions` (409 `VERSION_CONFLICT` na entrada e no ciclo, 428 sem `If-Match`) |
| Listagem e detalhe sem N+1 | `listAndDetailRunAConstantNumberOfQueries`: o mesmo número de consultas com 5 e com 25 entradas dos cinco tipos |
| Testes de unidade e PostgreSQL verdes, com evidência | Tabela abaixo |

Também cobertos: `Idempotency-Key` com reenvio, chave reutilizada (409) e
ausente (428); item repetido (422 `ALREADY_IN_LIBRARY`) e inexistente (404);
exclusão da entrada apagando ciclo e registros; data futura recusada; ação de
outro tipo de mídia recusada; jogo concluído só com `MAIN` ou `FULL`; fixados
primeiro na listagem e filtros por tipo e estado.

**Decisões dentro da spec.** Um registro de progresso também retoma um ciclo
`PLANNED` ou `DROPPED` para `IN_PROGRESS`. Lançado é o episódio dentro do
`releasedCount` da temporada no snapshot. Há episódio futuro quando a próxima
data é posterior a hoje ou quando a temporada anuncia mais episódios do que os
lançados. Mudanças de estado e de nota deixam registros `STATUS` e `RATING`, que
não podem ser excluídos. Desmarcar ou excluir um registro não muda o estado.

**Validação local** (macOS, JDK 25, Docker com Testcontainers e PostgreSQL 17,
Node 26.3.0).

| Comando | Resultado |
| --- | --- |
| `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 365 testes, 0 falhas, 5 ignorados (pré-existentes); BUILD SUCCESS. A primeira rodada acusou `patchCycle` acima do limite de complexidade (24 de 20), corrigido antes da segunda |
| `scripts/postgres-tests.sh` (McpP2, McpP3 e McpP4) | 140 testes, 0 falhas, 9 ignorados |
| `scripts/postgres-tests.sh EpisodeScheduleTest LibraryViewsTest EntertainmentLibraryPostgresTest OpenApiContractTest ControllerContractTest OpenInViewPostgresTest CyclomaticComplexityTest` | verdes; `OpenApiContractTest` regravou o contrato |
| `cd apps/client && npm ci && npm run api:types && npm run lint && npm run build` | 0 erros de lint (18 avisos já existentes); build ok |
| `cd apps/client && NODE_OPTIONS=--no-webstorage npm test` | 68 arquivos, 518 testes verdes, inclusive a conferência do `schema.gen.ts` |
| `python3 -B scripts/check-docs-links.py` e testes do checker | 0 erros; 8 testes ok |

O `docs/contracts/openapi.json` mudou só de forma aditiva: nenhuma rota nem
schema existente mudou, e entraram as rotas de `/entertainment/library` e os
schemas `Entertainment*` (925 linhas). O `schema.gen.ts` foi regerado.

**Lacunas.**

- `npm test` sem a flag falha nos mesmos 23 testes de `auth-session.test.tsx` e
  `habits-page.test.tsx` registrados na #223 (Web Storage do Node 26 da máquina).
- Sem capturas: a tarefa não muda telas.
- O sorteio, o Resumo e o histórico com filtros ficam para a #232, a #233 e a
  Fatia 2. A listagem tem só os filtros de tipo e estado e a ordem padrão
  (fixados, depois a última atividade); os demais filtros e ordenações da Minha
  lista entram com a tela.
