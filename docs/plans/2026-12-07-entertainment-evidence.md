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
