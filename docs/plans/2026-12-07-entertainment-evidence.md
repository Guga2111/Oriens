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

## #225 — Adapter TMDB: filmes e séries

Branch `feat/entertainment-225-tmdb-adapter`, base
`origin/Guga2111/entertainment-mvp-main` em `e3dc502`. O PR registra o head
revisado.

**Entregue.** O pacote `entertainment/adapter/tmdb` com o `TmdbCatalogProvider`
(id `tmdb`, ids externos `movie:<id>` e `tv:<id>`): busca (`/search/multi`, ou
`/search/movie` e `/search/tv` quando só um tipo é pedido), detalhe em `pt-BR`
com título e sinopse vazios caindo para `en-US`, episódios por temporada,
lançamentos do período (`/discover/movie` e `/discover/tv` por popularidade) e
o `ImageSet` com pôster `w342`/`w780` e backdrop `w1280`, só de
`image.tmdb.org`. O adapter só vira bean com `TMDB_API_READ_TOKEN`, enviado como
Bearer, com timeout de conexão de 2 s, de leitura de 3 s e sem seguir
redirecionamentos. Um `429` vira `CatalogSourceException`, e o resolver responde
503. As propriedades `oriens.entertainment.providers.movie` e `series` apontam
para `tmdb`, e o Compose repassa o token para a API.

Os lançados de uma série vêm dos episódios datados dos especiais e das
temporadas a partir da última exibida, numa só chamada com
`append_to_response`. As temporadas anteriores já foram exibidas inteiras.

Pelas notas do coordenador na tarefa:

- **Em produção na fonte.** A migração `V23__entertainment_snapshot_renewal.sql`
  acrescenta `media_item.in_production` (padrão `false`) e um índice em
  `fetched_at`. O `EpisodeSchedule` considera o sinal: uma série em produção com
  todos os lançados vistos não conclui e fica **Aguardando lançamento**.
- **Renovação ao abrir.** `GET /entertainment/library/{id}` renova o snapshot
  com mais de 7 dias antes de responder, fora de transação e sem o cache de
  24 h. Se a fonte falha, o snapshot antigo continua legível, e o item espera
  15 minutos antes de tentar de novo ao abrir.

**Ajuste da revisão do PR #167.** Um episódio que estreia depois da busca
deixou de ficar “não lançado” até a próxima renovação. No `EpisodeSchedule`,
uma temporada cuja `nextEpisodeDate` já chegou (até hoje, na data do produto)
conta esse episódio como lançado (`releasedCount + 1`, sem passar do total
conhecido da temporada). Marcar, “marcar próximo”, Aguardando lançamento e a
conclusão usam esse valor. Ao abrir, um snapshot com data vencida também é
renovado, mesmo com menos de 7 dias, no máximo a cada 6 horas, porque a fonte
pode ainda listar o mesmo episódio como o próximo. O backoff de 15 minutos e a
renovação fora de transação continuam.

O **job semanal** `entertainment-tmdb-renewal` (segunda às 04:30 em
`America/Recife`, `@SchedulerLock`, `ScheduledJobMetrics`) renova até 2.000
itens do TMDB com mais de 150 dias, um por vez e fora de transação. Uma rodada
que deixa itens velhos porque a fonte falhou conta como falha na métrica.

**Critérios de aceite.**

| Critério | Prova |
| --- | --- |
| Trocar o adapter de filmes por um falso via propriedade não exige mudança fora de `adapter/tmdb` | `TmdbConfigurationTest.aFakeMovieAdapterReplacesTmdbByPropertyWhileSeriesStayOnTmdb` (com o bean TMDB presente, `movie=fake-movies` seleciona o falso e `series=tmdb` continua no TMDB) e `withoutATokenThereIsNoAdapterAndNoRenewal`. `TmdbSnapshotRenewalPostgresTest.moviesAndSeriesComeFromTmdbByDefault` prova a configuração padrão. Os DTOs do TMDB (`TmdbJson`) são package-private: nenhum tipo do TMDB compila fora do pacote |
| Episódio sem data é tratado como não lançado, e episódio sem duração não soma horas | `TmdbCatalogProviderTest.anEpisodeWithoutDateIsNotReleasedAndOneWithoutRuntimeHasNoDuration` (sem `air_date` → `releasedBy` falso; `runtime` nulo ou 0 → duração nula) e `seriesDetailsReadTheCurrentSeasonsByEpisodeAndKeepTheProductionFlag` (T2 com 12 episódios, 8 lançados e o próximo em 27/03). `EpisodeScheduleTest.seasonFromEpisodesCountsReleasedUpToTheFirstUndatedOrFutureOne` |
| O job renova só os itens com mais de 150 dias e roda em uma instância por vez | `EntertainmentLibraryPostgresTest.renewalRewritesOnlySnapshotsOlderThanTheCutoffAndKeepsThemWhenTheSourceFails` (151 dias renovado, 149 dias intacto; com a fonte fora, o snapshot fica e a falha é contada). `TmdbSnapshotRenewalPostgresTest.aRunningRenewalBlocksASecondCallerAndASecondInstance` (um só run, corte em agora − 150 dias, segunda instância sem o lock) e `aRunThatLeavesItemsStaleCountsAsAFailure` (métricas D104) |
| O token nunca aparece em log | O token só entra no cabeçalho `Authorization` (`searchSendsTheBearerTokenOnlyInTheHeader…`). `rateLimitAndErrorsAreSourceFailuresWithoutTheToken` captura a saída com 429, 500, JSON inválido e falha de rede e confere que nem a saída nem a mensagem trazem o token. As mensagens de falha só nomeiam o status ou o tipo da falha |

Também cobertos: `429` e erros como falha da fonte, `404` como item
desconhecido, referência de outra fonte ou malformada sem chamada à fonte,
termo com `&` codificado na query, caminho de imagem fora do padrão descartado,
nota sem votos ausente, timeout de leitura de 3 s contra um servidor local que
não responde (`aSourceThatDoesNotAnswerWithinTheReadTimeoutFails`) e, no banco,
`aSeriesStillInProductionWithEveryReleasedEpisodeWatchedDoesNotCompleteAndAwaitsRelease`
e `openingAnEntryRefreshesASnapshotOlderThanSevenDaysAndKeepsTheOldOneWhenTheSourceFails`
(6 dias sem chamada; 8 dias renovado; fonte fora mantém o snapshot e não repete
a chamada a cada abertura). Da revisão:
`EpisodeScheduleTest.theEpisodeOfAPassedNextAirDateIsReleasedBeforeTheSnapshotIsRefreshed`
e `aPassedNextAirDateNeverGoesPastTheSeasonsKnownEpisodes` e, no banco,
`anEpisodeAiredAfterTheSnapshotIsMarkableAndAPassedAirDateRefreshesTheDetail`
(ep. 9 de 18/03 marcado num snapshot com 8 lançados; sem chamada com menos de
6 horas; renovado com 1 dia).

**Validação local** (macOS, JDK 25, Docker com Testcontainers e PostgreSQL 17).

| Comando | Resultado |
| --- | --- |
| `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 385 testes, 0 falhas, 5 ignorados (pré-existentes); BUILD SUCCESS. Depois do ajuste da revisão: 388 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh` (McpP2, McpP3 e McpP4) | 140 testes, 0 falhas, 9 ignorados (antes do ajuste, que não toca o MCP) |
| `python3 -B scripts/check-docs-links.py` e testes do checker | 0 erros (209 arquivos); 8 testes ok, também depois do ajuste |

O `docs/contracts/openapi.json` não mudou: nenhuma rota nem schema público foi
alterado. Por isso o cliente não muda e não precisou de `npm run api:types`.

**Lacunas.**

- As respostas gravadas em `apps/api/src/test/resources/fixtures/tmdb` foram
  montadas a partir dos formatos documentados do TMDB e reduzidas aos campos
  usados. Não houve captura ao vivo, porque não havia token nesta máquina.
  Confira uma busca e um detalhe reais quando o token estiver no ambiente.
- O alerta do job segue a D104 só pela métrica: `oriens_scheduler_failures_total`
  e `oriens_scheduler_last_success_seconds` com `job="entertainment-tmdb-renewal"`.
  O alerta no Telegram ainda não existe (#172), e as regras ficam no stack de
  observabilidade compartilhado, fora deste repositório.
- Um item que o TMDB deixou de conhecer (404) continua com o snapshot antigo e
  é contado como `missing` a cada rodada. Apagar ou esconder esses itens é uma
  decisão de produto fora desta tarefa.
- Entre as renovações, só o episódio da `nextEpisodeDate` vencida passa a
  contar como lançado. Se mais de um episódio estrear antes da renovação (que
  ocorre ao abrir o item, no máximo a cada 6 horas), os seguintes esperam por
  ela.
- Sem validação do cliente nem capturas: o contrato e as telas não mudaram.

## #226 — Animes: anime-lists e temporadas japonesas sobre o TMDB

Branch `feat/entertainment-226-anime-slices`, base
`origin/Guga2111/entertainment-mvp-main` em `c42d9b8`. O PR registra o head
revisado.

**Entregue.** O pacote `entertainment/adapter/animelists` com o
`AnimeListsSliceSource`, que implementa a porta `AnimeSliceSource`: baixa o
`anime-list-mini.json` da URL fixa do anime-lists com GET condicional
(`If-None-Match`), sem credencial, e devolve a lista com o `ETag` dela. Um `304`
significa lista inalterada. Uma lista ilegível, maior que 16 MiB ou sem nenhum
recorte falha inteira, e uma entrada malformada é ignorada. A porta passou a
receber a versão conhecida e a devolver `Download(version, slices)`, ou vazio
quando nada mudou.

O **job** `entertainment-anime-lists` (terça às 05:00 em `America/Recife`,
`@SchedulerLock`, `ScheduledJobMetrics`) troca o conteúdo de
`anime_season_slice` numa só transação (`AnimeSlices.replace`): quem lê vê a
última versão boa ou a nova, nunca uma mistura. Se o download ou a gravação
falham, a versão anterior continua, e a falha conta na métrica. Na subida, um
ouvinte de `ApplicationReadyEvent` carrega a lista em segundo plano só se a
tabela estiver vazia, com o mesmo lock (`syncIfEmpty`), sem atrasar a prontidão
da API. O source e o job só existem com `TMDB_API_READ_TOKEN`, porque os
recortes cortam séries do TMDB.

O `TmdbCatalogProvider` atende o tipo `ANIME`
(`oriens.entertainment.providers.anime=tmdb`), com ids externos
`anime:<AniDB id>`:

- **Busca.** As séries do resultado são classificadas numa só consulta
  (`AnimeSlices.forSeries`). Uma série com recorte aparece só como as suas
  temporadas japonesas (`ANIME`), na ordem temporada → offset, e nunca como a
  série. Uma série sem recorte continua `SERIES`. Um filme de anime continua
  `MOVIE`.
- **Detalhe e episódios.** Uma chamada traz a série e a temporada recortada
  (`append_to_response=season/N`). O tamanho é o offset do próximo recorte da
  mesma temporada menos o offset, ou o total da temporada menos o offset. O
  episódio N do item é o episódio offset + N no TMDB, com data e duração reais.
  O item tem uma temporada só (1). O título é “<série pt-BR> — Nª temporada”, e
  a capa é o pôster da temporada, ou o da série se a temporada não tiver. O
  item só fica “em produção” quando é o último recorte da temporada e o próximo
  episódio do TMDB cai nele.

**Decisões registradas** (aprovadas pelo coordenador em 08/12/2026):

- A chave estável do recorte é o `anidb_id`, presente e único em todas as
  entradas. Das 7.152 entradas com `themoviedb_id.tv`, 153 não têm `mal_id`.
- Só entradas com `season.tmdb` ≥ 1 viram recorte. A temporada 0 reúne
  especiais, OVAs e filmes, e uma entrada sem temporada (One Piece) deixa a
  série como `SERIES` com as temporadas do TMDB. No arquivo de 08/12/2026 isso
  dá 5.480 entradas, das quais 36 repetem (série, temporada, offset) de outra.
  A primeira do arquivo fica.
- Sem `season.tvdb`, o título usa a temporada do TMDB.
- O `ETag` fica em memória e se perde num restart. A primeira rodada depois
  dele baixa a lista inteira e a regrava, o que mantém a tabela correta.
- O timeout de leitura do download é de 30 s, e o de conexão, de 2 s. O cliente
  JDK do Spring mede o corpo inteiro no timeout de leitura, e 3 s não bastam
  para os 6 MB do arquivo. As chamadas ao TMDB continuam com 3 s.

**Crédito para o rodapé (T7, #229).** “Recorte de temporadas de anime:
[anime-lists](https://github.com/Fribb/anime-lists), de Fribb.”

**Critérios de aceite.**

| Critério | Prova |
| --- | --- |
| Frieren: a T1 (MAL 52991) tem os episódios 1–28, e a T2 (MAL 59978) tem 1–10, mapeados para TMDB T1E29–E38 | `TmdbAnimeSlicesTest.frierenFirstSeasonHasEpisodes1To28OfTmdbSeason1` (`SeasonInfo(1, 28, 28)`) e `frierenSecondSeasonHasEpisodes1To10MappedToTmdbSeason1Episodes29To38` (38 − 28 = 10; o ep. 1 é o TMDB E29 de 16/01/2026, e o 10 é o E38 de 20/03/2026). `AnimeSeasonSliceTest.aSliceRunsToTheNextOffsetOfItsSeasonAndTheLastOneToTheSeasonEnd`. `AnimeListsSliceSourceTest` lê as duas entradas reais (AniDB 17617 e 18886) do arquivo gravado |
| Jujutsu Kaisen T2 (MAL 51009) corresponde à série 95479 do TMDB, T2 | `AnimeListsSliceSourceTest.theRecordedListKeepsOnlyEntriesWithATmdbSeriesSeasonAndTheFirstOfEachPlace` (`AnimeSeasonSlice("17196", 95479, 2, 0, 2)`), `AnimeListsSyncPostgresTest.aRunWritesTheRecordedSlicesAndTheNextRunSendsTheirETagAndKeepsThemWhenUnchanged` (gravado no banco) e `TmdbAnimeSlicesTest.jujutsuKaisenSecondSeasonIsTmdbSeries95479Season2` (episódios 1–23 da T2) |
| One Piece sem recorte usa as temporadas do TMDB | A entrada real (MAL 21, sem `season`) não vira recorte (`AnimeListsSliceSourceTest`, `forSeries` sem a série 37854 no banco), e a busca devolve `tv:37854` como `SERIES` (`aSlicedSeriesIsSearchedAsItsJapaneseSeasonsAndOnePieceWithoutSlicesStaysASeries`). O detalhe de `tv:` não mudou |
| Na busca, a série do TMDB que tem recorte aparece como as suas temporadas japonesas, sem duplicar | `aSlicedSeriesIsSearchedAsItsJapaneseSeasonsAndOnePieceWithoutSlicesStaysASeries`: Frieren e Jujutsu aparecem como `anime:*`, nunca como `tv:209867` ou `tv:95479`, com uma consulta de recortes por busca. `anAnimeMovieStaysAMovieInTheMultiSearch` |
| Testes com um arquivo gravado, sem rede | `fixtures/anime-lists/anime-list-mini.json` tem 13 entradas reais do arquivo de 08/12/2026: Frieren, Jujutsu, One Piece, D.C. (duplicatas), Cardcaptor Sakura (sem `season.tvdb`), um especial, um filme e uma entrada sem TMDB. As respostas do TMDB estão em `fixtures/tmdb/anime-*` e `search-*-anime.json`. Os testes usam `MockRestServiceServer` ou um source simulado |

Também cobertos:

- O job grava, manda o `ETag` na rodada seguinte e não reescreve a lista
  inalterada.
- Uma falha da fonte, ou uma gravação que viola a chave única, mantém a última
  lista boa, conta a falha (`aFailingRunKeepsTheLastGoodListAndCountsAFailure`)
  e preserva o `ETag` dessa lista.
- A carga da subida só roda com a tabela vazia
  (`theStartupLoadOnlyRunsOnAnEmptyTable`).
- **ShedLock:** `aRunningSyncBlocksASecondCallerAndASecondInstance`. Com o
  semanal rodando, o `syncIfEmpty` concorrente volta sem executar, e um
  segundo `JdbcTemplateLockProvider` no mesmo banco não pega o lock.
- Um recorte que o TMDB ainda não lista, ou que sumiu do anime-lists, não chega
  à fonte. Uma temporada no ar espera o próximo episódio
  (`theAiringLastSliceOfASeasonAwaitsItsNextEpisode`: Jujutsu T3, 59 − 47 = 12,
  11 lançados, próximo em 26/03).
- Sem o token, não existe nem o source nem o job
  (`AnimeListsConfigurationTest`).

**Validação local** (macOS, JDK 25, Docker com Testcontainers e PostgreSQL 17).

| Comando | Resultado |
| --- | --- |
| `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 409 testes, 0 falhas, 5 ignorados (pré-existentes); BUILD SUCCESS. Inclui as classes PostgreSQL novas e afetadas (`AnimeListsSyncPostgresTest`, `TmdbSnapshotRenewalPostgresTest`, `EntertainmentCatalogPostgresTest`, `EntertainmentLibraryPostgresTest`, `SchedulerLockPostgresTest`, `OpenInViewPostgresTest`) |
| `scripts/postgres-tests.sh` (McpP2, McpP3 e McpP4) | 140 testes, 0 falhas, 9 ignorados (pré-existentes) |
| `python3 -B scripts/check-docs-links.py` e testes do checker | 0 erros (209 arquivos); 8 testes ok |

O `docs/contracts/openapi.json` não mudou: as rotas e os schemas são os mesmos,
e `ANIME` já existia em `MediaType`. Por isso o cliente não muda e não precisou
de `npm run api:types`.

**Lacunas.**

- **Marca `anime` em filmes.** É uma decisão pendente do dono, porque exige a
  tabela de filmes do anime-lists e a marca no `media_item`. Os filmes de anime
  continuam `MOVIE`, sem marca. Nenhum filtro do MVP depende dela.
- **Lançamentos (#149).** O `/discover/tv` ainda devolve uma série recortada
  como `SERIES`. A visão Em alta de animes e o próximo episódio por recorte
  ficam com a #149.
- **Busca.** Os itens recortados da busca não trazem data nem ano, que só vêm
  com o detalhe. Trazer exigiria uma chamada por série no resultado.
- **Recortes ambíguos.** Recortes de partes de uma mesma temporada japonesa
  (mesmo `season.tvdb`) ficam com o mesmo título. As temporadas do TMDB de uma
  série recortada que nenhum recorte cobre não aparecem. Os dois casos
  dependem da qualidade do anime-lists, um risco aceito na spec. Por exemplo,
  o Jujutsu Kaisen T1 tem 47 episódios pela regra, porque o anime-lists põe a
  T3 no offset 47 da temporada 1 do TMDB.
- **Detalhe de `tv:`.** Uma referência `tv:<id>` de série recortada, resolvida
  diretamente, continua `SERIES`. A busca nunca a oferece.
- **Alerta.** O alerta do job segue a D104 só pela métrica
  (`oriens_scheduler_failures_total` e
  `oriens_scheduler_last_success_seconds` com
  `job="entertainment-anime-lists"`). O alerta no Telegram (#172) e as regras
  ficam no stack de observabilidade compartilhado, fora deste repositório,
  como na #225.
- **Fixtures.** As respostas do TMDB em `fixtures/tmdb/anime-*` foram montadas
  com os formatos documentados e as contagens da spec, sem token nesta
  máquina. O excerto do anime-lists é real (baixado em 08/12/2026, `ETag`
  `76b086bd…`).
- Sem validação do cliente nem capturas: o contrato e as telas não mudaram.

## #227 — Adapter IGDB: jogos, token Twitch, limite de taxa e lançamentos

Branch `feat/entertainment-227-igdb-adapter`, base
`origin/Guga2111/entertainment-mvp-main` em `bbf5fa5`. O PR registra o head
revisado.

**Entregue.** O pacote `entertainment/adapter/igdb` com o `IgdbCatalogProvider`,
que implementa a porta `CatalogProvider` para `GAME`
(`oriens.entertainment.providers.game=igdb`). Os ids externos são os ids de jogo
do IGDB (`ExternalRef("igdb", "1942")`).

- **Credenciais.** O adapter só existe com `IGDB_CLIENT_ID` e
  `IGDB_CLIENT_SECRET` (app confidencial “Oriens” na Twitch). Sem as duas, a API
  sobe e jogos ficam indisponíveis. As variáveis já estavam no `.env.example` e
  agora também vão para a API nos dois compose.
- **Token.** O `IgdbToken` pede o token de app (client credentials) ao endpoint
  fixo da Twitch, com o segredo só no corpo do formulário. O token fica só em
  memória e é reaproveitado até 10 minutos antes de expirar (metade da validade,
  se ela for curta). Um `401` do IGDB descarta o token, e a chamada seguinte
  pede outro. A falha da chamada atual não é repetida.
- **Limite de taxa.** O `IgdbRateLimit` usa um semáforo de 8 vagas (requisições
  abertas) e uma janela deslizante de 1 s com no máximo 4 inícios. Quem não
  consegue começar em 3 s, o orçamento da busca, falha como fonte indisponível.
  Um `429`, um status de erro ou uma falha de rede também falham, sem repetir. A
  busca unificada mostra o grupo “Jogos indisponíveis no momento”, e o resolve
  responde `503 TEMPORARILY_UNAVAILABLE`, como já provado com o adapter falso na
  #223.
- **Busca e detalhe.** Consultas Apicalypse por `POST /v4/games`: nome, resumo,
  data do primeiro lançamento (timestamp em UTC), capa, screenshots, artworks,
  gêneros, plataformas e a nota agregada (críticos, 0–100 → 0–10; sem críticas,
  sem nota). A busca exclui versões e edições (`version_parent = null`), limite
  20, na ordem de relevância do IGDB. O termo perde aspas, barras invertidas e
  caracteres de controle antes de entrar entre aspas na consulta.
- **Lançamentos (#149).** `POST /v4/release_dates` com as datas do período
  (até 500), e depois `POST /v4/popularity_primitives` com as visitas
  (`popularity_type = 1`) dos jogos encontrados. Cada jogo aparece uma vez, na
  primeira data dele no período, ordenado por visitas. Jogo sem popularidade
  vai para o fim. Limite de 20.
- **`ImageSet`.** `t_cover_big` (cards), `t_cover_big_2x` (detalhe) e
  `t_screenshot_big` (banner, do primeiro screenshot ou, sem ele, do primeiro
  artwork), só em `https://images.igdb.com`. Um `image_id` fora do padrão vira
  ausência de imagem.

**Critérios de aceite.**

| Critério | Prova |
| --- | --- |
| O token é reaproveitado até expirar e nunca aparece em log | `IgdbCatalogProviderTest.theTokenIsReusedUntilTenMinutesBeforeItExpires`: duas buscas, uma só chamada à Twitch, até 1 s antes da margem de 10 min; 1 s depois, um token novo. `aTokenIgdbRejectsIsDiscardedAndTheNextCallAsksTwitchAgain` cobre o `401`. `searchGetsTheAppTokenFromTwitchAndSendsItWithTheClientIdOnlyInHeaders` confere o segredo no corpo do formulário e o token só no `Authorization`. `rateLimitErrorsAndTokenFailuresAreSourceFailuresWithoutCredentials` passa por 429, 500, JSON inválido, falha de rede, Twitch `400` e resposta de token incompleta, e confere que nem as mensagens nem a saída capturada trazem o token ou o segredo |
| Rajadas de busca respeitam 4/s, sem erro para o usuário além do 503 controlado | `IgdbCatalogProviderTest.aBurstOfSearchesRespectsFourPerSecondAndEightOpenWithoutFailing`: 10 buscas simultâneas contra um IGDB local (`HttpServer` em `127.0.0.1`, 2 s por resposta). Todas respondem, a 5ª requisição depois de qualquer outra chega mais de 950 ms depois, e o servidor vê no máximo 8 abertas. `IgdbRateLimitTest.noMoreThanFourRequestsStartInAnyOneSecondWindow` (9 chamadas levam duas janelas inteiras), `noMoreThanEightRequestsAreOpenAtOnce` (12 chamadas presas: 8 abertas e 4 esperando) e `aRequestThatCannotStartWithinTheWaitFailsAsASourceFailure` (com espera de 300 ms, 4 começam e 2 falham como `CatalogSourceException`). A tradução dessa falha para o grupo FAILED e para o `503` é o `EntertainmentCatalogPostgresTest` da #223 |
| Nenhum tipo do IGDB sai do pacote do adapter | `IgdbJson`, `IgdbToken`, `IgdbRateLimit` e `IgdbConfiguration` são package-private, e o construtor do provider também. Os métodos públicos do `IgdbCatalogProvider` só usam tipos do Oriens (`CatalogItem`, `ExternalRef`, `ImageSet`, `EpisodeInfo`, `ReleaseInfo`, `MediaType`). Nenhum tipo do IGDB compila fora de `adapter/igdb` |

Também cobertos: a busca e o detalhe com plataformas, gêneros, nota e data
(`detailsReadOneGameByIdWithPlatformsGenresRatingAndDate`), o jogo desconhecido
como vazio, a referência de outra fonte ou malformada (`1942; where id > 0`)
sem chamada à fonte, um termo que tenta fechar as aspas
(`aSearchTermCannotCloseItsQuotesOrAddClauses`), os lançamentos com a ordem por
visitas e a primeira data de cada jogo
(`releasesAreTheMostVisitedGamesDatedInThePeriodEachOnItsFirstDate`) e a
configuração (`IgdbConfigurationTest`: sem uma das duas credenciais não há
adapter; com elas, `GAME` usa o IGDB sem chamar a Twitch na subida).

**Validação local** (macOS, JDK 25, Docker com Testcontainers e PostgreSQL 17).

| Comando | Resultado |
| --- | --- |
| `cd apps/api && ./mvnw -B test -Dtest='Igdb*Test' -Dsurefire.failIfNoSpecifiedTests=false` | 14 testes, 0 falhas |
| `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 423 testes, 0 falhas, 5 ignorados (pré-existentes); BUILD SUCCESS. Inclui as classes PostgreSQL do Lazer e o `OpenApiContractTest` |
| `scripts/postgres-tests.sh` (McpP2, McpP3 e McpP4) | 140 testes, 0 falhas, 9 ignorados (pré-existentes) |
| `python3 -B scripts/check-docs-links.py` e testes do checker | 0 erros (209 arquivos); 8 testes ok |

O `docs/contracts/openapi.json` não mudou: nenhuma rota nem schema público foi
alterado. Por isso o cliente não muda e não precisou de `npm run api:types`.

**Divergência entre a tarefa e a spec.** A descrição da #227 pede
desenvolvedora e publicadora na busca e no detalhe. O snapshot da spec
(`media_item`) e o `CatalogItem` não têm esses campos, e guardá-los exigiria
schema e contrato novos. Vale a spec: o adapter não busca esses dados. Se o
dono quiser exibi-los, a mudança cabe na #240 (time-to-beat, lojas e
plataformas do IGDB) ou numa tarefa nova, com migração aprovada.

**Lacunas.**

- **Fixtures.** As respostas em `apps/api/src/test/resources/fixtures/igdb`
  foram montadas a partir dos formatos documentados do IGDB e da Twitch e
  reduzidas aos campos usados. Não houve captura ao vivo, porque não há
  credenciais da Twitch nesta máquina. Confira um token, uma busca, um detalhe
  e os lançamentos reais quando o app “Oriens” existir.
- **Limite por instância.** O semáforo e a janela valem por processo da API. A
  produção roda uma instância. Com mais de uma, o limite do IGDB precisaria ser
  repartido.
- **Datas.** As datas do IGDB são lidas em UTC, como o IGDB as publica (dia à
  00:00 UTC). Uma data só de ano ou de trimestre aparece como o primeiro dia
  dela.
- **Atribuição.** O crédito ao IGDB no rodapé fica com a UI (#229).
- Sem validação do cliente nem capturas: o contrato e as telas não mudaram.

## #228 — Adapter Google Books: livros, edições, branding e cota

Branch `feat/entertainment-228-google-books-adapter`, base
`origin/Guga2111/entertainment-mvp-main` em `00dc30e`. O PR registra o head
revisado.

**Entregue.** O pacote `entertainment/adapter/googlebooks` com o
`GoogleBooksCatalogProvider`, que implementa a porta `CatalogProvider` para
`BOOK` (`oriens.entertainment.providers.book=googlebooks`). Cada volume é uma
edição, e o id do volume é o id externo (`ExternalRef("googlebooks",
"zV4mEAAAQBAJ")`).

- **Chave.** O adapter só existe com `GOOGLE_BOOKS_API_KEY`. Sem ela, a API
  sobe e livros ficam indisponíveis. A chave vai no cabeçalho
  `X-Goog-Api-Key`, nunca na query string, e agora também vai para a API nos
  dois compose.
- **Busca.** `GET /books/v1/volumes` com `maxResults=40`, `printType=books`
  e `country=BR` (operações com restrição geográfica exigem o país). A ordem
  do Google é mantida. Só saem os volumes sem título e as repetições do mesmo
  volume na página, que ficam no primeiro lugar.
- **Detalhe.** `GET /books/v1/volumes/{id}`. Lê os autores (na ordem do
  Google), `pageCount`, o ISBN-13 (ou, sem ele, o ISBN-10) de
  `industryIdentifiers`, a editora como edição, `publishedDate` e as
  categorias. A descrição HTML passa pelo
  `CatalogSanitizer` e vira texto. A data só é gravada quando é completa. Com
  ano e mês, ou só com o ano, fica só o ano.
- **`ImageSet`.** A capa é a `thumbnail` (ou, sem ela, a `small`), e a capa
  grande é a `medium` (ou, sem ela, a capa). Não há banner. O Google manda as
  URLs em HTTP: só as dos hosts dele passam para HTTPS, sem o efeito de página
  dobrada (`edge=curl`). Qualquer outro host vira ausência de imagem.
- **Autores e link (opção B do dono).** A migração aditiva
  `V24__entertainment_book_authors_source_url.sql` cria em `media_item` as
  colunas `authors jsonb NOT NULL DEFAULT '[]'` e `source_url varchar(2048)`.
  O snapshot grava as duas a cada resolução e a cada renovação (ao abrir depois
  de 7 dias e no job). O item da busca e o `MediaItemView` (resolve e detalhe
  da biblioteca) ganham os campos aditivos `authors` e `sourceUrl`. O link é
  `https://books.google.com/books?id=<id>`. O sanitizador só aceita links
  HTTPS em `books.google.com` e reduz os autores a texto, sem vazios nem
  repetições, com até 20 nomes de até 200 caracteres. TMDB e IGDB deixam a
  lista vazia e o link nulo. O selo “powered by Google” fica com a UI (#231),
  que o mostra no grupo `BOOK`.
- **Lançamentos.** O Google Books não tem lançamentos nem populares, e
  `releases` responde vazio. Na #149, os livros entram pela data de publicação
  futura do snapshot.

**Critérios de aceite.**

| Critério | Prova |
| --- | --- |
| A busca não reordena os resultados da fonte | `GoogleBooksCatalogProviderTest.searchKeepsGooglesOrderAndSendsTheKeyOnlyInItsHeader`: a ordem da resposta gravada se mantém (`zV4mEAAAQBAJ`, `Ab3xDwAAQBAJ`, `Qq9aBQAAQBAJ`), e só saem a repetição e o volume sem título. `theUnifiedSearchKeepsGooglesOrderAndLinksEachBookToItsPage` passa pela `CatalogSearch` real: a mesma ordem, com o link de cada livro |
| Livro sem capa ou sem `pageCount` é aceito, com placeholder e total editável no ciclo | `aBookWithoutCoverOrPageCountIsAccepted`: o volume gravado sem `imageLinks` e sem `pageCount` (e o `pageCount: 0` da busca) vira `ImageSet.NONE` e páginas nulas. `EntertainmentLibraryPostgresTest.aBookWithoutCoverOrPageCountIsTrackedAndItsTotalIsTypedIn`: a entrada sai com capa e páginas nulas, a sessão 0→24 é aceita sem total e sem percentual, e o `PATCH` do ciclo com `totalPages: 240` dá 24/240, 10% |
| A chave nunca aparece em log | `quotaErrorsAndNetworkFailuresAreSourceFailuresAndTheKeyNeverReachesALog`: com o log do `RestClient` em `TRACE`, passa por 429 de cota, 500, JSON inválido e falha de rede no detalhe, e por um 429 na busca unificada (grupo `FAILED`, “Livros indisponíveis no momento.”). Nem as mensagens nem a saída capturada trazem a chave. `searchKeepsGooglesOrderAndSendsTheKeyOnlyInItsHeader` confere a chave só no cabeçalho e nenhuma `key=` na URL |

**Persistência dos autores e do link.**
`EntertainmentLibraryPostgresTest.aBooksAuthorsAndSourcePageArePersistedAndRewrittenByEachRefresh`
grava autores e link na resolução (sem o nome vazio e o repetido, com o nome
longo cortado em 200), reescreve os dois ao abrir o item depois de 7 dias (o
link HTTP vira nulo) e de novo na renovação (`CatalogRenewal`). O
`listAndDetailRunAConstantNumberOfQueries` agora usa livros com autores e link,
e a lista e o detalhe continuam com o mesmo número de consultas para 5 e para
25 entradas. `CatalogSanitizerTest.keepsAuthorsAsTrimmedBoundedPlainTextInTheSourceOrder`
cobre os autores vazios, longos e em excesso. `EntertainmentCatalogPostgresTest`
confere `authors` vazio no JSON da busca de um filme.

Também cobertos: o detalhe com autores (um `null` do Google descartado),
páginas, ISBN, editora, data, categorias e texto
simples (`detailsReadTheEditionWithPagesIsbnPublisherDateCategoriesAndPlainText`),
o volume desconhecido (`404`) como vazio, a referência de outra fonte ou
malformada (`../volumes?q=x`) sem chamada ao Google, o link fora de
`books.google.com` ou sem HTTPS descartado
(`CatalogSanitizerTest.keepsSourcePagesOnlyOnTheirHosts`) e a configuração
(`GoogleBooksConfigurationTest`: sem chave, ou com chave em branco, não há
adapter; com ela, `BOOK` usa o Google Books).

**Achado da revisão, corrigido.** Uma categoria `null` na resposta do Google
fazia o `List.copyOf` do `CatalogItem` lançar `NullPointerException` fora da
`CatalogSourceException`. As categorias nulas agora são descartadas. O fixture
do detalhe tem uma categoria `null`, e o teste falhava antes da correção.

**Validação local** (macOS, JDK 25, Docker com Testcontainers e PostgreSQL 17,
Node 26.3.0).

| Comando | Resultado |
| --- | --- |
| `cd apps/api && ./mvnw -B test -Dtest='GoogleBooks*Test,CatalogSanitizerTest,CatalogSearchTest,EntertainmentLibraryPostgresTest,EntertainmentCatalogPostgresTest,Tmdb*Test,Igdb*Test,OpenApiContractTest' -Dsurefire.failIfNoSpecifiedTests=false` | verde |
| `cd apps/api && ./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` | 435 testes, 0 falhas, 5 ignorados (pré-existentes); BUILD SUCCESS, depois da V24. Inclui as classes PostgreSQL do Lazer e o `OpenApiContractTest` |
| `scripts/postgres-tests.sh` (McpP2, McpP3 e McpP4) | 140 testes, 0 falhas, 9 ignorados (pré-existentes) |
| `cd apps/client && npm ci && npm run api:types && npm run lint && npm run build` | 0 erros de lint (18 avisos já existentes); build ok |
| `cd apps/client && NODE_OPTIONS=--no-webstorage npm test` | 68 arquivos, 518 testes verdes, inclusive a conferência do `schema.gen.ts` |
| `python3 -B scripts/check-docs-links.py` e testes do checker | 0 erros (209 arquivos); 8 testes ok |

O `docs/contracts/openapi.json` mudou só de forma aditiva: o
`EntertainmentSearchItem` ganhou `authors` e `sourceUrl`, e o `MediaItemView`
também. O `schema.gen.ts` foi regerado
com `npm run api:types`.

**Divergências entre a tarefa e a spec.** Na primeira versão do PR, sem
resposta do coordenador, os autores ficaram de fora e o link só ia na busca. Na
revisão do PR #171, o dono escolheu a opção B (migração V24), para cobrir o chip
“Autoria” e o “Ver no Google Books” do protótipo na busca e no detalhe. A spec
foi atualizada (snapshot e migrações).

- **Chave no cabeçalho.** A tarefa e a spec diziam que a chave ia na query
  string e que o adapter não registraria a URL completa. A chave vai no
  cabeçalho `X-Goog-Api-Key`, que a API do Google aceita (conferido em
  08/12/2026 com uma chave inválida: `400 API key not valid`). Assim, nenhuma
  URL a carrega, nem nos logs de depuração do Spring. A seção “Segredos” da
  spec foi atualizada.
- **Editora.** A editora fica no campo `edition`, porque o Google Books não
  informa o número da edição. A UI (#230) deve rotular o campo como editora.

**Lacunas.**

- **Cota diária (fechada na #231).** O dono conferiu no Google Cloud Console
  o limite de **1.000 consultas por dia** do projeto da chave. Protegem a cota
  o cache de 1 h por termo, o `429` tratado como 503 e, na UI (#231), o
  debounce de 400 ms com o mínimo de 2 caracteres, provados em
  `entertainment-search.test.tsx` (nenhuma chamada abaixo de 2 caracteres e
  uma só por pausa de digitação). Nenhum limite por usuário protege a cota de
  um usuário que faça muitas buscas distintas, como nas outras fontes.
- **Fixtures.** As respostas em `apps/api/src/test/resources/fixtures/googlebooks`
  foram montadas com os formatos documentados do Google Books e reduzidas aos
  campos usados. Não houve captura ao vivo, porque não havia chave nesta
  máquina. Confira uma busca e um detalhe reais quando a chave existir.
- **Categorias.** As categorias do Google (“Fiction / Literary”) são gravadas
  como vêm. A normalização entre fontes fica com a #236.
- **Atribuição.** O selo “powered by Google” e o link por resultado são da UI
  de Buscar (#231).
- Sem capturas: nenhuma tela mudou.

## #229 — Shell do Lazer, design system e Minha lista

Branch `feat/entertainment-229-shell-my-list`, base
`origin/Guga2111/entertainment-mvp-main` em `1edd61e`. O PR registra o head
revisado.

**Entregue.**

- **API.** `GET /entertainment/library` filtra e ordena no Postgres: tipos e
  estados múltiplos, favoritos, fixados, faixa de nota, datas de início e de
  conclusão, atividade recente e busca por título ou título original. Os
  fixados vêm sempre primeiro, do mais recente ao mais antigo. Todo filtro e
  toda ordem são fragmentos fixos com valores só em parâmetros, sob
  `e.userId = :owner`, em uma consulta mais a contagem. O OpenAPI mudou só de
  forma aditiva (novos parâmetros de query) e o `schema.gen.ts` foi regerado.
- **Shell.** O contexto Lazer entra no trilho, com barra lateral (Resumo,
  Minha lista, Buscar, Lançamentos), grupo “Fixados” com capas e o rodapé de
  atribuição das fontes. Resumo, Buscar, Lançamentos e o detalhe do item são
  páginas “em breve” até as tarefas delas.
- **Minha lista.** Tabela e capas, com filtros, ordem, busca e visualização
  na URL (sobrevivem a recarregar). Carregando, vazio, sem resultado e erro
  com “Tentar de novo”. Ações rápidas no menu do estado (marcar próximo
  episódio, registrar sessão, atualizar página, marcar como assistido, mudar
  estado e concluir jogo com tipo de conclusão), nota no popover, favoritar e
  fixar. Cada ação troca só o item no cache, sem buscar a lista de novo.
  Mudanças reversíveis oferecem Desfazer e ⌘Z. Um 409 busca a versão atual,
  mostra o conflito e oferece “Tentar de novo”. Sessões de jogo e de leitura
  enviam `Idempotency-Key`.
- **Design system.** Botão ghost sem preenchimento ao passar o mouse
  (sublinha o texto; ícone sozinho fica apagado), variante `overlay` para
  sobre capas, chip editável `DropdownMenuChipTrigger quiet`, aviso com
  Desfazer e `Kbd`, cantos e largura mínima do cabeçalho da tabela, slider de
  faixa, `Progress overImage`, `Badge overlay`, ícone de anime e logos dos
  serviços de streaming (usados nas telas de onde assistir, Fatia 4). O
  `HeaderFilterPanel` ganhou o modo `expanded` do protótipo, opcional, sem
  efeito nas outras telas.

**Paridade visual.** Capturas lado a lado (protótipo à esquerda,
implementação à direita) em 1440×900 e 390×844, claro e escuro:

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
|---|---|---|---|---|
| Tabela | [captura](evidence/entertainment-229/tabela-desktop-light.png) | [captura](evidence/entertainment-229/tabela-desktop-dark.png) | [captura](evidence/entertainment-229/tabela-mobile-light.png) | [captura](evidence/entertainment-229/tabela-mobile-dark.png) |
| Capas | [captura](evidence/entertainment-229/capas-desktop-light.png) | [captura](evidence/entertainment-229/capas-desktop-dark.png) | [captura](evidence/entertainment-229/capas-mobile-light.png) | [captura](evidence/entertainment-229/capas-mobile-dark.png) |
| Filtros | [captura](evidence/entertainment-229/filtros-desktop-light.png) | [captura](evidence/entertainment-229/filtros-desktop-dark.png) | [captura](evidence/entertainment-229/filtros-mobile-light.png) | [captura](evidence/entertainment-229/filtros-mobile-dark.png) |
| Vazio | [captura](evidence/entertainment-229/vazio-desktop-light.png) | [captura](evidence/entertainment-229/vazio-desktop-dark.png) | [captura](evidence/entertainment-229/vazio-mobile-light.png) | [captura](evidence/entertainment-229/vazio-mobile-dark.png) |
| Erro | [captura](evidence/entertainment-229/erro-desktop-light.png) | [captura](evidence/entertainment-229/erro-desktop-dark.png) | [captura](evidence/entertainment-229/erro-mobile-light.png) | [captura](evidence/entertainment-229/erro-mobile-dark.png) |
| Carregando | [captura](evidence/entertainment-229/carregando-desktop-light.png) | [captura](evidence/entertainment-229/carregando-desktop-dark.png) | [captura](evidence/entertainment-229/carregando-mobile-light.png) | [captura](evidence/entertainment-229/carregando-mobile-dark.png) |

As diferenças que sobram são de escopo, não de estilo:

- **Fora desta tarefa.** “Escolher o que consumir” (#233), Coleções (Fatia 3),
  Histórico (Fatia 2) e “Onde assistir: JustWatch” (Fatia 4) não aparecem.
- **Textos de exemplo.** O protótipo abrevia títulos na barra lateral
  (“Frieren — 2ª temporada”). A implementação mostra o título real do item,
  truncado.
- **Avatar.** As iniciais vêm da conta da fixture visual.
- **Linhas das opções no celular.** As opções dos filtros têm 44 px de
  altura, contra 40 px no protótipo. É a altura de toque das opções
  compartilhadas com os outros painéis (`TaskFilterOptions`), mantida para
  não mudar essas telas.

O app é capturado na mesma moldura do protótipo abaixo da barra dele
(390×799 no celular), para que o que fica preso ao pé da tela, como o
rodapé da folha de filtros, apareça na mesma posição.

**Divergências com a spec.**

- **Filtros aplicam na hora**, como no protótipo, em vez de um botão “Aplicar
  filtros”. Num celular o painel lista todas as seções numa rolagem e fecha
  com “Concluir”. “Limpar filtros” fica sempre no rodapé, também sem filtro.
- **Busca na lista** aplica ao enviar, como as outras buscas do cabeçalho.
- **Ações rápidas.** O protótipo mostra o estado como texto. Ele virou um chip
  discreto, igual ao texto em repouso, que abre o menu com a ação rápida e a
  troca de estado. Assim a tela fica igual ao protótipo e as ações da tarefa
  continuam a um clique.

**Regressão visual.** A suíte ganhou `entertainment-library.spec.ts`
(tabela, capas, vazio, erro e aviso com Desfazer) com baselines geradas na
imagem Docker oficial linux/amd64. As baselines existentes mudaram só pelo
item “Lazer” no trilho e pelo ghost novo (botão de filtro aberto sem fundo e
ícones apagados). Cada mudança foi conferida contra a baseline anterior.
Duas execuções independentes na imagem oficial: `npm run test:visual --
--update-snapshots=changed` (106 passaram) e depois `npm run test:visual`
sem atualizar (106 passaram, nenhuma baseline mudou).

**Revisão do PR #172.** Dois ajustes pedidos pelo coordenador:

- **Folha de filtros no celular.** Medida no `lazer.html` em 390×844: a folha
  tem no máximo 85% da altura, recuo lateral de 24 px, título (16/28) e X de
  40 px na mesma linha, 52 px do título à primeira seção, 20 px entre seções
  com títulos de 14 px, e rodapé com “Limpar filtros” (40 px, cor do texto) e
  “Concluir”. O modo `expanded` do `HeaderFilterPanel` reproduz essas medidas
  com diferença de até 1 px (arredondamento dos 85%), só no celular. A folha
  das outras telas não muda. As 24 capturas lado a lado foram refeitas.
  Nenhuma baseline mudou, porque a suíte visual não captura essa folha.
- **`LibrarySort.EXTERNAL_RATING`.** O caso que dobrava a nota de livros era
  código morto: o adapter do Google Books (#228) não grava `externalRating` e
  o sanitizer só aceita 0–10. A ordem agora é `m.externalRating`. O teste
  `externalRatingOrdersEveryTypeOnTheSameZeroToTenScale` falhava com o caso
  antigo (o livro com 4,5 vinha antes do filme com 7,0) e passa com o novo.

Revalidação: API 437 testes e 0 falhas; `scripts/postgres-tests.sh` 140
testes, 0 falhas e 9 ignorados; cliente com lint sem erros, 536 testes e
build ok; docs sem erros. Na suíte visual em Docker, 105 de 106 passaram com
`--update-snapshots=changed` e nenhuma baseline mudou. A falha foi um passo
de interação de `goals-roadmap.spec.ts` (voltar para “Mês” não limpa
`?scale` em 10 s), depois da captura, que bateu. O mesmo passo falhou em 2
dos 4 projetos ao rodar o head anterior (`086604e`, que passara 106/106) nas
mesmas condições. Por isso é instabilidade do ambiente (emulação amd64 com a
máquina carregada), não desta mudança.

**Validação.**

- API: `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest'`
  → 436 testes, 0 falhas. `scripts/postgres-tests.sh` → 140 testes, 0 falhas,
  9 ignorados.
- Cliente: `npm ci`, `npm run lint` (0 erros, 20 avisos, todos já
  existentes na base), `npm test` → 536 testes, `npm run build` → ok.
- Docs: `python3 -B scripts/check-docs-links.py` e os testes do checker.

**Lacunas.**

- **Node 26.** Nesta máquina o Node 26 quebra o `localStorage` do jsdom: 28
  testes de auth e hábitos, que esta tarefa não altera, falham com o
  `localStorage` experimental do Node. Com
  `NODE_OPTIONS=--no-experimental-webstorage` todos passam. O CI usa Node 22.
- **Logo do TMDB.** O rodapé usa a marca em texto do protótipo. O arquivo
  oficial do TMDB entra quando a tela de detalhe (#230) o usar.
- **Suíte visual instável nesta máquina.** Os passos de interação de
  `goals-roadmap.spec.ts` e do painel de filtros de `project-board.spec.ts`
  estouram o tempo de forma intermitente sob emulação amd64, também no head
  anterior. As capturas desses testes bateram. Confira no CI.

## #230 — Detalhe do item: episódios, sessões e ações

Branch `feat/entertainment-230-item-detail`, base
`origin/Guga2111/entertainment-mvp-main` em `0b94bc5`. O PR registra o head
revisado.

**Entregue.**

- **API.** `GET /entertainment/library/{entryId}/episodes` devolve o guia de
  episódios de uma série ou anime da biblioteca: cada temporada da cópia salva
  com título, data, duração e `released`, pela mesma regra do tracking. A
  posse vem de `findByIdAndUserId` (entrada alheia responde 404), outro tipo
  responde 422 `WRONG_MEDIA_TYPE` e a fonte fora do ar responde 503 sem
  cachear a falha. Cada temporada fica 24 h no Caffeine. As temporadas que
  faltam no cache são buscadas em paralelo (threads virtuais, como em
  `CatalogSearch`) sob um prazo de 5 s para o guia todo. Uma temporada que
  falha ou estoura o prazo dá 503 e não entra no cache; as que responderam
  ficam, e a nova tentativa só pede as que faltam. Títulos passam pelo
  `CatalogSanitizer` como texto puro. A mudança no OpenAPI é aditiva e o
  `schema.gen.ts` foi regerado.
- **Rota.** `/entertainment/library/:entryId`, no lugar de
  `/entertainment/item/:id` do protótipo, porque a página é da entrada da
  biblioteca. A migalha mostra “Minha lista / título”, e no celular só o título.
- **Cabeçalho.** Capa 2:3 (versão grande da fonte), título, chips de tipo,
  estado editável, ano, autoria (livros) e a nota da fonte em chip próprio
  (“Nota média no TMDB, não a sua”). Na barra: Avaliar 1–10 (popover, folha
  no celular), favoritar, fixar e “Remover da lista” com confirmação.
- **Séries e animes.** Progresso geral com lançados e tempo restante,
  “Aguardando lançamento” com a data do próximo episódio, seletor de
  temporada com especiais à parte (não contam no progresso), contagem da
  temporada, “Marcar ep. N”, “Temporada inteira” e a lista em que a linha
  inteira marca ou desmarca e “Até aqui” marca o que falta até ali. Um
  episódio não lançado continua focável, com `aria-disabled` e o motivo no
  nome e na dica (“Lança em 12 dez” ou “Ainda sem data de lançamento”). Se a
  fonte não responde, a lista vem da cópia salva, com o alerta “Dados da fonte
  desatualizados” e “Tentar de novo”.
- **Jogos.** Horas do ciclo e sessões, histórico, “Registrar sessão” (minutos
  e plataforma) e “Concluir jogo” com história principal ou 100%. Nunca
  percentual.
- **Livros.** Barra, página atual, percentual, “Atualizar página”, histórico
  de leitura e total de páginas editável. A ficha traz Autoria, Páginas,
  Editora (o campo `edition`), ISBN e “Ver no Google Books”.
- **Filmes.** “Marcar como assistido” ou “Assistido em” com a data.
- **Todos.** Ciclos de consumo com estado, início e conclusão editáveis pelo
  calendário e nota. Anotações que se salvam sozinhas (e com ⌘S/Ctrl+S),
  com o estado do salvamento e “Tentar de novo”. Carregando, não encontrado e
  erro total com “Tentar de novo”.

**Decisões.**

- A contagem por temporada ao lado do seletor e o “faltam N h” no progresso
  são acréscimos ao protótipo, pedidos pelo escopo.
- Sem ciclo (item planejado), as anotações ficam desativadas e explicam que o
  ciclo começa no primeiro registro de progresso.
- A tabela de ciclos mostra o ciclo atual: a API do MVP não lista ciclos
  anteriores.
- Ficam para as próximas fatias: revisitar, onde assistir, franquia, trailers,
  coleções e o selo “powered by Google” (#231).

**Paridade visual.** Capturas lado a lado (protótipo à esquerda,
implementação à direita) em 1440×900 e 390×844, claro e escuro. As diferenças
restantes são do shell (itens “Fatia” da barra lateral e a barra de controle do
protótipo), a nota do Google Books (a fonte não a fornece) e os acréscimos
acima:

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
|---|---|---|---|---|
| Série (Ruptura) | [captura](evidence/entertainment-230/ruptura-desktop-light.png) | [captura](evidence/entertainment-230/ruptura-desktop-dark.png) | [captura](evidence/entertainment-230/ruptura-mobile-light.png) | [captura](evidence/entertainment-230/ruptura-mobile-dark.png) |
| Anime em exibição (Chainsaw Man) | [captura](evidence/entertainment-230/chainsaw-desktop-light.png) | [captura](evidence/entertainment-230/chainsaw-desktop-dark.png) | [captura](evidence/entertainment-230/chainsaw-mobile-light.png) | [captura](evidence/entertainment-230/chainsaw-mobile-dark.png) |
| Jogo (Hades II) | [captura](evidence/entertainment-230/hades-desktop-light.png) | [captura](evidence/entertainment-230/hades-desktop-dark.png) | [captura](evidence/entertainment-230/hades-mobile-light.png) | [captura](evidence/entertainment-230/hades-mobile-dark.png) |
| Livro (Torto Arado) | [captura](evidence/entertainment-230/torto-arado-desktop-light.png) | [captura](evidence/entertainment-230/torto-arado-desktop-dark.png) | [captura](evidence/entertainment-230/torto-arado-mobile-light.png) | [captura](evidence/entertainment-230/torto-arado-mobile-dark.png) |
| Filme (Duna: Parte Dois) | [captura](evidence/entertainment-230/duna-desktop-light.png) | [captura](evidence/entertainment-230/duna-desktop-dark.png) | [captura](evidence/entertainment-230/duna-mobile-light.png) | [captura](evidence/entertainment-230/duna-mobile-dark.png) |
| Fonte fora do ar | [captura](evidence/entertainment-230/fonte-fora-do-ar-desktop-light.png) | — | — | [captura](evidence/entertainment-230/fonte-fora-do-ar-mobile-dark.png) |

A suíte visual ganhou
[`entertainment-item.spec.ts`](../../apps/client/e2e/visual/entertainment-item.spec.ts):
as cinco páginas, a fonte fora do ar, não encontrado e carregando, nos quatro
projetos, com baselines geradas na imagem oficial (linux/amd64).

**Critérios de aceite.**

- Marcar e desmarcar fora de ordem mantém o progresso coerente:
  `entertainment-item.test.tsx` (“fora de ordem”, “até aqui e depois o
  próximo deixam 5/10”) e os testes de tracking da API.
- Episódio não lançado não marca e explica o motivo: teste “marca e desmarca
  só com o teclado” (`aria-disabled`, nome com “Lança em 12 dez”, nenhuma
  chamada à API).
- Checklist só com o teclado: o mesmo teste marca com Espaço, desmarca, anda
  com Tab até “Até aqui” e o aciona com Enter.
- Guia de episódios: `EntertainmentLibraryPostgresTest` cobre títulos em texto
  puro, `released`, cache, 422, 503 com a entrada ainda legível e 404 entre
  contas.

**Revisão do coordenador.** O guia buscava as temporadas uma depois da outra:
com o cache frio, uma série de 20+ temporadas podia passar de um minuto. A
busca agora é paralela com prazo total, como descrito acima.

**Revisão.** `code-review` encontrou dois problemas, corrigidos com teste:
anotações só com espaços eram trocadas pelo vazio depois de salvar, e a
migalha de um id inválido esperava para sempre por uma consulta desligada.
`security-review` não encontrou achados. O GET novo filtra pelo dono, o cache
guarda só dados públicos do catálogo, títulos viram texto puro e `sourceUrl`
e imagens passam pela lista de hosts do `CatalogSanitizer`.

**Validação.**

- API: `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest'`
  → 442 testes, 0 falhas, 5 ignorados, com `EpisodeGuideTest` (seis
  temporadas buscadas ao mesmo tempo; temporada lenta e temporada com falha dão
  503 dentro do prazo, sem cachear a que falhou). `scripts/postgres-tests.sh`
  → 140 testes, 0 falhas, 9 ignorados.
  `scripts/postgres-tests.sh EntertainmentLibraryPostgresTest` → 21 testes,
  0 falhas.
- Cliente: `npm ci`, `npm run lint` (0 erros, 20 avisos, todos já existentes
  na base), `npm test` → 545 testes, `npm run build` → ok.
- Docs: `python3 -B scripts/check-docs-links.py` e os testes do checker.
- Visual em Docker (`npm run test:visual`): 129 de 130. A falha é o passo de
  interação de `goals-roadmap.spec.ts` já registrado como instável em #229; a
  captura dele bateu. Todas as baselines do Lazer bateram.

**Lacunas.**

- O Google Books não fornece nota, então livros não mostram o chip “4,6/5” do
  protótipo.
- A tabela de ciclos mostra só o ciclo atual (a API do MVP não lista os
  anteriores).
- Node 26 local exige `NODE_OPTIONS=--no-experimental-webstorage` nos testes;
  o CI usa Node 22.

## #231 — Buscar: busca unificada e resultados parciais

Branch `feat/entertainment-231-search`, base
`origin/Guga2111/entertainment-mvp-main` em `1ab7824`. O PR registra o head
revisado.

**Entregue.**

- **API.** Cada item de `GET /entertainment/search` traz `externalRating` (nota
  da fonte, 0–10) e `entry`, a entrada da biblioteca **da própria conta** quando
  ela já acompanha o item. A busca e o cache de 1 h continuam compartilhados e
  só com dados públicos; as entradas são anexadas depois, por requisição, numa
  consulta por `(provider, external_id)` filtrada pelo dono, mais as consultas
  em lote de `LibraryViews`. Mudança aditiva no OpenAPI, com o
  `schema.gen.ts` regerado.
- **Tela.** `/entertainment/search`: campo com debounce de 400 ms e mínimo de 2
  caracteres; o termo e os tipos ficam na URL, então voltar do detalhe mantém
  os resultados. Filtro de tipo em `HeaderActions`. Grupos por tipo na ordem
  da fonte, com capa 2:3, título, ano, autoria (livros) e nota da fonte.
  Fonte que caiu (`FAILED`) ou sem chave (`UNAVAILABLE`) vira aviso no grupo
  com “Tentar de novo”, e os outros grupos continuam. Livros levam “powered by
  Google” e “Ver no Google Books” (`sourceUrl`, nova aba). Item já na lista
  mostra o estado (“Na biblioteca: Assistindo” para leitores de tela) e abre o
  detalhe; os outros têm “Adicionar”, que resolve o item e cria a entrada
  `PLANNED` com `Idempotency-Key`, com o aviso “Abrir”. Estados sem termo,
  carregando (skeleton), sem resultado e erro total com nova tentativa.

**Decisões e divergências.**

- **Filtro de tipo.** A tarefa o pede em `HeaderActions`; o protótipo não tem
  ação no cabeçalho do Buscar. Usa o `HeaderFilterPanel` de Minha lista, com a
  seção Tipo.
- **Descobrir** (botão ao lado do campo) é da Fatia 3 (#238) e não aparece.
- **Detalhe de item fora da lista.** A página de item do MVP é a da entrada
  (#230). Um resultado ainda não adicionado não tem detalhe: “Adicionar” leva
  ao aviso com “Abrir”, e o título passa a ser o link.
- **“Na biblioteca”.** Visualmente o resultado mostra o estado, como no
  protótipo; o texto “Na biblioteca” vai para leitores de tela.
- **Nota de livros.** O Google Books não fornece nota (#228), então livros não
  mostram “nota 4,7 de 5”.

**Paridade visual.** Capturas lado a lado (protótipo à esquerda,
implementação à direita, na moldura abaixo da barra do protótipo) em
1440×900 e 390×844, claro e escuro:

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
|---|---|---|---|---|
| Resultados | [captura](evidence/entertainment-231/resultados-desktop-light.png) | [captura](evidence/entertainment-231/resultados-desktop-dark.png) | [captura](evidence/entertainment-231/resultados-mobile-light.png) | [captura](evidence/entertainment-231/resultados-mobile-dark.png) |
| Fonte fora do ar | [captura](evidence/entertainment-231/fonte-fora-do-ar-desktop-light.png) | [captura](evidence/entertainment-231/fonte-fora-do-ar-desktop-dark.png) | [captura](evidence/entertainment-231/fonte-fora-do-ar-mobile-light.png) | [captura](evidence/entertainment-231/fonte-fora-do-ar-mobile-dark.png) |
| Carregando | [captura](evidence/entertainment-231/carregando-desktop-light.png) | [captura](evidence/entertainment-231/carregando-desktop-dark.png) | [captura](evidence/entertainment-231/carregando-mobile-light.png) | [captura](evidence/entertainment-231/carregando-mobile-dark.png) |
| Sem resultado | [captura](evidence/entertainment-231/vazio-desktop-light.png) | [captura](evidence/entertainment-231/vazio-desktop-dark.png) | [captura](evidence/entertainment-231/vazio-mobile-light.png) | [captura](evidence/entertainment-231/vazio-mobile-dark.png) |
| Erro total | [captura](evidence/entertainment-231/erro-desktop-light.png) | [captura](evidence/entertainment-231/erro-desktop-dark.png) | [captura](evidence/entertainment-231/erro-mobile-light.png) | [captura](evidence/entertainment-231/erro-mobile-dark.png) |

As diferenças que sobram são o Descobrir (Fatia 3), o filtro de tipo no
cabeçalho, os itens “Fatia” da barra lateral do protótipo e a nota de livros.
A suíte visual ganhou
[`entertainment-search.spec.ts`](../../apps/client/e2e/visual/entertainment-search.spec.ts):
resultados, fonte fora do ar, sem termo, carregando, sem resultado e erro, nos
quatro projetos, com baselines geradas na imagem oficial (linux/amd64).

**Critérios de aceite.**

- Paridade com o protótipo: capturas acima e baselines visuais.
- Fonte fora do ar: `entertainment-search.test.tsx` (“agrupa por tipo e mostra o
  aviso da fonte que caiu”, com a nova tentativa) e
  `EntertainmentCatalogPostgresTest` (grupo `FAILED` com os outros completos).
- Item adicionado aparece como “Na biblioteca” e não duplica: testes “mostra o
  item já adicionado como Na biblioteca”, “adiciona como Quero assistir com
  Idempotency-Key” e “não duplica um item que já estava na lista” (422
  `ALREADY_IN_LIBRARY` recarrega a busca); na API,
  `searchShowsOnlyTheCallersOwnEntriesWithTheExternalRatingInConstantQueries`
  (entrada só da própria conta, nota da fonte e número constante de consultas).
- Cota do Google Books: “não chama a API abaixo de 2 caracteres e faz uma só
  chamada por pausa de 400 ms”.

**Revisão.** `code-review` encontrou um problema, corrigido com teste que
falhava antes: a busca guardava 1 min de cache no cliente, e remover um item
na página dele e voltar ao Buscar ainda o mostrava na lista, com link para uma
página 404. `security-review` não encontrou achados: as entradas são filtradas
pelo dono depois do cache compartilhado, o link do livro vem da lista de hosts
do servidor e abre com `noopener noreferrer`, e o cliente só envia a
referência e a `Idempotency-Key`.

**Validação.**

- API: `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest'`
  → 443 testes, 0 falhas, 5 ignorados (inclui `EntertainmentLibraryPostgresTest`
  com 22 e `OpenApiContractTest`). `scripts/postgres-tests.sh` → 140 testes,
  0 falhas, 9 ignorados.
- Cliente: `npm ci`, `npm run lint` (0 erros, 20 avisos já existentes),
  `npm test` → 555 testes, `npm run build` → ok.
- Docs: `python3 -B scripts/check-docs-links.py` e os testes do checker.
- Visual em Docker (`npm run test:visual`): 135 de 138, com as oito capturas
  do Buscar batendo. As três falhas são o passo de interação de
  `goals-roadmap.spec.ts` (URL ainda com `scale=`), já registrado como
  instável em #229 e #230: sozinho, o mesmo spec passa na base (6 de 6) e
  nesta branch (9 de 9).

**Lacunas.**

- Livros sem nota da fonte (o Google Books não a fornece).
- Node 26 local exige `NODE_OPTIONS=--no-experimental-webstorage` nos testes;
  o CI usa Node 22.

## #232 — Resumo

Branch `feat/entertainment-232-summary`, base
`origin/Guga2111/entertainment-mvp-main` em `7d4e582`. O PR registra o head
revisado.

**Entregue.**

- **API.** `GET /entertainment/summary?period=MONTH|YEAR|ALL` (padrão `MONTH`,
  valor inválido responde 400) devolve o record `EntertainmentSummary`: estoque
  (em andamento, Quero consumir), indicadores do período e dos mesmos dias do
  período anterior, linha do tempo, concluídas por tipo, notas por tipo,
  Continue de onde parou (até 8), próximos lançamentos (até 4) e atividade
  recente (até 12 registros). As somas saem de dois `GROUP BY` por dia
  (registros e ciclos encerrados), da janela anterior até hoje, dobrados em
  Java na janela, na comparação e nos pontos. Toda consulta filtra o dono em
  cada tabela da junção. O número de consultas é constante. As datas são as
  do produto (America/Recife). Mudança aditiva no OpenAPI, com o
  `schema.gen.ts` regerado. Sem migração.
- **Tela.** `/entertainment` deixa de ser “em breve” e vira a home do Lazer.
  O cabeçalho tem o período (Mês/Ano/Tudo, guardado na URL como `periodo`) e
  “Escolher o que consumir”. Continue de onde parou tem cards 16:9 com tipo,
  última atividade, fixado, progresso, o próximo passo e a ação rápida do
  tipo (Marcar ep., Registrar sessão, Atualizar página, Marcar como
  assistido). Um item aguardando lançamento mostra a data do próximo episódio
  no lugar da ação. Os indicadores aparecem em grupos Ritmo, Qualidade e
  Tempo, com odômetro, variação e minigráfico. Os gráficos do MVP são
  Concluídas ao longo do tempo, Por tipo de mídia, Suas notas, Próximos
  lançamentos e Atividade recente. Cada gráfico tem resumo em texto
  (`role="img"` com `aria-label`) e estado vazio próprio. A tela tem estados
  carregando, vazio e erro com nova tentativa. As ações rápidas atualizam o
  resumo.

**Decisões e divergências.**

- **Comparação.** O protótipo compara todos os indicadores com o período
  anterior. Os de fluxo comparam com os mesmos dias do mês ou do ano anterior.
  Em andamento e Quero consumir são estoque atual (a spec guarda a série
  histórica para a Fatia 2), então mostram “Agora”, sem variação.
- **Concluídas ao longo do tempo** é uma linha por dia, mês ou ano, como no
  protótipo. O texto da spec fala em barras por semana ou mês.
- **Escolher o que consumir** fica desabilitado até o painel do sorteio (T11).
- **Fora do MVP:** os cards da Fatia 2 (Evolução do backlog, Gêneros, Mais
  revisitadas), “Ver histórico” em Atividade recente (o Histórico é da Fatia
  2) e o “Erro parcial” de Próximos lançamentos, que usa o snapshot local e
  não chama fonte externa.
- **Textos que o catálogo não tem:** título curto (“Frieren — 2ª
  temporada”), título do episódio no Continue, estimativa de duração do jogo
  e “Estreia nos cinemas”, que aparece só como “Estreia”.

**Paridade visual.** Capturas lado a lado (protótipo à esquerda,
implementação à direita, na moldura abaixo da barra do protótipo) em
1440×900 e 390×844, claro e escuro. Os dados do protótipo estão na fixture
visual, com o relógio em 7 de dezembro de 2026:

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
|---|---|---|---|---|
| Com dados (mês) | [captura](evidence/entertainment-232/dados-desktop-light.png) | [captura](evidence/entertainment-232/dados-desktop-dark.png) | [captura](evidence/entertainment-232/dados-mobile-light.png) | [captura](evidence/entertainment-232/dados-mobile-dark.png) |
| Gráficos (ano) | [captura](evidence/entertainment-232/graficos-ano-desktop-light.png) | [captura](evidence/entertainment-232/graficos-ano-desktop-dark.png) | [captura](evidence/entertainment-232/graficos-ano-mobile-light.png) | [captura](evidence/entertainment-232/graficos-ano-mobile-dark.png) |
| Carregando | [captura](evidence/entertainment-232/carregando-desktop-light.png) | [captura](evidence/entertainment-232/carregando-desktop-dark.png) | [captura](evidence/entertainment-232/carregando-mobile-light.png) | [captura](evidence/entertainment-232/carregando-mobile-dark.png) |
| Vazio | [captura](evidence/entertainment-232/vazio-desktop-light.png) | [captura](evidence/entertainment-232/vazio-desktop-dark.png) | [captura](evidence/entertainment-232/vazio-mobile-light.png) | [captura](evidence/entertainment-232/vazio-mobile-dark.png) |
| Erro | [captura](evidence/entertainment-232/erro-desktop-light.png) | [captura](evidence/entertainment-232/erro-desktop-dark.png) | [captura](evidence/entertainment-232/erro-mobile-light.png) | [captura](evidence/entertainment-232/erro-mobile-dark.png) |

As diferenças que sobram estão em “Decisões e divergências” e nos itens
“Fatia” da barra lateral do protótipo. A suíte visual ganhou
[`entertainment-summary.spec.ts`](../../apps/client/e2e/visual/entertainment-summary.spec.ts),
com mês e ano em página inteira, carregando, vazio e erro, nos quatro
projetos. As baselines foram geradas na imagem oficial (linux/amd64).

**Critérios de aceite.**

- Exemplo de dezembro da spec (4 h 24 min assistidas, 2 h 15 min jogadas, 24
  páginas, 6 episódios, nota média 8 e 50% de conclusão): os testes
  `LibrarySummaryTest` (dobra em Java) e `EntertainmentSummaryPostgresTest`
  (fim a fim pela API, com a janela anterior de 1 a 20 de novembro). Na tela,
  o teste “shows the December example…” de `entertainment-summary.test.tsx`.
- Dados de outra conta não entram: `EntertainmentSummaryPostgresTest` com duas
  contas. A segunda conta vê só os próprios totais, e uma conta vazia vê zeros.
- Sem N+1: o mesmo teste afere um número constante de consultas com
  `Statistics` do Hibernate.
- Paridade e acessibilidade: capturas acima, baselines visuais e os resumos
  em texto dos gráficos, conferidos nos testes da tela.

**Revisão.** `code-review` sobre `7d4e582...HEAD` não encontrou achado
bloqueante. Uma observação ficou registrada: `withReleaseAhead` carrega todas
as séries e animes planejados ou em andamento da conta para achar o próximo
episódio, limitado ao tamanho da biblioteca de uma conta.
`security-review` não encontrou achados. O endpoint só lê dados, resolve o
dono por `WorkOwner` e filtra o dono em registro, ciclo e entrada em toda
consulta. O período é um enum, e o catálogo compartilhado só entra pela
entrada da própria conta.

**Validação.**

- API: `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest'`
  → 455 testes, 0 falhas, 5 ignorados (inclui `EntertainmentSummaryPostgresTest`
  com 4, `LibrarySummaryTest` com 7 e `OpenApiContractTest`).
  `scripts/postgres-tests.sh` → 140 testes, 0 falhas, 9 ignorados.
- Cliente: `npm ci`, `npm run lint` (0 erros, 20 avisos já existentes),
  `npm test` → 565 testes, `npm run build` → ok.
- Docs: `python3 -B scripts/check-docs-links.py` (0 erros) e os 8 testes do checker.
- Visual em Docker (`npm run test:visual`): 144 passaram, 14 ignorados por
  projeto e 2 falharam: o Buscar no tema escuro, com 2 pixels no ícone de
  anime, numa tela que esta branch não altera. Repetido em seguida, o mesmo
  comando com `entertainment-search` e `entertainment-summary` passou 16 de 16.
  As 20 baselines do Resumo foram geradas na imagem oficial com
  `--update-snapshots=all`.

**Lacunas.**

- “Escolher o que consumir” sem painel até a T11.
- Node 26 local exige `NODE_OPTIONS=--no-experimental-webstorage` nos testes;
  o CI usa Node 22.

## #233 — Escolher o que consumir

Branch `feat/entertainment-233-pick`, base
`origin/Guga2111/entertainment-mvp-main` em `0c3a24a` (também o merge-base).
O PR registra o head revisado.

**Entregue.**

- **API.** `GET /entertainment/pick/pool` devolve quantos itens passam nos
  filtros, até 3 capas de prévia e a contagem de cada opção dos chips (tipo,
  estado, gêneros e plataformas), calculada trocando só aquele campo do filtro.
  `GET /entertainment/pick` sorteia um item de forma uniforme entre os que
  passam, fora os ids de `exclude` (até 20, os últimos sorteados na sessão).
  Quando a exclusão esvazia o sorteio, ele repete um item e avisa com
  `repeated`. Os filtros são tipo, estado (padrão Quero consumir e Em
  andamento), gênero, duração máxima, nota externa mínima, faixa de ano e
  plataforma. Tudo sai da biblioteca da conta em consultas fixas, sem chamar
  TMDB, IGDB ou Google Books. O histórico de concluídos só é lido quando o
  estado é pedido. Mudança aditiva no OpenAPI, com o `schema.gen.ts`
  regerado. Sem migração.
- **Tela.** O botão do Resumo passa a abrir o diálogo, e Minha lista ganha o
  mesmo botão. O diálogo tem palco com leque de capas, roleta e revelação, e
  os filtros do protótipo com a contagem em cada chip. Sortear de novo evita
  os últimos sorteados. Aceitar leva ao detalhe do item. O painel funciona
  pelo teclado, e os filtros ficam inertes durante a roleta. O sorteio é
  anunciado por `role="status"`. Com movimento reduzido, o resultado aparece
  sem roleta. A tela tem estados carregando, erro com nova tentativa,
  biblioteca vazia e nenhum item nos filtros, com a ação que destrava.

**Decisões e divergências.**

- **Duração de séries e animes.** A spec pede os minutos do episódio específico.
  O sorteio identifica o próximo episódio, mas filtra e exibe os minutos
  representativos do item em `MediaItem.runtimeMinutes`. Um episódio mais
  longo pode passar pelo limite e um mais curto pode ficar de fora.
  O snapshot guarda em `SeasonInfo` o número da temporada, as contagens e
  a próxima data. A minutagem individual, quando a fonte a fornece, só está
  disponível no guia de episódios, com cache em memória de 24 horas.
  Usar a duração exata no sorteio exige nova decisão sobre a fonte do dado.
- **Item sem ano ou sem nota** sai quando o filtro correspondente está ativo.
  O Google Books não tem nota.
- **Coleção** não entra em “Mais filtros”, porque as coleções são da Fatia 3.
- **Estado sem nenhum chip** mostra 0 itens sem consultar a API.
- **Aceitar** abre o detalhe do item, sem ação rápida.
- **Switch** ganhou o tamanho `sm` para o limite de duração do protótipo.
- **Dados de exemplo:** a faixa de anos vai de 1950 ao ano seguinte. No
  protótipo vai de 1990 a 2026, por isso o selo de “Mais filtros” difere.

**Paridade visual.** Capturas lado a lado (protótipo à esquerda,
implementação à direita) em 1440×900 e 390×844, claro e escuro, com o exemplo
da spec (Filmes e Animes, Fantasia e no máximo 1 h). Carregando e erro não
existem no protótipo e aparecem sozinhos:

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
|---|---|---|---|---|
| Filtros | [captura](evidence/entertainment-233/filtros-desktop-light.png) | [captura](evidence/entertainment-233/filtros-desktop-dark.png) | [captura](evidence/entertainment-233/filtros-mobile-light.png) | [captura](evidence/entertainment-233/filtros-mobile-dark.png) |
| Sorteado | [captura](evidence/entertainment-233/sorteado-desktop-light.png) | [captura](evidence/entertainment-233/sorteado-desktop-dark.png) | [captura](evidence/entertainment-233/sorteado-mobile-light.png) | [captura](evidence/entertainment-233/sorteado-mobile-dark.png) |
| Sem itens | [captura](evidence/entertainment-233/sem-itens-desktop-light.png) | [captura](evidence/entertainment-233/sem-itens-desktop-dark.png) | [captura](evidence/entertainment-233/sem-itens-mobile-light.png) | [captura](evidence/entertainment-233/sem-itens-mobile-dark.png) |
| Carregando | [captura](evidence/entertainment-233/carregando-desktop-light.png) | [captura](evidence/entertainment-233/carregando-desktop-dark.png) | [captura](evidence/entertainment-233/carregando-mobile-light.png) | [captura](evidence/entertainment-233/carregando-mobile-dark.png) |
| Erro | [captura](evidence/entertainment-233/erro-desktop-light.png) | [captura](evidence/entertainment-233/erro-desktop-dark.png) | [captura](evidence/entertainment-233/erro-mobile-light.png) | [captura](evidence/entertainment-233/erro-mobile-dark.png) |

A suíte visual ganhou
[`entertainment-pick.spec.ts`](../../apps/client/e2e/visual/entertainment-pick.spec.ts),
com filtros, sorteado, carregando, sem itens e erro nos quatro projetos. As
baselines do Resumo e de Minha lista foram regeradas por causa do botão. Tudo
foi gerado na imagem oficial (linux/amd64).

**Critérios de aceite.**

- Exemplo da spec (filme de 140 min fora, Frieren T2 dentro, jogo fora):
  `LibraryPickTest` e `EntertainmentPickPostgresTest`, que também confirma que
  nenhuma fonte externa é chamada. Na tela, o teste do exemplo em
  `entertainment-pick.test.tsx`.
- A mesma sugestão não se repete logo em seguida quando há outras: 300 rodadas
  em `LibraryPickTest` e o mesmo pela API no teste Postgres. Uniformidade com
  8000 sorteios.
- Dados de outra conta não entram e ids alheios em `exclude` não têm efeito:
  `EntertainmentPickPostgresTest` com duas contas. Número fixo de consultas
  aferido com `Statistics` do Hibernate.
- Painel operável pelo teclado (Tab, Esc, foco em Aceitar após o sorteio) nos
  testes da tela. Paridade nas capturas acima.

**Revisão.** `code-review` sobre `0c3a24a...HEAD` achou e corrigiu três
pontos: o pool lia também o histórico de concluídos sem precisar (agora só
lê os estados em jogo), `exclude=` vazio respondia 500 (agora é ignorado,
com teste) e `Candidate.passes` passava do limite de complexidade (dividido).
`security-review` não encontrou achados. Os dois endpoints só leem, resolvem
o dono por `WorkOwner` e filtram o dono na consulta da biblioteca e dos
registros. As listas da query têm limite de tamanho, e o sorteio não chama
fonte externa.

**Validação.**

- API: `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest'`
  → 469 testes, 0 falhas, 5 ignorados. `scripts/postgres-tests.sh '*PostgresTest'`
  → 337 testes, 0 falhas, 14 ignorados (inclui `McpP2/P3/P4PostgresTest`).
- Cliente: `npm ci`, `npm run lint` (0 erros, 20 avisos já existentes),
  `npm test` → 576 testes, `npm run build` → ok.
- Docs: `python3 -B scripts/check-docs-links.py` (0 erros) e os 8 testes do checker.
- Visual em Docker (`npm run test:visual`): 154 passaram, 14 ignorados por
  projeto. Depois do último ajuste do palco, `entertainment-pick` foi regerado
  com `--update-snapshots=all` e passou 8 de 8 em duas execuções seguidas.

**Lacunas.**

- Node 26 local exige `NODE_OPTIONS=--no-experimental-webstorage` nos testes;
  o CI usa Node 22.

**Revisão do diálogo no PR #176.** No head `4ac7355`, três testes com
resposta adiada reproduziram a limpeza de filtros durante o pedido, a ação
Aceitar disponível durante um novo pedido e a inclusão de um resultado
antigo no histórico após reabrir. A correção bloqueia os filtros desde o
pedido até a revelação, remove as ações do resultado anterior ao sortear
de novo e registra apenas o resultado revelado. Fechar durante a roleta
descarta o timer. Os callbacks do pedido pertencem à instância do diálogo.
A alteração afeta estado local do cliente. A suíte de componente passou
15/15 com `npm test -- src/__tests__/entertainment-pick.test.tsx`, incluindo
fechamento durante a roleta. Build e checagem dos links passaram. O lint
terminou com os mesmos 20 avisos.

## #149 — Lançamentos

A tela reúne Calendário e Agenda para **Em alta** e **Minha lista**. A origem, o mês, o formato e o tipo ficam na URL. O filtro de tipo fica ao lado da navegação do mês, como no protótipo. O cabeçalho usa o breadcrumb do Lazer e os seletores de origem e formato. O atalho de próximos lançamentos no Resumo abre Minha lista.

| Critério | Evidência |
| --- | --- |
| Mudar origem, mês e tipo e restaurar ao recarregar | `entertainment-releases.spec.ts` troca o formato, avança dois meses, escolhe Livros pelo teclado, recarrega e verifica fevereiro de 2027, a Agenda, Minha lista e o filtro. Ao voltar a Em alta, o mês permanece e o filtro efetivo volta a Todos os tipos. `entertainment-releases.test.ts` cobre ano bissexto, virada de ano e URL inválida. |
| Próximo episódio e livros de Minha lista | `EntertainmentReleasesPostgresTest` fixa o relógio em 20/03/2026. Depois de marcar oito episódios, a série aparece com T2E9 em 27/03/2026. O filtro de livros inclui apenas a edição futura persistida e comprova zero chamadas de lançamento, busca ou detalhe ao adapter de livros. |
| Posse e consultas em lote | A mesma classe prova que as contas veem conjuntos distintos, que a leitura e a remoção da entrada alheia retornam 404 e que Minha lista executa o mesmo número de consultas com 1 e 20 eventos. |
| Porta por período, cache e falha parcial | A classe PostgreSQL cobre limites mensais, cache por mês/tipo reaproveitado entre contas, vínculo privado calculado a cada leitura, falha isolada, recuperação da fonte e 503 quando todo o recorte falha. O Playwright prova nova tentativa nos estados parcial e total. |
| Temporadas japonesas sem duplicata | `TmdbCatalogProviderTest` comprova que o episódio TMDB no offset 28 anuncia a segunda temporada japonesa, com ref `anime:222`, data e capa da temporada. A ref `tv:` da mesma série fica fora de Em alta. |
| Cartão 2:3 e ação de biblioteca | A grade e a agenda usam `MediaCover`. O Playwright comprova capa ausente, título longo, adição com `Idempotency-Key`, remoção confirmada com `If-Match`, navegação por teclado e devolução de foco ao fechar com Esc. |

### Comparações visuais

As imagens mostram o [protótipo Prateleira](prototypes/lazer.html) à esquerda e a implementação à direita. As capturas foram feitas com `playwright-cli` e conta sintética. Desktop é 1440×900, celular é 390×844 e o relógio foi fixado em 07/12/2026. [Estado anterior](evidence/entertainment-149/antes.png).

| Estado | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Calendário Em alta | [PNG](evidence/entertainment-149/calendar-desktop-light.png) | [PNG](evidence/entertainment-149/calendar-desktop-dark.png) | [PNG](evidence/entertainment-149/calendar-mobile-light.png) | [PNG](evidence/entertainment-149/calendar-mobile-dark.png) |
| Agenda Em alta | [PNG](evidence/entertainment-149/agenda-desktop-light.png) | [PNG](evidence/entertainment-149/agenda-desktop-dark.png) | [PNG](evidence/entertainment-149/agenda-mobile-light.png) | [PNG](evidence/entertainment-149/agenda-mobile-dark.png) |
| Agenda Minha lista | [PNG](evidence/entertainment-149/mine-desktop-light.png) | [PNG](evidence/entertainment-149/mine-desktop-dark.png) | [PNG](evidence/entertainment-149/mine-mobile-light.png) | [PNG](evidence/entertainment-149/mine-mobile-dark.png) |
| Livro sem capa e título longo | [PNG](evidence/entertainment-149/book-desktop-light.png) | [PNG](evidence/entertainment-149/book-desktop-dark.png) | [PNG](evidence/entertainment-149/book-mobile-light.png) | [PNG](evidence/entertainment-149/book-mobile-dark.png) |
| Carregando | [PNG](evidence/entertainment-149/loading-desktop-light.png) | [PNG](evidence/entertainment-149/loading-desktop-dark.png) | [PNG](evidence/entertainment-149/loading-mobile-light.png) | [PNG](evidence/entertainment-149/loading-mobile-dark.png) |
| Vazio | [PNG](evidence/entertainment-149/empty-desktop-light.png) | [PNG](evidence/entertainment-149/empty-desktop-dark.png) | [PNG](evidence/entertainment-149/empty-mobile-light.png) | [PNG](evidence/entertainment-149/empty-mobile-dark.png) |
| Falha parcial | [PNG](evidence/entertainment-149/partial-desktop-light.png) | [PNG](evidence/entertainment-149/partial-desktop-dark.png) | [PNG](evidence/entertainment-149/partial-mobile-light.png) | [PNG](evidence/entertainment-149/partial-mobile-dark.png) |
| Falha total | [PNG](evidence/entertainment-149/error-desktop-light.png) | [PNG](evidence/entertainment-149/error-desktop-dark.png) | [PNG](evidence/entertainment-149/error-mobile-light.png) | [PNG](evidence/entertainment-149/error-mobile-dark.png) |

O protótipo contém entradas de navegação de fatias futuras, outros exemplos de episódios e capas e títulos com baixo contraste no tema escuro. A implementação usa os tokens de contraste do app, apresenta só o próximo episódio e pede confirmação antes de remover uma entrada e seus registros. O Popover do calendário oferece as ações do cartão também para itens que ainda estão fora da biblioteca.

### Validação local

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` em `apps/api` com JDK 25 | 474 testes, 0 falhas, 0 erros, 5 ignorados. |
| `scripts/postgres-tests.sh EntertainmentReleasesPostgresTest EntertainmentLibraryPostgresTest EntertainmentCatalogPostgresTest OpenInViewPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 175 testes, 0 falhas, 0 erros, 9 ignorados. A suíte Maven acima já inclui as outras classes PostgreSQL. |
| `npm ci`, `npm run api:types`, `npm run lint`, `npm run build` em `apps/client` | Instalação, geração de tipos, lint e build concluídos. Lint com 0 erros e 20 avisos já existentes. |
| `npm test -- --maxWorkers=2` em `apps/client` com Node 22.24.0 | 583 testes verdes em 74 arquivos. Com Node 26.3.0, a execução padrão teve as mesmas 23 falhas de Web Storage na base `0b347ac` e nesta branch. |
| `npm run test:visual -- --update-snapshots=all entertainment-releases.spec.ts` | 12 cenários verdes e 32 baselines geradas no Playwright oficial linux/amd64. |
| `npm run test:visual -- --workers=3 --timeout=120000` | 157 cenários verdes, incluindo os 12 de Lançamentos, 14 ignorados e 9 falhas em telas existentes. |
| `npm run test:visual -- --last-failed --grep-invert "Metas Roadmap full-bleed"` | Os 5 cenários de Buscar, Metas Checklist e Quadro passaram na repetição com um worker. |
| `npm run test:visual -- entertainment-releases.spec.ts` | Os 12 cenários da #149 passaram novamente com um worker e as baselines já versionadas. |
| `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` | 209 arquivos Markdown conferidos com 0 erros, 8 testes verdes. |

O [OpenAPI](../contracts/openapi.json) ganhou `GET /entertainment/releases` e os tipos da resposta. A V24 continua sendo a última migração. A consulta pessoal usa as datas de episódio já persistidas, com a cadência de renovação dos snapshots do catálogo. As fontes externas foram verificadas com respostas gravadas e sintéticas.

Na base `0b347ac`, `npm run test:visual -- --workers=3 --timeout=120000 --repeat-each=4 --grep "Metas Roadmap full-bleed"` reproduziu o travamento em `scale=quarter` ao voltar para Mês. A repetição foi encerrada após a reprodução em desktop claro. Na mesma imagem, `npm run test:visual -- --workers=3 --timeout=120000 --project=desktop-dark --repeat-each=4 --grep "Buscar com resultados"` reproduziu a diferença de dois pixels em uma de quatro execuções de Buscar.

A descrição da #149 foi recuperada pelo coordenador com `oriens_get_task`. A entrega seguiu os critérios repassados e a [spec aprovada](2026-12-07-entertainment-design.md#lançamentos-149).

## #234 — Histórico

Primeira tarefa do objetivo #29, “Lazer — Fatia 2: Histórico e reconsumo”, integrada na branch `Guga2111/entertainment-history-main`. O item **Histórico** (`/entertainment/history`) entrou na sidebar do Lazer depois de Lançamentos. Ele mostra o diário de consumo por dia, do mais recente para o mais antigo, com hora, capa, título e o texto do registro. O período, o tipo e a busca por título ficam na URL.

- **API.** `GET /entertainment/history` é paginada (`page`, `size` até 100) e aceita `from` e `to` (datas do produto, inclusivas), `type` repetível e `q` (título ou título original, com `ILIKE` escapado). Uma consulta traz registro, ciclo, entrada e item de cada página, sempre filtrando pelo dono em todos os vínculos.
- **Correções.** `PATCH /entertainment/history/{recordId}` (`occurredOn`) e `DELETE /entertainment/history/{recordId}` exigem `If-Match` com a versão do ciclo do registro. Eles travam a entrada e depois o ciclo (`PESSIMISTIC_WRITE`, na ordem da spec), conferem a versão e a incrementam (`PESSIMISTIC_FORCE_INCREMENT`). Depois recalculam o progresso daquele ciclo na mesma transação. Assim, uma segunda correção feita a partir de um histórico desatualizado responde 409 mesmo quando o progresso não mudou. Uma data anterior ao início do ciclo puxa o início para trás, e uma data futura responde 422.
- **Registros corrigíveis.** Episódios, sessões de jogo e de leitura e o filme assistido podem ser corrigidos. Os registros de estado e de nota são o rastro do ciclo, como já valia na #224, e respondem `RECORD_NOT_EDITABLE`. Por isso, as linhas deles não mostram os botões de editar e excluir. É o único desvio visual em relação ao protótipo, que mostra os botões em todas as linhas.
- **Sem migração.** O contrato usa o `@Version` que `consumption_cycle` já tem, e a V24 continua sendo a última migração.

| Critério | Evidência |
| --- | --- |
| Excluir a sessão 24→80 leva o livro a 24/336, e o Resumo reflete isso | `EntertainmentHistoryPostgresTest.removingTheSession24To80LeavesTheBookOnPage24Of336AndTheSummaryFollows`: livro de 320 páginas com a edição de 336, sessões 0→24 e 24→80 (80/336, 24%). A exclusão pela rota do Histórico deixa o detalhe em página 24/336, 7%, 24 páginas lidas. O Resumo do mês passa de 80 para 24 páginas, e o Continue mostra a página 24. |
| Registros de outro usuário respondem 404 | `recordsOfAnotherAccountAnswer404AndStayUntouched`: o `PATCH` e o `DELETE` sobre o registro de outra conta (e sobre um id inexistente) respondem 404. A listagem da conta não traz o registro, que continua com a data e o progresso intactos. `theDiaryListsNewestFirstAndFiltersByPeriodTypeAndTitle` prova que a lista só traz registros do dono. |
| Concorrência e versão | `aStaleCycleVersionAnswers409AndIfMatchIsRequired`: sem `If-Match`, a resposta é 428. Depois de uma correção no mesmo ciclo, a versão antiga responde 409. `concurrentRemovalsWithTheSameVersionLetOnlyOneThrough`: quatro exclusões paralelas com a mesma versão resultam em um 204 e três 409, e o progresso bate com a soma das sessões restantes. |
| Editar a data | `aNewDateMovesTheRecordAcrossTheSummaryAndPullsTheCycleStartBack`: o episódio movido para 28/11 sai do Resumo de dezembro, puxa o início do ciclo, mantém o progresso e devolve a versão nova no `ETag`. Data futura: 422. Corpo sem data: 400. |
| Filtros, ordem e lote | `theDiaryListsNewestFirstAndFiltersByPeriodTypeAndTitle` cobre período, tipo, título, `%`/`_` escapados, paginação, `size` acima de 100 e período invertido (400). `aPageReadsInAFixedNumberOfQueries` prova o mesmo número de consultas com 1 e com 4 entradas. |
| Estados de tela, teclado e ARIA | `entertainment-history.test.tsx` (10 testes): helpers de URL e período, agrupamento por dia, textos, ações só nos registros de progresso, exclusão confirmada com `If-Match`, data futura recusada no diálogo, 409 recarregando o histórico, vazio, erro com nova tentativa e carregamento anunciado. `entertainment-history.spec.ts` executa editar e excluir só pelo teclado. |
| Paridade pixel perfect com o protótipo | Capturas lado a lado abaixo e 28 baselines em `apps/client/e2e/visual/entertainment-history.spec.ts-snapshots/`, que incluem o filtro aplicado e os diálogos de excluir e de editar data. |

### Comparações visuais

As imagens mostram o [protótipo Prateleira](prototypes/lazer.html) à esquerda e a baseline do Playwright oficial linux/amd64 à direita. Desktop é 1440×900, celular é 390×844 e o relógio foi fixado em 07/12/2026. Os registros são os do protótipo. Os nomes de episódio do protótipo não são guardados nos registros. A entrada “Adicionado como Quero assistir” não existe na API, porque uma entrada nova não tem ciclo. Os itens Coleções e os selos de fatia da sidebar pertencem a outras tarefas.

| Estado | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Diário | [PNG](evidence/entertainment-234/diary-desktop-light.png) | [PNG](evidence/entertainment-234/diary-desktop-dark.png) | [PNG](evidence/entertainment-234/diary-mobile-light.png) | [PNG](evidence/entertainment-234/diary-mobile-dark.png) |
| Carregando | [PNG](evidence/entertainment-234/loading-desktop-light.png) | [PNG](evidence/entertainment-234/loading-desktop-dark.png) | [PNG](evidence/entertainment-234/loading-mobile-light.png) | [PNG](evidence/entertainment-234/loading-mobile-dark.png) |
| Vazio | [PNG](evidence/entertainment-234/empty-desktop-light.png) | [PNG](evidence/entertainment-234/empty-desktop-dark.png) | [PNG](evidence/entertainment-234/empty-mobile-light.png) | [PNG](evidence/entertainment-234/empty-mobile-dark.png) |
| Falha total | [PNG](evidence/entertainment-234/error-desktop-light.png) | [PNG](evidence/entertainment-234/error-desktop-dark.png) | [PNG](evidence/entertainment-234/error-mobile-light.png) | [PNG](evidence/entertainment-234/error-mobile-dark.png) |

O protótipo não tem estado de falha parcial próprio do Histórico, porque a lista não chama fonte externa. Uma capa que falha cai no placeholder do `MediaCover`.

### Validação local

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` em `apps/api` com JDK 25 | 482 testes, 0 falhas, 0 erros, 5 ignorados. A primeira execução regerou o `openapi.json`, como previsto pelo `OpenApiContractTest`. A segunda passou com o contrato atualizado. |
| `scripts/postgres-tests.sh EntertainmentHistoryPostgresTest` | 8 testes verdes: exemplo 24→80, 404 entre contas, 409/428, data futura, rastro não corrigível, concorrência e número fixo de consultas. |
| `npm ci`, `npm run api:types`, `npm run lint`, `npm run build` em `apps/client` | Tipos regerados. Lint com 0 erros e os 20 avisos já existentes. Build concluído. |
| `NODE_OPTIONS=--no-experimental-webstorage npm test` em `apps/client` com Node 26.3.0 | 593 testes verdes em 75 arquivos. Sem a opção, o Node 26 falha nos mesmos 23 testes de Web Storage já registrados na #149. Node 22 não estava instalado nesta máquina. |
| `npm run test:visual -- --update-snapshots=all entertainment-history.spec.ts` (Playwright oficial linux/amd64) | 12 cenários verdes e 28 baselines novas. |
| `npm run test:visual -- --workers=3 --timeout=120000 --update-snapshots=changed entertainment-` | 84 cenários do Lazer verdes. As baselines desktop das outras telas do Lazer mudaram só pelo item Histórico na sidebar. No celular a sidebar fica fechada e não houve mudança. |
| `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py'` | 0 erros e testes do checker verdes. |

A suíte visual completa, com as telas fora do Lazer, não foi executada. O diff só muda componentes do Lazer, o `AppHeader` (um nome de rota) e o `Choice` dos filtros do Lazer, que ganhou um ícone opcional.

O [OpenAPI](../contracts/openapi.json) ganhou `GET`, `PATCH` e `DELETE` em `/entertainment/history` e os tipos `EntertainmentHistoryRecord` e `EntertainmentRedateRecord`.

## #235 — Reconsumo

Segunda tarefa do objetivo #29, integrada na branch `Guga2111/entertainment-history-main`. Uma obra pode ser consumida várias vezes sem duplicar o item. O detalhe ganha **Reassistir**, **Rejogar** ou **Reler** (o rótulo segue o tipo) quando o último ciclo está concluído ou abandonado. A ação abre o ciclo N+1 do zero, e a entrada passa a seguir o ciclo novo. A seção **Ciclos de consumo** lista todos os ciclos lado a lado.

- **Abrir um ciclo.** `POST /entertainment/library/{entryId}/cycles` exige `If-Match` com a versão da entrada. A rota trava a entrada e depois o último ciclo (`PESSIMISTIC_WRITE`, ordem usuário → entrada → ciclo, como nas demais escritas de registro) e confere a versão. Com o último ciclo em andamento, responde `409 CYCLE_IN_PROGRESS`, e sem nenhum ciclo responde `422 CYCLE_NOT_STARTED`. O ciclo novo nasce em andamento na data do produto, com um registro de estado. O livro herda o total de páginas da edição do ciclo anterior. Checklist, sessões e página são por ciclo, então começam do zero. Repetir a chamada com a mesma versão responde 409 e não abre outro ciclo.
- **Descartar o ciclo aberto** (aprovado pelo coordenador em 20/12/2026, porque o protótipo promete que nenhum engano fica sem volta). `DELETE /entertainment/library/{entryId}/cycles/{cycleId}` exige `If-Match` com a versão da entrada. Ele vale só para o último ciclo e só a partir do 2º (`422 CYCLE_NOT_LATEST` e `422 CYCLE_NOT_DISCARDABLE`). Ciclo e registros saem na mesma transação, pela FK com `ON DELETE CASCADE`, e a entrada volta ao estado do ciclo anterior com a versão incrementada (`PESSIMISTIC_FORCE_INCREMENT`). O Desfazer do aviso de Reassistir chama essa rota com a versão devolvida. A tela oferece o descarte no Alert “Nº ciclo começou do zero”, em Ciclos de consumo e em Mais ações. Ele é direto quando o ciclo está vazio e pede confirmação quando já tem progresso.
- **Nota do card.** `EntertainmentLibraryEntry.rating` é a nota do ciclo mais recente que tem nota. Um reconsumo ainda sem nota continua mostrando a anterior. Só as entradas cujo último ciclo (a partir do 2º) não tem nota passam por uma consulta em lote (`latestRatings`). O filtro e a ordenação por nota de Minha lista leem a mesma nota, por um `left join` no ciclo mais recente com nota. O painel de nota diz qual ciclo está sendo avaliado (“2º ciclo”) e lembra a nota anterior (“Antes: 8 no 1º ciclo”).
- **Detalhe.** `EntertainmentLibraryEntryDetail.cycles` traz todos os ciclos, do mais antigo para o mais novo, numa consulta. `EntertainmentConsumptionCycle.minutesPlayed` dá as horas jogadas de cada ciclo.
- **Resumo e Histórico.** Já contavam todos os ciclos: as agregações e o diário filtram pelo dono, não pelo último ciclo. Nenhum código mudou, e o teste abaixo prova isso.
- **Sem migração.** Os índices `uq_consumption_cycle_entry_number (entry_id, number)` e `idx_consumption_cycle_user` da V22 atendem às consultas novas. A V24 continua sendo a última migração.

| Critério | Evidência |
| --- | --- |
| Filme assistido com nota 8 e reassistido com nota 10 mostra os dois ciclos, cada um com a sua nota, e o card mostra 10 | `EntertainmentCyclesPostgresTest.aMovieWatchedWithAnEightAndRewatchedWithATenKeepsBothRatingsAndTheCardShowsTen`: o ciclo 2 nasce em 20/12, sem nota e sem o filme assistido. O card continua com 8 até a nota nova, e depois o detalhe traz os ciclos 1 e 2 com 8 e 10, a lista mostra 10 e os filtros `ratingMin=10`/`ratingMax=9` seguem a mesma nota. UI: `entertainment-cycles.test.tsx` mostra as duas linhas (`1º · Assistido · 02/12/2026 · 8 · 1 dia` e `2º, atual · … · 10 · 2 dias`), o botão “Sua nota 10” e o card de Minha lista com a nota do ciclo mais recente que tem nota. |
| Não é possível abrir um ciclo novo com outro em andamento | `aNewCycleIsRefusedWhileTheLatestIsUnderWayAndARepeatedCallOpensNoSecondOne`: o jogo em andamento responde 409 `CYCLE_IN_PROGRESS`, sem `If-Match` responde 428, e sem ciclo responde 422. Depois de zerar, Rejogar abre o ciclo 2 do zero. A mesma chamada repetida responde 409, o ciclo 2 em andamento recusa um 3º e a contagem no banco fica em 2. |
| Concorrência e idempotência | `concurrentRewatchesWithTheSameVersionOpenExactlyOneCycle`: 8 chamadas paralelas com a mesma versão resultam em um 200 e sete 409, com exatamente um ciclo novo. `concurrentDiscardsWithTheSameVersionLetOnlyOneThrough`: 6 descartes paralelos deixam passar um, os demais respondem 404/409, e o ciclo 2 sobrevive. |
| Posse | `anotherAccountGets404OnTheCycleRoutesAndTheOwnersCyclesStayIntact`: `POST` e `DELETE` sobre entrada e ciclo de outra conta, o ciclo alheio sob a entrada do dono e ids inexistentes respondem 404. Os ciclos e a versão das duas contas ficam intactos. |
| Descarte | `discardingTheRewatchRestoresThePreviousCycleAndDropsItsRecordsFromTheHistoryAndSummary`: 428 sem `If-Match` e 409 com a versão anterior ao Rejogar. O descarte devolve o ciclo 1 zerado (`FULL`), 90 min e a nota 7 no card, apaga os registros do ciclo 2 e tira a sessão dele do Resumo e do Histórico. `onlyTheLatestCycleAboveTheFirstCanBeDiscarded` cobre os dois 422. UI: o descarte com progresso pede confirmação, e o Desfazer de Reassistir envia `DELETE` com a versão devolvida. “Tentar de novo” depois de um 409 descarta o mesmo ciclo, nunca o anterior. Esse achado da `code-review` foi corrigido nesta entrega. |
| Checklist e sessões por ciclo | `aRewatchedSeriesStartsTheChecklistFromZeroAndABookFromPageZeroOfTheSameEdition`: a série concluída volta a 0 episódios com o próximo no ep. 1, e o detalhe traz só o registro de estado do ciclo novo. O livro abandonado volta à página 0 de 336, a edição do ciclo anterior. |
| Resumo e Histórico contam todos os ciclos | `theSummaryAndTheHistoryCountEveryCycle`: dois ciclos assistidos em dezembro somam 2 concluídas e 200 min no Resumo, e o Histórico traz o `WATCH` dos ciclos 1 e 2. |
| Sem N+1 | `theListRatingAndTheDetailCyclesReadInAFixedNumberOfQueries`: a lista com 1 e com 5 entradas reconsumidas sem nota usa o mesmo número de consultas, e o detalhe com 2 e com 3 ciclos também. O `listAndDetailRunAConstantNumberOfQueries` da #224 continua verde. |
| Paridade pixel perfect com o protótipo | Capturas lado a lado abaixo e 12 baselines novas em `apps/client/e2e/visual/entertainment-item.spec.ts-snapshots/` (`entertainment-item-cycles`, `-rewatch` e `-rewatch-cycles`). |

### Comparações visuais

As imagens mostram o [protótipo Prateleira](prototypes/lazer.html) à esquerda e a baseline do Playwright oficial linux/amd64 à direita, com Duna: Parte Dois, que tem dois ciclos no protótipo (notas 8 e 9). Desktop é 1440×900, celular é 390×844 e o relógio está fixado em 07/12/2026. “Depois de Reassistir” é o estado logo após o clique, com o aviso de Desfazer.

| Estado | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Ciclos de consumo | [PNG](evidence/entertainment-235/cycles-desktop-light.png) | [PNG](evidence/entertainment-235/cycles-desktop-dark.png) | [PNG](evidence/entertainment-235/cycles-mobile-light.png) | [PNG](evidence/entertainment-235/cycles-mobile-dark.png) |
| Depois de Reassistir, topo | [PNG](evidence/entertainment-235/rewatch-desktop-light.png) | [PNG](evidence/entertainment-235/rewatch-desktop-dark.png) | [PNG](evidence/entertainment-235/rewatch-mobile-light.png) | [PNG](evidence/entertainment-235/rewatch-mobile-dark.png) |
| Depois de Reassistir, ciclos | [PNG](evidence/entertainment-235/rewatch-cycles-desktop-light.png) | [PNG](evidence/entertainment-235/rewatch-cycles-desktop-dark.png) | [PNG](evidence/entertainment-235/rewatch-cycles-mobile-light.png) | [PNG](evidence/entertainment-235/rewatch-cycles-mobile-dark.png) |

Desvios em relação ao protótipo:

- **Coluna Duração e anotações dos ciclos anteriores.** A tarefa pede comparar também duração e anotações, e o coordenador aprovou o acréscimo. A duração conta os dias do início à conclusão, ou as horas jogadas no jogo. Um ciclo em andamento mostra traço. As anotações dos ciclos anteriores aparecem só para leitura abaixo da tabela, e as do ciclo atual continuam no card Anotações. No celular, a tabela de seis colunas rola na horizontal, como as outras tabelas em cards.
- **Datas editáveis em todos os ciclos.** O app já deixava corrigir as datas do ciclo (#230). Agora cada linha tem o seletor de data, e a dica abaixo da tabela mantém “Clique numa data para corrigi-la”.
- **Aviso do descarte sem Desfazer.** O protótipo oferece Desfazer depois de descartar. Na API, o descarte apaga os registros do ciclo, então não há como restaurá-lo. O app mostra só o aviso de sucesso, e a confirmação antes de descartar um ciclo com progresso avisa que ele será apagado.
- **Selos de fatia, Onde assistir e Franquia** pertencem a outras tarefas e não aparecem no app, como nas entregas anteriores. Por isso a página do app é mais curta, e a captura de Ciclos não rola até o mesmo ponto do protótipo.

### Validação local

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` em `apps/api` com JDK 25 | 492 testes, 0 falhas, 0 erros, 5 ignorados. A primeira execução regerou o `openapi.json`, como previsto pelo `OpenApiContractTest`, e a segunda passou com o contrato atualizado. |
| `scripts/postgres-tests.sh EntertainmentCyclesPostgresTest` | 10 testes verdes: exemplo 8 → 10, recusa com ciclo em andamento, 428/409/422, concorrência na abertura e no descarte, posse com 404, ciclo novo do zero, Resumo e Histórico com todos os ciclos e número fixo de consultas. |
| `npm ci`, `npm run api:types`, `npm run lint`, `npm run build` em `apps/client` | Tipos regerados. Lint com 0 erros e os avisos já existentes. Build concluído. |
| `NODE_OPTIONS=--no-experimental-webstorage npm test` em `apps/client` com Node 26.3.0 | 602 testes verdes em 76 arquivos, com os 9 de `entertainment-cycles.test.tsx`. Sem a opção, o Node 26 falha nos mesmos 23 testes de Web Storage já registrados na #149. Node 22 não estava instalado nesta máquina. |
| `npm run test:visual -- --workers=3 --timeout=120000 --update-snapshots=changed entertainment-` (Playwright oficial linux/amd64) | 88 cenários do Lazer verdes. São 12 baselines novas de ciclos, e as baselines de Hades II, Torto Arado e Duna mudaram pela coluna Duração e pelas anotações do 1º ciclo de Duna. Na segunda execução, sem atualizar, 86 passaram e 2 falharam no desktop escuro: Buscar e Lançamentos, telas que este diff não toca, com `Execution context was destroyed` durante a navigação sob emulação amd64. As duas specs, executadas de novo com 2 workers, passaram nos 20 cenários. |
| `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py'` | 0 erros e testes do checker verdes. |

A suíte visual completa, com as telas fora do Lazer, não foi executada. O diff só muda componentes do Lazer.

O [OpenAPI](../contracts/openapi.json) ganhou `POST /entertainment/library/{entryId}/cycles` e `DELETE /entertainment/library/{entryId}/cycles/{cycleId}`, além dos campos aditivos `rating` (entrada), `minutesPlayed` (ciclo) e `cycles` (detalhe). O [guia de contratos HTTP](../conventions/backend/http.md#erros) registra `CYCLE_IN_PROGRESS` como 409.

## #236 — Resumo avançado

Terceira tarefa do objetivo #29, integrada na branch `Guga2111/entertainment-history-main`. O Resumo ganha os três gráficos que dependem de histórico e de normalização: **Evolução do backlog**, **Gêneros mais consumidos** e **Mais revisitadas**. Eles seguem a ordem do protótipo, entre os gráficos do MVP, e usam o mesmo filtro de período (Mês, Ano, Tudo).

- **Gêneros normalizados.** O enum de domínio `MediaGenre` é a tabela de correspondência em código, sem tabela no banco. Cada gênero tem o rótulo em pt-BR e os nomes que TMDB (pt-BR e en-US), IGDB e Google Books dão a ele, comparados sem diferenciar maiúsculas. Os gêneros compostos de séries do TMDB (“Sci-Fi & Fantasy”, “Action & Adventure”) contam nos dois gêneros. Um caminho do Google Books (“Fiction / Science Fiction / General”) usa a parte mais específica que tem correspondência. Um nome sem correspondência entra como “Outros”. Um item sem nenhum gênero na fonte não entra no gráfico. Um nome repetido em dois gêneros impede a classe de carregar.
- **Consulta de gêneros.** `LibraryEntryRepository.consumedGenres` conta no banco as entradas consumidas no período, com `count(distinct e.id)` agrupado pela lista de gêneros do snapshot (`group by m.genres`). Uma entrada é consumida quando tem um registro de progresso ou um ciclo concluído num dia do período. O Java junta as listas nos gêneros compartilhados. Cada entrada pertence a uma única lista, então conta uma vez por gênero, mesmo quando dois nomes da fonte caem no mesmo gênero. A API devolve todos os gêneros, do maior para o menor, e a tela mostra os seis primeiros, como o protótipo.
- **Evolução do backlog.** `ConsumptionRecordRepository.backlogChanges` é SQL nativo com `lead()` sobre os registros `STATUS` da conta. Uma entrada está em Quero consumir num dia quando já tinha sido adicionada (data do produto) e o último `STATUS` até aquele dia a levou para `PLANNED`, ou ainda não houve `STATUS`. Cada intervalo planejado vira +1 no primeiro dia e −1 no dia em que termina, somados por dia com `GROUP BY`. O Java acumula as variações até o fim de cada ponto: cada dia do mês, cada mês do ano ou cada ano do histórico, a partir da primeira variação. O ponto atual vale para hoje.
- **Mais revisitadas.** `ConsumptionCycleRepository.revisited` conta os ciclos por entrada (`group by e.id, m`) e devolve até 4 entradas com mais de um ciclo e com algum reconsumo (ciclo 2 em diante) iniciado no período, da que tem mais ciclos para a que tem menos e, no empate, a do reconsumo mais recente. O selo mostra o total de ciclos da entrada, incluindo os abertos pelo Reassistir da #235.
- **Contrato.** Campos aditivos em `EntertainmentSummary`: `genres`, `backlogTimeline` e `revisited`. Tipos novos: `EntertainmentSummaryGenreCount`, `EntertainmentSummaryBacklogPoint` e `EntertainmentSummaryRevisited`. O `schema.gen.ts` foi regerado.
- **Tela.** Evolução do backlog reaproveita o gráfico de linha de Concluídas, extraído para um componente comum, com a legenda “Quero consumir N agora”. Gêneros usa barras horizontais de tokens, com a largura proporcional ao maior valor (`style` só para o dado de runtime). Mais revisitadas é a prateleira de capas com posição, selo de ciclos e a dica do protótipo. Cada gráfico tem título, resumo para leitor de tela (`role="img"` com `aria-label`, lista rotulada ou nome do link com posição e ciclos) e estado vazio próprio.
- **Sem migração.** Os gêneros já estão no snapshot (`media_item.genres`, V21). A V24 continua sendo a última migração.

| Critério | Evidência |
| --- | --- |
| “Science Fiction” (TMDB) e “Science fiction” (IGDB) somam no mesmo gênero | Unidade: `MediaGenreTest.scienceFictionFromTmdbAndIgdbIsOneGenre` (também “Ficção científica” do TMDB em pt-BR) e `LibrarySummaryTest.genresSumTheSourcesAndCountAnEntryOncePerGenre`. PostgreSQL: `EntertainmentAdvancedSummaryPostgresTest.scienceFictionFromTmdbAndIgdbAddsUpAndAnotherAccountNeverEntersTheGenres`, com fontes falsas `fake-tmdb`, `fake-igdb` e `fake-books`: filme “Science Fiction”, jogo “Science fiction” e livro “Fiction / Science Fiction / General” dão `SCIENCE_FICTION` = 3. Uma entrada só planejada e outra consumida em novembro ficam fora de dezembro. |
| A evolução do backlog bate com a contagem de entradas `PLANNED` em datas de corte | `theBacklogEvolutionMatchesThePlannedEntriesCountedOnEachCutDay`: o relógio do produto anda por 01, 05, 08, 10, 12, 16 e 20/12. Em cada dia, depois da ação (adicionar, iniciar, abandonar, voltar para Quero assistir), o teste guarda o indicador Backlog daquele dia (entradas `PLANNED` agora): 3, 2, 3, 2, 3, 3, 3. Em 20/12, cada ponto da evolução bate com o valor guardado, e o ponto de hoje bate com o indicador. Um filme adicionado em 16/12 e assistido com data de 02/12 nunca entra. Unidade: `theBacklogOfEachDayIsEveryChangeUpToItsEnd` e `theYearEndsEachMonthAndTheHistoryStartsAtTheFirstChange`. |
| Mais revisitadas conta ciclos, incluindo o reconsumo da #235 | `mostRevisitedCountsTheCyclesOfTheReconsumptionInThePeriod`: filmes reabertos pela rota `POST /entertainment/library/{id}/cycles` com 3 e 2 ciclos aparecem nessa ordem, com `cycles` 3 e 2. O filme com um ciclo fica fora. O reconsumo de novembro fica fora de dezembro e entra no ano. |
| Posse | Os três testes acima repetem as mesmas ações numa segunda conta nos mesmos dias. Nada dela entra nos gêneros, no backlog nem nas revisitadas do dono, e a outra conta vê só os próprios números. As três consultas filtram o dono em todas as tabelas com dono. |
| Sem N+1 | `genresBacklogAndRevisitsReadInAFixedNumberOfQueries`: o Resumo com 1 e com 5 entradas revisitadas, e com gêneros diferentes, usa o mesmo número de consultas. `theSummaryReadsInAFixedNumberOfQueries` da #232 continua verde. |
| Estados de tela, teclado e ARIA | `entertainment-summary.test.tsx` (11 testes): os três gráficos com dados (resumo falado da linha, seis gêneros sem “Outros”, links “1º, Duna: Parte 2, 3 ciclos” para a entrada) e o vazio de cada um. Carregamento e erro continuam cobertos pela página. |
| Paridade pixel perfect com o protótipo | Capturas lado a lado abaixo e as 8 baselines de mês e ano atualizadas em `apps/client/e2e/visual/entertainment-summary.spec.ts-snapshots/`, com os valores do protótipo (`GENRES_TOP`, `BACKLOG_EVOLUTION` e `REVISITED`). |

### Comparações visuais

As imagens mostram o [protótipo Prateleira](prototypes/lazer.html) à esquerda e o app no Playwright oficial linux/amd64 à direita, no período Ano, com o card centralizado. Desktop é 1440×900, celular é 390×844 e o relógio está fixado em 07/12/2026.

| Card | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Evolução do backlog | [PNG](evidence/entertainment-236/backlog-desktop-light.png) | [PNG](evidence/entertainment-236/backlog-desktop-dark.png) | [PNG](evidence/entertainment-236/backlog-mobile-light.png) | [PNG](evidence/entertainment-236/backlog-mobile-dark.png) |
| Gêneros mais consumidos | [PNG](evidence/entertainment-236/generos-desktop-light.png) | [PNG](evidence/entertainment-236/generos-desktop-dark.png) | [PNG](evidence/entertainment-236/generos-mobile-light.png) | [PNG](evidence/entertainment-236/generos-mobile-dark.png) |
| Mais revisitadas | [PNG](evidence/entertainment-236/revisitadas-desktop-light.png) | [PNG](evidence/entertainment-236/revisitadas-desktop-dark.png) | [PNG](evidence/entertainment-236/revisitadas-mobile-light.png) | [PNG](evidence/entertainment-236/revisitadas-mobile-dark.png) |

Desvios em relação ao protótipo:

- **Pontos da evolução do backlog.** O protótipo mostra sempre seis meses (jul a dez). No app, o gráfico segue o filtro de período, como os outros gráficos do Resumo: um ponto por dia no Mês, por mês no Ano e por ano em Tudo. No Ano, os seis últimos meses têm os valores do protótipo.
- **“Ver lista” em Mais revisitadas.** O protótipo leva para Minha lista filtrada pelas revisitadas. Esse filtro não existe na Minha lista do app, e filtros novos estão fora do escopo da tarefa. Por isso o card não tem a ação.
- **Selos de fatia** (“Fatia 2”) são anotações do protótipo e não aparecem no app, como nas entregas anteriores. Os nomes curtos do protótipo (“Frieren — 1ª temporada”) aparecem com o título do snapshot.

### Validação local

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` em `apps/api` com JDK 25 | 505 testes, 0 falhas, 0 erros, 5 ignorados. Uma execução anterior do `OpenApiContractTest` regerou o `openapi.json`, como previsto, e a seguinte passou com o contrato atualizado. |
| `scripts/postgres-tests.sh MediaGenreTest LibrarySummaryTest EntertainmentAdvancedSummaryPostgresTest EntertainmentSummaryPostgresTest EntertainmentCyclesPostgresTest` | 34 testes verdes, com os 5 novos de PostgreSQL e os 5 do `MediaGenreTest`. A execução veio depois do ajuste que recusa nomes de gênero repetidos. |
| `npm ci`, `npm run api:types`, `npm run lint`, `npm test`, `npm run build` em `apps/client` com Node 22.24.0 | Tipos regerados, sem diferença na segunda geração. Lint com 0 erros e os 20 avisos já existentes. 603 testes verdes em 76 arquivos. Build concluído. Com o Node 26.3.0 da máquina, os mesmos 23 testes de Web Storage já registrados na #149 falham sem `--no-experimental-webstorage`. |
| `npm run test:visual -- --update-snapshots=changed entertainment-summary.spec.ts` (Playwright oficial linux/amd64) | 8 cenários verdes. Só as 8 baselines de mês e ano mudaram. Carregando, vazio e erro ficaram iguais. |
| `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py'` | 0 erros em 209 arquivos e testes do checker verdes. |

A suíte visual completa, com as outras telas, não foi executada. O diff só muda o Resumo do Lazer.

**Regressão do `test-visual` no PR #189.** O CI (run 50697114800) falhou em `entertainment-pick-idle.png` e `entertainment-pick-loading.png` em desktop claro e escuro, com 40 pixels acima do limiar. O componente do Escolher não mudou. A spec abre o diálogo sobre o Resumo, e o novo Resumo altera a rasterização do diálogo. A comparação pixel a pixel mostra o fundo fora do diálogo idêntico e diferenças de até 45/255 só dentro dele: no pontilhado do gradiente do palco e no antialiasing das bordas dos cartões, ícones e sombras ([idle](evidence/entertainment-236/pick-idle-ci-desktop-light.png) e [carregando](evidence/entertainment-236/pick-loading-ci-desktop-light.png), com esperado, atual e diff). As 10 baselines desktop de `entertainment-pick.spec.ts` foram regeradas com `--update-snapshots=changed` no Playwright oficial linux/amd64. Idle e carregando ficaram iguais às capturas atuais do CI. Encontrado, sem itens e erro tinham o mesmo ruído no limite do limiar e falharam localmente com as baselines antigas.

## #237 — Coleções

Primeira tarefa do objetivo #30, “Lazer — Fatia 3”, integrada na branch `Guga2111/entertainment-collections-main`. O item **Coleções** (`/entertainment/collections`) entrou na sidebar do Lazer entre Lançamentos e Histórico. Uma coleção junta itens de qualquer tipo numa ordem escolhida por você. Uma entrada pode estar em várias coleções. Minha lista e Escolher filtram por coleção, combinada com os outros filtros.

- **Schema (aprovado pelo dono).** A migração aditiva `V25__entertainment_collections.sql` cria duas tabelas:
  - `collection`: nome até 80 caracteres e não vazio, descrição até 500 e `version`.
  - `collection_item`: posição maior ou igual a 0, única por coleção e `DEFERRABLE INITIALLY DEFERRED`, para reordenar numa transação; e a entrada única por coleção.
  - As FKs compostas `(collection_id, user_id)` e `(entry_id, user_id)` impedem, no banco, que um item ligue contas diferentes. Excluir a entrada ou a conta remove os itens em cascata.
- **API.** As rotas ficam em `/entertainment/collections`:
  - listar (paginada);
  - criar, com `Idempotency-Key` via `WorkCreationService`;
  - detalhe, com `ETag`;
  - renomear e excluir, com `If-Match`;
  - adicionar item (`POST /{id}/items`), idempotente pela unicidade; uma entrada que já está na coleção fica onde estava;
  - remover item (`DELETE /{id}/items/{entryId}`);
  - reordenar (`PUT /{id}/order`, com a lista inteira e `If-Match`).
- **Travas e versões.** Toda escrita de item trava conta → coleção → itens em ordem de id e incrementa a versão da coleção (`PESSIMISTIC_FORCE_INCREMENT`). Assim, a versão protege também a ordem.
- **Leituras em lote.** A lista lê as contagens por tipo e as 4 primeiras capas de todas as coleções da página em duas consultas, sem N+1. Os chips de tipo seguem o protótipo: cada tipo entra na ordem da sua primeira ocorrência na ordem manual (`min(position)` por tipo na mesma consulta das contagens). Por isso, reordenar a coleção também muda os chips.
- **Filtros.** O parâmetro `collection` em `GET /entertainment/library`, `/entertainment/pick` e `/entertainment/pick/pool` filtra com `exists` pelo dono. Uma coleção de outra conta responde 404.
- **Coleções não mexem na entrada.** Tirar um item ou excluir uma coleção mantém o estado, a versão, os ciclos e os registros da entrada.
- **Tela.**
  - A grade mostra cards com mosaico de 4 capas (vaga vazia sem capa), nome, “N itens” e chips de tipo. O nome é um link que cobre o card.
  - O detalhe mostra nome, descrição, contagem, a dica do protótipo e a lista ordenada. A ordem muda por arrastar (dnd-kit, com o sensor de teclado e avisos em pt-BR) ou pelos botões Subir e Descer.
  - Uma nova ordem aparece na hora e volta atrás se a API recusar. Um 409 recarrega a coleção com o aviso “Esta coleção mudou em outra sessão.”
  - “Adicionar à coleção” fica em Mais ações do item, como no protótipo, nas capas e nas linhas da Minha lista.
  - O filtro Coleção fica no painel da Minha lista e em “Mais filtros” do Escolher, cuja dica passou a “Nota, ano, plataforma, coleção”.
  - Um link da Minha lista para uma coleção que não existe mais abre a lista inteira.

| Critério | Evidência |
| --- | --- |
| 404 para recursos de outra conta, com teste de dois usuários em cada rota nova | `EntertainmentCollectionsPostgresTest.collectionsItemsAndEntriesOfAnotherAccountAnswer404AndStayUntouched`: detalhe, renomear, excluir, adicionar, remover, reordenar e os filtros de Minha lista, Escolher e pool respondem 404 com a coleção de outra conta. Adicionar ou remover a entrada de outra conta numa coleção própria e usar ids inexistentes também respondem 404. A listagem não mostra coleções alheias. Coleções, itens e entradas das duas contas ficam intactos. |
| Reordenar com versão antiga responde 409 `VERSION_CONFLICT` e mantém a ordem | `reorderingWithAStaleVersionAnswers409AndKeepsTheOrder`: 409 com a versão anterior e a ordem igual no detalhe. Também cobre 428 sem `If-Match` e 400 para lista incompleta ou repetida. No cliente, `entertainment-collections.test.tsx` cobre o 409 (recarrega com aviso) e o 400 de uma lista desatualizada (volta à ordem mostrada e recarrega). |
| Remover item não altera estado nem ciclos | `removingAnItemOrTheCollectionKeepsTheEntryStateCyclesAndRecords`: depois de tirar o item e de excluir a coleção, a entrada mantém estado, versão, ciclos e registros. `removingTheEntryFromTheLibraryTakesItOutOfItsCollections` cobre o caminho inverso. |
| Contagem fixa de consultas (N+1) | `theCollectionsTheirDetailAndTheFiltersReadInAFixedNumberOfQueries`: a lista com 1 e com 5 coleções, o detalhe com 2 e com 8 itens de tipos misturados, o filtro da Minha lista, o pool e o sorteio usam o mesmo número de consultas. |
| Tipos misturados, idempotência e versão | `aCollectionMixesTypesInTheManualOrderWithTheFirstFourCoversAndTheTypesInside` (os chips na ordem da primeira ocorrência, Filmes, Animes, Livros, Jogos, Séries, e outra ordem depois de reordenar), `creatingWithTheSameKeyReplaysAndAddingTheSameEntryTwiceKeepsItOnce`, `anEntryCanBeInSeveralCollectionsAndTheyAreEditedAndDeletedByVersion` e `minhaListaAndEscolherFilterByCollectionTogetherWithTheOtherFilters`. |
| Estados, teclado e ARIA | `entertainment-collections.test.tsx` (13 testes): grade, vazio com ação, erro com Tentar de novo, criação com `Idempotency-Key`, ordem com Subir e aviso falado, 409, 400, remoção, coleção inexistente e o diálogo de adicionar com e sem coleções. A spec visual reordena pelo teclado (Espaço, seta, Espaço) no desktop. |
| Paridade pixel perfect com o protótipo | Capturas lado a lado abaixo e 28 baselines novas em `apps/client/e2e/visual/entertainment-collections.spec.ts-snapshots/`. |

### Comparações visuais

As imagens mostram o [protótipo Prateleira](prototypes/lazer.html) à esquerda e o app no Playwright oficial linux/amd64 à direita, com as coleções do protótipo (Japão, Ficção científica essencial e Para ler e ver com a família). Desktop é 1440×900, celular é 390×844 e o relógio está fixado em 07/12/2026.

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Grade | [PNG](evidence/entertainment-237/grade-desktop-light.png) | [PNG](evidence/entertainment-237/grade-desktop-dark.png) | [PNG](evidence/entertainment-237/grade-mobile-light.png) | [PNG](evidence/entertainment-237/grade-mobile-dark.png) |
| Detalhe | [PNG](evidence/entertainment-237/detalhe-desktop-light.png) | [PNG](evidence/entertainment-237/detalhe-desktop-dark.png) | [PNG](evidence/entertainment-237/detalhe-mobile-light.png) | [PNG](evidence/entertainment-237/detalhe-mobile-dark.png) |
| Nova coleção | [PNG](evidence/entertainment-237/nova-desktop-light.png) | [PNG](evidence/entertainment-237/nova-desktop-dark.png) | [PNG](evidence/entertainment-237/nova-mobile-light.png) | [PNG](evidence/entertainment-237/nova-mobile-dark.png) |
| Adicionar à coleção | [PNG](evidence/entertainment-237/adicionar-desktop-light.png) | [PNG](evidence/entertainment-237/adicionar-desktop-dark.png) | [PNG](evidence/entertainment-237/adicionar-mobile-light.png) | [PNG](evidence/entertainment-237/adicionar-mobile-dark.png) |
| Carregando | [PNG](evidence/entertainment-237/carregando-desktop-light.png) | [PNG](evidence/entertainment-237/carregando-desktop-dark.png) | [PNG](evidence/entertainment-237/carregando-mobile-light.png) | [PNG](evidence/entertainment-237/carregando-mobile-dark.png) |
| Vazio | [PNG](evidence/entertainment-237/vazio-desktop-light.png) | [PNG](evidence/entertainment-237/vazio-desktop-dark.png) | [PNG](evidence/entertainment-237/vazio-mobile-light.png) | [PNG](evidence/entertainment-237/vazio-mobile-dark.png) |
| Erro | [PNG](evidence/entertainment-237/erro-desktop-light.png) | [PNG](evidence/entertainment-237/erro-desktop-dark.png) | [PNG](evidence/entertainment-237/erro-mobile-light.png) | [PNG](evidence/entertainment-237/erro-mobile-dark.png) |

Desvios em relação ao protótipo:

- **Editar e excluir a coleção.** O protótipo não mostra como editar ou excluir uma coleção, e a tarefa pede as duas ações. O detalhe ganhou Mais ações no cabeçalho com “Editar coleção” (nome e descrição) e “Excluir coleção” (com confirmação). O diálogo Nova coleção pede só o nome, como no protótipo.
- **Remover da coleção.** Cada linha do detalhe ganhou um botão X (“Remover da coleção: título”), ao lado de Subir e Descer, porque a tarefa pede adicionar e remover itens.
- **Adicionar pela Minha lista.** O protótipo oferece “Adicionar à coleção” só no detalhe do item. A tarefa pede também o card e a Minha lista. As capas ganharam o botão sobre a capa, que aparece ao passar o mouse ou focar, como Favoritar e Fixar, e fica sempre visível no celular. As linhas da tabela ganharam o mesmo botão. Na comparação, o app abre o diálogo pela capa e o protótipo pelo item.
- **Filtro Coleção na Minha lista.** O protótipo mostra o filtro só no Escolher. A tarefa pede os dois, então o painel de filtros da Minha lista ganhou a seção Coleção.
- **Diálogo com X.** O `ResponsiveDialog` do app tem o botão de fechar padrão, como nos outros diálogos do Lazer.
- **Títulos no detalhe escuro.** No tema escuro do protótipo, os títulos das linhas somem (link escuro sobre fundo escuro). É um defeito do protótipo. O app mostra os títulos com o token de texto.
- **Selos de fatia e nomes curtos** (“Fatia 3”, “Frieren — 1ª temporada”) são anotações do protótipo. O app mostra o título do snapshot, como nas entregas anteriores.

### Baselines atualizadas

`--update-snapshots=changed` mudou só baselines do Lazer, por três causas:

- **Sidebar (todas as telas do Lazer no desktop).** O item Coleções entrou entre Lançamentos e Histórico. Por isso mudaram as baselines de desktop de Histórico (14), item (16), Minha lista (4), Escolher (10), Lançamentos (16), Buscar (4) e Resumo (4).
- **Minha lista no celular (4).** O botão “Adicionar à coleção” entrou nas linhas e nas capas.
- **Escolher no celular (6).** A dica de “Mais filtros” passou a “Nota, ano, plataforma, coleção”.

Nenhuma baseline fora do Lazer mudou.

### Validação local

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` em `apps/api` com JDK 25 | 514 testes, 0 falhas, 0 erros, 5 ignorados. |
| `scripts/postgres-tests.sh EntertainmentCollectionsPostgresTest` e, à parte, as classes afetadas (`OpenApiContractTest`, `ControllerContractTest`, `CyclomaticComplexityTest`, `LibraryPickTest`, `OpenInViewPostgresTest`, `EntertainmentPickPostgresTest`, `EntertainmentLibraryPostgresTest`, `EntertainmentSummaryPostgresTest`) | 9 testes novos verdes e as classes afetadas verdes. A primeira execução do `OpenApiContractTest` regerou o `openapi.json`, como previsto, e a segunda passou. O diff do contrato é só aditivo. |
| `npm ci`, `npm run api:types`, `npm run lint`, `npm test -- --maxWorkers=2`, `npm run build` em `apps/client` com Node 22.24.0 | Tipos regerados. Lint com 0 erros e os 20 avisos já existentes. 616 testes verdes em 77 arquivos, com os 13 de `entertainment-collections.test.tsx`. Build concluído. Com os workers padrão, 8 testes de outras áreas estouraram o tempo na máquina carregada. Com 2 workers, todos passam. |
| `npm run test:visual -- entertainment-collections.spec.ts --update-snapshots=missing` (Playwright oficial linux/amd64) | 16 cenários verdes e 28 baselines novas. A reordenação pelo teclado repetida 3 vezes no desktop deu 24 de 24 verdes. |
| `npm run test:visual -- --update-snapshots=changed` (suíte completa) | Mudaram só as baselines do Lazer listadas acima. Três cenários fora do Lazer (`project-board` e `today-habits`, desktop escuro) estouraram o tempo sob a emulação amd64 nessa execução e passaram na seguinte. |
| `npm run test:visual` (suíte completa, sem atualizar) | 198 cenários verdes, 14 ignorados, 0 falhas. |
| `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py'` | 0 erros em 209 arquivos e testes do checker verdes. |

O [OpenAPI](../contracts/openapi.json) ganhou as oito rotas de `/entertainment/collections`, os schemas `EntertainmentCollection` e `EntertainmentCollectionDetail` e o parâmetro `collection` em Minha lista, no pool e no sorteio. O [inventário de dados](../data-inventory.md) passou a listar `collection` e `collection_item` (V25), e o [guia de regressão visual](../guides/visual-regression.md) passou a listar a spec de Coleções.

**Ajuste da revisão do PR #194.**

- **Ordem dos chips.** A ordem dos chips de tipo passou a seguir a primeira ocorrência na ordem manual, como no protótipo. `CollectionItemRepository.tallies` agora devolve `min(position)` por tipo, e `CollectionViews` ordena por essa posição.
- **Vagas vazias do mosaico.** As vagas vazias ganharam a borda de 1px do protótipo (`.cover.is-empty`). Sem ela, duas vagas vazias seguidas se fundiam num bloco só.
- **Comandos e resultados:**
  - `scripts/postgres-tests.sh EntertainmentCollectionsPostgresTest EntertainmentPickPostgresTest EntertainmentLibraryPostgresTest OpenApiContractTest`: 39 testes verdes. `CyclomaticComplexityTest` e `ControllerContractTest` também verdes.
  - `npx vitest run` com Coleções, Minha lista e Escolher: 42 testes verdes.
  - `--update-snapshots=changed` em `entertainment-collections.spec.ts`: mudaram só as 8 baselines de grade e de Nova coleção, que abre sobre a grade.
  - Capturas de grade e de Nova coleção refeitas.
  - Suíte visual completa sem atualizar: 198 verdes, 14 ignorados, 0 falhas.

**Lacunas.**

- O reordenar aceita até 2000 itens numa chamada. Uma coleção maior pode ser lida, mas não reordenada.
- Excluir uma entrada da biblioteca tira o item das coleções sem mudar a versão delas. Uma ordem enviada a partir de um detalhe aberto antes disso responde 400, e o app volta à ordem mostrada e recarrega a coleção.

## #238 — Filtros de descoberta

Segunda tarefa do objetivo #30, “Lazer — Fatia 3”, integrada na branch `Guga2111/entertainment-collections-main`. O botão **Descobrir**, ao lado do campo do Buscar, abre um painel que navega o catálogo de uma fonte por filtros, em vez de buscar por termo. O painel só mostra os filtros que a fonte do tipo escolhido aceita. A busca unificada continua igual: digitar no campo volta para ela.

- **Porta de descoberta.** `CatalogProvider` ganhou `discovery(type)`, que devolve as capacidades da fonte para o tipo, e `discover(query)`, que devolve uma página de `CatalogItem`. Nenhum DTO de provedor sai do adapter.
  - **TMDB** (`/discover/movie` e `/discover/tv`): gêneros (OU, com `|`), década (`primary_release_date` ou `first_air_date`), classificação indicativa BR (só filmes, `certification_country=BR`), nota (`vote_average`), duração (`with_runtime`) e ordem (`sort_by`). Ordenar por nota exige ao menos 100 votos, para a lista não abrir com títulos de um voto só. Animes são séries em japonês com o gênero Animação, recortadas por temporada pelo mesmo `AnimeSlices` da busca. Séries deixam de fora as que o recorte trata como anime.
  - **IGDB** (APICalypse em `/games`): gêneros, plataformas (PC, PlayStation 5, Xbox Series, Nintendo Switch 2), década e nota (`aggregated_rating`). A chamada passa pelo mesmo limitador da busca (4 por segundo e 8 abertas). Popularidade ordena por `total_rating_count`.
  - **Google Books** (`/volumes`): um assunto por vez (`subject:"…"`) e `orderBy` `relevance` ou `newest`. Não há nota, duração nem direção, e a ordem do Google é mantida.
- **Validação na fronteira.** `GET /entertainment/discover` aceita só enums (`type`, `genre`, `decade`, `ageRating`, `platform`, `order`, `direction`) e números com faixa e passo (nota 0–10 de 0,5 em 0,5, duração 0–240 de 10 em 10, página 1–50). Um filtro que a fonte não aceita responde 400 com o campo. Cada adapter traduz os enums por tabelas fixas: nenhum valor do cliente vira URL ou APICalypse sem lista branca. As URLs usam modelos com variáveis codificadas pelo `RestClient`.
- **Cache e falhas.** Cada página fica 1 h no Caffeine, sob uma chave normalizada (fonte + consulta já validada, com a ordem padrão preenchida e os extremos das faixas removidos). Duas contas com os mesmos filtros dividem a resposta da fonte, e o estado na biblioteca é aplicado por conta depois. A chamada tem 3 s de limite. Uma fonte sem chave aparece como `UNAVAILABLE` em `GET /entertainment/discover/sources`, e uma falha responde 503 `TEMPORARILY_UNAVAILABLE`. Falhas não entram no cache e nada repete sozinho.
- **Tela.**
  - O painel usa o `HeaderFilterPanel` expandido do Minha lista: popover no desktop e folha com Concluir no celular. As seções são Fonte, Lançamento, Classificação ou Plataforma, Gêneros, Nota TMDB ou Nota IGDB e Duração.
  - Os filtros ficam na URL (`discover`, `dtype`, `genre`, `decade`, `age`, `platform`, `rating`, `runtime`, `order`, `dir`). Valores desconhecidos são descartados ao ler. Ao trocar de fonte, o que ela não aceita é removido.
  - Os resultados usam cards de capa, com o botão Adicionar sobre a capa, o estado de quem já está na lista e o chip “TMDB 7,8/10” separado da nota pessoal. A página seguinte vem por “Carregar mais”, com a paginação da fonte.
  - O cabeçalho mostra a contagem de filtros ativos e a ordem, o menu Ordenar (com Crescente e Decrescente quando a fonte aceita direção) e “Voltar para a busca”.
  - Estados: carregando, vazio com Limpar filtros, fonte sem chave, fonte que falhou com Tentar de novo, Livros sem assunto (“Escolha um assunto”), erro total, capa ausente e título longo.

| Critério | Evidência |
| --- | --- |
| Com o tipo Livros, os sliders de nota e duração não aparecem | `entertainment-search.test.tsx`, “com Livros, nota e duração somem e a descoberta espera um assunto”: ao trocar a Fonte para Livros, as seções Nota, Duração, Lançamento e Classificação somem e o painel fica sem `slider`. A descoberta não é chamada até escolher um assunto, e depois a chamada leva só `type=BOOK&genre=FANTASY`. Na API, `GoogleBooksDiscoveryTest.booksOnlyDiscoverByOneSubjectInRelevanceOrNewestOrder` fixa as capacidades sem nota e sem duração, e `CatalogDiscoveryTest` responde 400 a nota, duração, década ou classificação em Livros. |
| Os filtros sobrevivem ao recarregar, e Limpar volta ao padrão | “os filtros sobrevivem ao recarregar e Limpar filtros volta ao padrão”: a página aberta direto na URL com gênero, década, classificação, nota, duração, ordem e direção chama a API com esses filtros e marca o painel. Limpar filtros esvazia a URL e volta para a busca. `entertainment-discover.test.ts` cobre a leitura da URL (descarta valores desconhecidos e faixas fora do passo) e a escrita (só o que difere do padrão, mantendo o termo). |
| Capacidades e tradução de TMDB, IGDB e Google Books testadas com respostas gravadas | `TmdbDiscoveryTest` (URL exata com cada parâmetro, década Anterior, consulta padrão, recorte de animes contra séries, 429 chamado uma vez), `IgdbDiscoveryTest` (corpo APICalypse exato só com ids e números, popularidade, página seguinte e a janela de 4 por segundo) e `GoogleBooksDiscoveryTest` (`subject:"Science Fiction"` codificado e ordem do Google mantida). As respostas ficam em `fixtures/tmdb/discover-*.json` e `fixtures/googlebooks/discover-fantasy.json`. |
| Validação estrita e nenhum valor do cliente em URL ou APICalypse | `CatalogDiscoveryTest.aFilterTheSourceDoesNotTakeIs400BeforeAnyCall` e `rangesStepsAndPagesAreBoundedAtTheBorder` (400 antes de qualquer chamada). `EntertainmentDiscoverPostgresTest.valuesOutsideTheWhitelistsOrTheSourceAre400AndNeverReachTheSource` passa pelo HTTP, inclusive com enums inválidos. |
| Fonte sem chave ou que falhou: aviso no grupo e 503 sem laço de repetição | `aSourceWithoutKeyOrFailingIs503AndOtherTypesStillDiscover` e `CatalogDiscoveryTest.aFailingOrSlowSourceIs503CalledOnceAndNeverCached`. No cliente, “uma fonte sem chave mostra o aviso do grupo sem chamar a descoberta” e “a fonte que falhou responde 503 com Tentar de novo, sem repetir sozinha” (uma chamada até o clique). |
| Cache Caffeine por chave normalizada e posse | `theSameFiltersInAnotherOrderOrScaleShareOneCacheEntryForAnHour` (gêneros em outra ordem e `6` contra `6.0` dividem a entrada, que expira em 1 h) e `aPageCarriesOnlyTheCallersOwnEntriesAndTheSourcesRating` (duas contas dividem a página da fonte e cada uma vê só as próprias entradas). |
| Paridade pixel perfect com o protótipo | Capturas lado a lado abaixo e 28 baselines novas de Descobrir em `apps/client/e2e/visual/entertainment-search.spec.ts-snapshots/`. |

### Comparações visuais

As imagens mostram o [protótipo Prateleira](prototypes/lazer.html) à esquerda e a baseline do Playwright oficial linux/amd64 à direita, com os filtros do protótipo (Anos 2020, Fantasia, Nota TMDB de 6 a 10 e até 180 min) e os 12 primeiros filmes e séries dele, cinco já na lista. O protótipo foi capturado com o Chromium do Playwright a partir do arquivo local, com a barra do protótipo e os selos de fatia escondidos. Desktop é 1440×900 e celular é 390×844.

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Resultados | [PNG](evidence/entertainment-238/resultados-desktop-light.png) | [PNG](evidence/entertainment-238/resultados-desktop-dark.png) | [PNG](evidence/entertainment-238/resultados-mobile-light.png) | [PNG](evidence/entertainment-238/resultados-mobile-dark.png) |
| Painel aberto | [PNG](evidence/entertainment-238/painel-desktop-light.png) | [PNG](evidence/entertainment-238/painel-desktop-dark.png) | [PNG](evidence/entertainment-238/painel-mobile-light.png) | [PNG](evidence/entertainment-238/painel-mobile-dark.png) |

O protótipo não desenha os estados de Descobrir. Carregando, vazio, fonte que falhou, fonte sem chave e Livros sem assunto ficam só nas baselines (`entertainment-discover-{loading,empty,error,unavailable,subject}-*`), com os componentes de estado do Buscar.

Desvios em relação ao protótipo:

- **Fonte por tipo.** O protótipo junta “Filmes e séries”. O TMDB descobre filmes e séries em endpoints diferentes, e a paginação dos dois não se mistura. Por isso a Fonte lista Filmes, Séries, Animes, Jogos e Livros. Na comparação, a resposta sintética repete o conjunto misto do protótipo.
- **Lançamento é uma escolha só**, com “Qualquer época”, em vez de caixas de seleção. O TMDB e o IGDB aceitam um intervalo de datas por consulta.
- **Livros.** O Google Books filtra por um assunto por vez, então Gêneros vira escolha única e obrigatória, e a tela pede “Escolha um assunto” até lá. Livros não têm década, idioma, nota nem duração, e a ordem é Relevância ou Mais recentes, sem direção.
- **Jogos.** Não há “Tempo para zerar”: o tempo para zerar pertence à Fatia 4 (#240). Classificação indicativa fica só em Filmes, porque o discover de séries do TMDB não tem certificação.
- **Animes.** Os gêneros são os de séries que o TMDB tem. Romance, Esportes, Slice of life e Sobrenatural não existem lá. Ação e Aventura usam o mesmo gênero (10759), e Fantasia e Ficção científica também (10765).
- **“Aplicar filtros”.** A tarefa cita o botão, mas o protótipo aplica cada filtro na hora, como o painel da Minha lista, com Limpar filtros no rodapé e Concluir no celular. O app segue o protótipo.
- **Ordenar ↑/↓.** A tarefa pede ordenação com direção, e o protótipo não desenha o controle. O cabeçalho dos resultados ganhou o menu Ordenar da Minha lista, antes de “Voltar para a busca”. Sem direção na fonte (Livros), o menu esconde Crescente e Decrescente.
- **Nota da fonte no card.** O card do protótipo mostra só tipo e ano. A tarefa pede a nota externa separada da pessoal e com o nome da fonte, então o card ganhou o chip “TMDB 7,8/10”, o mesmo da página do item, quando a fonte tem nota.

### Baselines atualizadas

`--update-snapshots=changed` na suíte completa mudou só as 24 baselines existentes do Buscar (`entertainment-search-{results,partial,hint,loading,empty,error}-*`). O motivo é o botão Descobrir ao lado do campo, que estreita o campo. Nenhuma baseline fora do Buscar mudou. A página do item usa o novo `ExternalRatingChip` e o `PropertyChip` extraídos dela, e as baselines dela não mudaram.

### Validação local

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false` em `apps/api` com JDK 25 | 556 testes, 0 falhas, 0 erros, 5 ignorados. A primeira rodada pegou o inventário de rotas GET do `OpenInViewPostgresTest`, que passou a listar o 400 de Descobrir sem tipo. |
| `scripts/postgres-tests.sh OpenInViewPostgresTest EntertainmentDiscoverPostgresTest OpenApiContractTest ControllerContractTest CyclomaticComplexityTest` | 14 testes verdes. A primeira execução do `OpenApiContractTest` regerou o `openapi.json`, como previsto, e a segunda passou. O diff do contrato é só aditivo. |
| `npm ci`, `npm run api:types`, `npm run lint`, `npm test -- --maxWorkers=2`, `npm run build` em `apps/client` com Node 22.24.0 | Tipos regerados. Lint com 0 erros e os 20 avisos já existentes. 625 testes verdes em 78 arquivos, com 7 de Descobrir em `entertainment-search.test.tsx` e 2 em `entertainment-discover.test.ts`. Build concluído. |
| `npm run test:visual -- entertainment-search.spec.ts --update-snapshots=changed` (Playwright oficial linux/amd64) | 28 baselines novas de Descobrir e as 24 do Buscar atualizadas. |
| `npm run test:visual -- --update-snapshots=changed` (suíte completa) | 205 verdes, 14 ignorados e 1 falha fora do Lazer: `goals-roadmap` no celular claro esperou 10 s a URL perder `scale=` sob a emulação amd64. Não é comparação de imagem e nenhuma baseline dele mudou. |
| `npm run test:visual` (suíte completa, sem atualizar) | 206 cenários verdes, 14 ignorados, 0 falhas. A falha de `goals-roadmap` da rodada anterior não se repetiu. |
| `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py'` | 0 erros em 209 arquivos e testes do checker verdes. |

O [OpenAPI](../contracts/openapi.json) ganhou `GET /entertainment/discover/sources` e `GET /entertainment/discover`, com os schemas `EntertainmentDiscoverSource`, `EntertainmentDiscoverCapabilities`, `EntertainmentDiscoverGenre` e `EntertainmentDiscoverResult`. O [guia de regressão visual](../guides/visual-regression.md) passou a citar o painel e os estados de Descobrir na spec do Buscar.

**Ajustes da revisão.**

- **Última página servida.** O TMDB pagina até 500 e a API serve até a página 50. A página 50 dizia que havia outra, e a 51 respondia 400. `CatalogDiscovery` agora encerra a paginação na página 50 (`theLastPageServedHasNoNextOneEvenWhenTheSourceGoesOn`).
- **Página vazia com seguinte.** Séries e animes passam pelo recorte do anime-lists depois da resposta do TMDB, então uma página pode voltar vazia e ainda ter a seguinte. O app mostrava “Nada com estes filtros” sem saída. Agora mostra Carregar mais (“uma página vazia que ainda tem a seguinte oferece Carregar mais em vez do vazio”).

**Ajuste da revisão do PR #195.**

- **Largura do painel.** Medida no `lazer.html`: campos com 16rem (`.fpop-fields`) e seções com 13rem (`.fpop-nav`). O `HeaderFilterPanel` ganhou a opção `wide`, que só Descobrir usa: o painel expandido fica com essas larguras. A Minha lista continua com as larguras anteriores, e as baselines dela não mudaram.
- **Cabeçalho no celular.** O cabeçalho dos resultados usa o espaço de 0,75rem do protótipo (`.section-head`) entre as linhas, em vez de 0,25rem.
- **Comandos e resultados:**
  - `npm run lint`: 0 erros e os 20 avisos já existentes. `npx vitest run` com Buscar, Descobrir e Minha lista: 33 testes verdes.
  - `npm run test:visual -- entertainment-search.spec.ts entertainment-library.spec.ts --update-snapshots=changed`: 28 cenários verdes. Mudaram só 12 baselines de Descobrir: o painel no desktop (2) e, no celular, os estados com as duas linhas do cabeçalho (resultados, carregando, vazio, erro e sem assunto, 10). Nenhuma baseline da Minha lista mudou.
  - Capturas de painel e resultados refeitas.
  - Suíte visual completa sem atualizar: 206 verdes, 14 ignorados, 0 falhas.

**Lacunas.**

- Os ids de gênero e plataforma do IGDB e a certificação “L|14” com `|` como OU no TMDB seguem a documentação pública e os ids conhecidos. Eles não foram conferidos contra as APIs reais, porque não há chave neste ambiente. As respostas gravadas cobrem só a tradução.
- Não há limite de requisições por conta em Descobrir. As chamadas novas à fonte ficam limitadas pelo cache, pelas combinações de filtros, pelo teto de 50 páginas e pelos timeouts. No IGDB, o limitador de 4 por segundo vale para todas as contas.
- Uma página de séries ou animes pode vir com menos de 20 itens, por causa do recorte depois da resposta do TMDB.

## #239 — Onde assistir

Primeira tarefa do objetivo #31, “Lazer — Fatia 4”, integrada na branch `Guga2111/entertainment-enrichment-main`. O detalhe de filmes, séries e animes ganhou a seção **Onde assistir**, depois de Ciclos de consumo, com os serviços que oferecem o título no Brasil por tipo de oferta.

- **Fonte.** A porta `CatalogProvider` ganhou `watchOptions(ref)`. O adapter do TMDB chama `/movie/{id}/watch/providers` ou `/tv/{id}/watch/providers` e lê só o bloco `BR` da resposta. A documentação do TMDB ([filmes](https://developer.themoviedb.org/reference/movie-watch-providers) e [séries](https://developer.themoviedb.org/reference/tv-series-watch-providers), lidas em 22/12/2026) confirma os dados da JustWatch, a atribuição obrigatória e a ausência de deep link por serviço.
- **Rota.** `GET /entertainment/library/{entryId}/watch-providers` responde `url` e `offers` (tipo e nomes, na ordem da fonte). A rota é separada para o detalhe não esperar pela fonte. A entrada é buscada com o dono na consulta. Jogos e livros respondem 422 `WRONG_MEDIA_TYPE`, e a fonte fora do ar responde 503.
- **Cache.** Caffeine de 24 h por referência externa, inclusive para “sem oferta no Brasil”. Falhas não entram. Nada é gravado em `media_item`, e a tarefa não tem migração.
- **Link.** O `CatalogSanitizer` só aceita `https://www.themoviedb.org`. Sem link válido, os serviços aparecem sem link, e nenhuma URL é montada pelo Oriens. Os nomes viram texto puro, com até 200 caracteres e 20 por tipo.
- **Tela.** O chip `ServiceChip` usa a marca do `ServiceLogo` ou o marcador neutro do protótipo. `streamingServices.ts` liga os nomes do TMDB às marcas existentes. Nenhum logo vem de outro host.
- **Atribuição.** “Disponibilidade no Brasil pela JustWatch.” fica no bloco, e “Onde assistir: JustWatch” entrou no rodapé de todas as telas do Lazer.

Decisões:

- **Grátis e com anúncios entram**, cada um na sua linha (“Grátis” e “Com anúncios”), nunca como assinatura. Sem eles, um título disponível só de graça pareceria indisponível no Brasil. A ordem é Assinatura, Grátis, Com anúncios, Aluguel e Compra.
- **Animes usam a série do TMDB.** O recorte leva ao id da série pelo `AnimeSlices`. O TMDB tem um endpoint por temporada, mas um recorte pode ser só parte de uma temporada do TMDB, como a 2ª de Frieren, e o link devolvido é o da série nos dois casos.
- **Chips e “Ver no TMDB”.** O chip inteiro é o link para a página do TMDB, sem mudar o visual em repouso. O nome lido é “Netflix: ver no TMDB (abre em nova aba)”. O link “Ver no TMDB” do protótipo continua no texto.
- **Carregando não mostra nada.** Um esqueleto com o título apareceria e sumiria nos títulos sem oferta, contra o critério de não mostrar o bloco. A seção é a última da coluna e aparece quando a resposta chega.
- **Falha da fonte.** O bloco mostra “Não foi possível consultar a disponibilidade no Brasil pela JustWatch.” e “Tentar de novo”. O resto do detalhe continua funcionando.

| Critério | Evidência |
| --- | --- |
| Um título sem provedores no BR não mostra o bloco | `entertainment-item.test.tsx`, “o bloco não aparece carregando nem quando o título não tem oferta no Brasil”, e a spec visual “onde assistir…”, que confere a seção ausente. No adapter, `aSeriesWithoutBrazilOrUnknownToTmdbHasNoWatchOptions` cobre ofertas só em outros países e o 404 do TMDB. |
| A atribuição à JustWatch aparece sempre que o bloco aparece | Os testes “lista cada tipo de oferta…”, “sem página segura do TMDB…” e “a falha da fonte fica no bloco…” conferem o texto nos três estados em que o bloco existe. |
| Entrada de outro usuário responde 404 | `EntertainmentLibraryPostgresTest.anotherAccountGets404OnEveryRouteAndTheOwnersDataStaysIntact`, com a rota nova para uma série e um filme de outra conta. |
| Cache de 24 h, sem falhas | `WhereToWatchTest` (expira em 24 h; a falha é chamada uma vez e não fica no cache) e `whereToWatchListsTheOffersOfTheSourceAndCachesThemAlsoWhenThereAreNone`. |
| Link só `https` e de host validado | `CatalogSanitizerTest.watchOptionsKeepOnlyTheTmdbPageAndPlainBoundedNames`. |
| Paridade pixel perfect com o protótipo | Medidas e capturas abaixo. |

### Comparações visuais

O [protótipo Prateleira](prototypes/lazer.html) está à esquerda e o app à direita, os dois no Chromium do Playwright oficial linux/amd64, com a barra do protótipo e os selos de fatia escondidos. Para comparar os mesmos textos, o protótipo recebeu na captura os nomes que o TMDB dá aos serviços (“HBO Max”, “Amazon Prime Video”, “Google Play Movies” e “Apple TV Plus”). O arquivo versionado não mudou.

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Filme (Duna: Parte Dois) | [PNG](evidence/entertainment-239/duna-desktop-light.png) | [PNG](evidence/entertainment-239/duna-desktop-dark.png) | [PNG](evidence/entertainment-239/duna-mobile-light.png) | [PNG](evidence/entertainment-239/duna-mobile-dark.png) |
| Série (Ruptura) | [PNG](evidence/entertainment-239/ruptura-desktop-light.png) | [PNG](evidence/entertainment-239/ruptura-desktop-dark.png) | [PNG](evidence/entertainment-239/ruptura-mobile-light.png) | [PNG](evidence/entertainment-239/ruptura-mobile-dark.png) |

- **Desktop.** Na seção recortada, de 1 a 6 pixels passam de 5/255 de diferença, com máximo de 13/255.
- **Celular.** Posição, tamanho, fonte, cor, borda e raio do título, dos chips, das marcas e do link são iguais em Duna. A comparação de pixels não serve de prova ali: a seção cai em outra posição vertical, com 1 px de deslocamento, e o antialiasing do texto muda.

Desvios em relação ao protótipo:

- Os serviços aparecem com o nome que a fonte dá, como “Amazon Prime Video” no lugar de “Prime Video”.
- As linhas Grátis, Com anúncios e Compra não estão desenhadas no protótipo e seguem o mesmo estilo.
- O chip ganhou hover e foco visível, porque agora é um link.
- Um nome mais longo que a coluna termina em reticências. O protótipo não trata esse caso.
- As outras diferenças nas capturas já existiam (tabela de ciclos com Duração, anotações anteriores) ou são da #242 (Franquia e trailers).

### Baselines alteradas

São 16 baselines novas e 142 alteradas, todas do Lazer.

- **Novas (16).** `entertainment-item-watch`, `-watch-focus`, `-watch-crowded` e `-watch-error`, nos quatro projetos.
- **Bloco novo na página do item (10).** `item-7` no desktop, `item-cycles` e `item-rewatch-cycles` nos quatro projetos. As oito de ciclos também mudaram porque o teste passou a rolar só o conteúdo da página (ajuste da revisão, abaixo).
- **Só o crédito no rodapé (132).** Coleções, Descobrir, Buscar, Histórico, Lançamentos, Resumo, Minha lista vazia ou com erro, e o item carregando ou não encontrado. A diferença fica na linha “Onde assistir: JustWatch”. Cinco delas também trazem até 68 pixels de ruído de renderização, abaixo do limiar da suíte.

### Validação local

- `./mvnw` com a suíte completa da API, sem `McpP2`, `McpP3` e `McpP4` (JDK 25): 565 testes, 0 falhas, 5 ignorados. Uma rodada anterior falhou em `everySchemaNameBelongsToOneJavaType`, porque o enum novo estava sem nome de schema. O nome foi declarado.
- `scripts/postgres-tests.sh EntertainmentLibraryPostgresTest OpenApiContractTest ControllerContractTest OpenInViewPostgresTest CyclomaticComplexityTest`: 33 testes verdes. O `openapi.json` mudou só por adição (56 linhas), e os tipos vieram de `npm run api:types`.
- `npm run lint`: 0 erros e 20 avisos. `npm test`: 630 testes verdes em 78 arquivos. `npm run build`: concluído.
- `python3 -B scripts/check-docs-links.py`: 0 erros. `test_check_docs_links.py`: 8 testes verdes.
- `npm run test:visual` completo no contêiner do guia, sem atualizar baselines: 208 verdes, 14 ignorados e **2 falhas**, nenhuma em tela do Lazer (abaixo).

### Lacunas

- **`goals-roadmap.spec.ts:437` falha de forma intermitente.** A URL mantém `scale=quarter`. O mesmo erro aconteceu na base `fc4e5bb`, em três dos quatro projetos.
- **`project-board.spec.ts:108` falha de forma intermitente nas rodadas longas.** O filtro perde uma mudança de URL e o teste estoura o tempo. Isolado, com seis repetições em dois projetos, passou 12 de 12 aqui e 12 de 12 na base. A falha não foi reproduzida na base, então a causa segue sem confirmação. Este diff não altera o quadro nem os filtros.
- **API real do TMDB.** Não há chave neste ambiente. Os blocos de assinatura do BR nas fixtures vêm dos exemplos da documentação. Aluguel, compra, grátis e anúncios de `movie-550` e o bloco US de `tv-209867` foram completados à mão.
- **Nomes dos serviços.** O mapa cobre os nomes conhecidos das marcas que o app já tem. Um nome novo ou diferente cai no marcador neutro.
- **Disponibilidade por temporada.** O bloco mostra a oferta da série inteira, que pode não valer para uma temporada específica.
- **CI.** Os checks não rodam em PRs para a branch de integração.

### Ajuste da revisão do PR #199

- **Achado.** Com o bloco novo, a página ficou mais alta, e o `scrollIntoView` do teste “ciclos de consumo” passou a rolar também os ancestrais da moldura. Nas baselines `item-cycles` e `item-rewatch-cycles` do desktop, a barra do topo e o cabeçalho saíram da captura e sobrou uma faixa vazia embaixo. No celular, a mesma faixa já existia na base. O defeito era só do teste.
- **Correção.** A função local `scrollContentTo` rola só o `[data-page-content]`. Os testes “ciclos de consumo” e “onde assistir” usam a mesma função.
- **Baselines.** Só as 8 de `item-cycles` e `item-rewatch-cycles` foram regeradas. Cada uma foi aberta: a moldura aparece inteira, sem faixa vazia, com a seção Ciclos de consumo na captura.
- **Validação.** `entertainment-item.spec.ts`, sem atualizar baselines, nos quatro projetos: 32 testes verdes. O resto da suíte visual não foi repetido, porque o ajuste só toca essa spec.

## #240 — Jogos: lojas, plataformas e tempo para zerar

O detalhe de jogos ganhou a seção **Lojas e tempo para zerar**, depois de Ciclos de consumo, com os dados do IGDB gravados no snapshot do item. Os outros tipos não mudaram.

- **Fonte.** A documentação do IGDB ([external games](https://api-docs.igdb.com/#external-game), [website](https://api-docs.igdb.com/#website) e [game time to beat](https://api-docs.igdb.com/#game-time-to-beat)) foi lida em 22/12/2026. O campo `category` está obsoleto em `external_games` (hoje `external_game_source`) e em `websites` (hoje `type`), e os dois novos apontam para tabelas cujos ids e nomes a documentação não lista.
- **Lojas.** O adapter pede `external_games.url` e `websites.url` na mesma consulta do jogo. A loja sai do host e do caminho da URL, em `GameStore`, sem depender de `category` nem dos ids das tabelas de tipo. O `CatalogSanitizer` usa essa mesma regra, confere o resto da URL (`https`, sem credenciais e sem porta própria) e guarda a primeira página válida de cada loja, com `external_games` antes de `websites`.
- **Tempo para zerar.** Uma segunda chamada lê `game_time_to_beats`. As duas passam pelo limitador do adapter. Os segundos viram minutos.
- **Snapshot.** A migração `V26` acrescenta `main_story_minutes`, `completion_minutes` e `stores` a `media_item`. Os itens já salvos recebem os dados no refresh normal do detalhe (mais de 7 dias) ou ao serem resolvidos de novo.
- **Contrato.** `MediaItemView` ganhou `stores` e `timeToBeat`. Não há rota nova.

| Campo do IGDB | Uso |
| --- | --- |
| `hastily`: média até os créditos, sem tempo relevante em extras | “30 h **na história**” |
| `completely`: média até 100% | “95 h **para 100%**” |
| `normally`: média com alguns extras | não é lido, porque nenhum dos dois rótulos o descreve |

Decisões:

- **Valor parcial.** Aparece só a parte que existe, como “95 h para 100%”. Um campo ausente nunca é preenchido com outro. Zero, negativo ou menos de 30 segundos conta como ausente.
- **Arredondamento.** Horas inteiras a partir de 2 h, porque o valor é uma média. Abaixo disso, “1 h 30 min” ou “45 min”.
- **Falha da chamada extra.** O detalhe é gravado com as lojas, e o tempo salvo antes fica como está. O item incompleto não entra no cache de 24 h, então a próxima resolução consulta a fonte de novo.
- **Lojas aceitas.** Steam, Epic Games Store, GOG, PlayStation Store, Xbox, Microsoft Store, Nintendo eShop, App Store, Google Play e Meta Quest, cada uma só nas páginas da tabela [Páginas aceitas por loja](#páginas-aceitas-por-loja). URL em `http` é recusada, sem ser convertida para `https`.
- **Só referência.** O tempo não vira percentual, barra nem duração no Escolher. A barra e o “x de ~30 h” que o protótipo desenha no Resumo (`contCard` e `contCardV2`) não foram feitos, porque a spec proíbe.
- **Linha compartilhada.** O rótulo com chips saiu de `WhereToWatch.tsx` para `LabeledRow.tsx`, usado pelas duas seções.

| Critério | Evidência |
| --- | --- |
| Um jogo sem time-to-beat esconde a linha, e as horas continuam sem percentual | `entertainment-item.test.tsx`, “sem tempo estimado a linha some e as lojas ficam” e “lista as lojas…”, que confere a ausência de barra e de percentual. Na API, `aGamesStoresAndTimeToBeatArriveInARefresh…` confere `percent` e `runtimeMinutes` nulos. |
| Sem nenhum dado, a seção some | “sem nenhum dado, e nos outros tipos, a seção não aparece” e a spec visual “lojas e tempo para zerar…”. |
| Links só do IGDB, todos `https`, com host recusado, página institucional recusada e `http` | `CatalogSanitizerTest.keepsOneHttpsPagePerStoreOnlyOnThatStoresHosts`, `CatalogSanitizerTest.aSharedHostIsTheStoreOnlyOnItsProductPagesAndAnotherPageDoesNotHideOne` e `IgdbCatalogProviderTest.detailsBringTheStorePagesOfIgdbAndTheTimeToBeatInMinutes`. |
| Itens salvos recebem os dados, e a falha da chamada extra não apaga nada | `EntertainmentLibraryPostgresTest.aGamesStoresAndTimeToBeatArriveInARefreshAndAnUnknownTimeKeepsTheSavedOne` e `IgdbCatalogProviderTest.aFailedTimeToBeatIsUnknownAndKeepsTheRestOfTheDetails`. |
| Paridade pixel perfect com o protótipo | Medidas e capturas abaixo. |

### Páginas aceitas por loja

O IGDB lista o site oficial do jogo em `websites`, e alguns hosts servem a loja e também páginas institucionais. Neles só vale o caminho de produto, com o idioma opcional. Na dúvida, a página é recusada: loja ausente é melhor que loja errada.

| Loja | Só pelo host | Host compartilhado e caminho exigido |
| --- | --- | --- |
| Steam | `store.steampowered.com` | |
| Epic Games Store | `store.epicgames.com` | `www.epicgames.com/store/{idioma}/p/{slug}` ou `/product/{slug}` |
| GOG | | `www.gog.com` e `gog.com`: `/{idioma}/game/{slug}` |
| PlayStation Store | `store.playstation.com` | |
| Xbox | | `www.xbox.com/{idioma}/games/store/{slug}/{id}` |
| Microsoft Store | `apps.microsoft.com` | `www.microsoft.com/{idioma}`: `/p/{slug}/{id}`, `/store/p/{slug}/{id}`, `/store/apps/{id}` ou `/store/productId/{id}` |
| Nintendo eShop | | `www.nintendo.com/{idioma}/store/products/{slug}` |
| App Store | `apps.apple.com`, `itunes.apple.com` | |
| Google Play | | `play.google.com/store/apps/details` |
| Meta Quest | | `www.meta.com/{idioma}/experiences/{id}` ou `/{slug}/{id}`; `www.oculus.com/{idioma}/experiences/quest/{id}` |

Os formatos foram conferidos em 22/12/2026:

- **Respostas dos sites.** Páginas da [Nintendo](https://www.nintendo.com/us/store/products/hades-ii-switch/), do [Xbox](https://www.xbox.com/en-us/games/store/hades/9p8dl6w0jbb8), do [GOG](https://www.gog.com/en/game/the_witcher_3_wild_hunt_game_of_the_year_edition) e do Google Play responderam 200 no próprio endereço. Os quatro formatos de `www.microsoft.com` redirecionam para o mesmo produto na loja.
- **Google Play.** O formato está na [documentação do Android](https://developer.android.com/distribute/marketing-tools/linking-to-google-play). `/store/apps/dev`, a página do estúdio, fica de fora.
- **Microsoft Store.** `apps.microsoft.com/detail/{id}` é o formato atual da [documentação da Microsoft](https://learn.microsoft.com/en-us/windows/apps/publish/link-to-your-app).
- **Epic.** O site recusa clientes automáticos (403). A [cópia do Internet Archive de 11/11/2026](https://web.archive.org/web/20261111030948/https://www.epicgames.com/store/en-US/p/hades) mostra o redirecionamento 301 de `www.epicgames.com/store/en-US/p/hades` para `store.epicgames.com/en-US/p/hades`.
- **Meta.** O site também recusa clientes automáticos (400). O formato vem das páginas indexadas na busca, como a de [Beat Saber](https://www.meta.com/experiences/beat-saber/2448060205267927/), e do redirecionamento de `www.oculus.com/experiences/quest/{id}` para `www.meta.com/experiences/{id}`. Seções, listas e páginas do Rift ficam de fora.
- **Host retirado.** `marketplace.xbox.com` saiu da lista, porque hoje redireciona para o catálogo geral do Xbox.

### Comparações visuais

O [protótipo Prateleira](prototypes/lazer.html) está à esquerda e o app à direita, com Hades II, os dois no Chromium do Playwright oficial linux/amd64. A barra do protótipo e os selos de fatia foram escondidos na captura.

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Jogo (Hades II) | [PNG](evidence/entertainment-240/hades-desktop-light.png) | [PNG](evidence/entertainment-240/hades-desktop-dark.png) | [PNG](evidence/entertainment-240/hades-mobile-light.png) | [PNG](evidence/entertainment-240/hades-mobile-dark.png) |

- **Desktop.** A seção tem 674×164 px nos dois lados. Só 5 pixels no claro e 6 no escuro passam de 5/255 de diferença, com máximo de 8/255.
- **Celular.** A seção tem 358×224 px nos dois lados, e posição e tamanho de título, rótulos, chips, marcas e textos são iguais. A comparação de pixels não serve de prova ali: no protótipo a seção cai em posição vertical fracionária, e o antialiasing do texto muda.
- **Correção durante a medição.** O valor de “Para zerar” saía com 16 px, e o protótipo usa 14 px.

Desvios em relação ao protótipo:

- A barra e o “x de ~30 h” do Resumo não foram feitos, por decisão da spec.
- Xbox, Microsoft Store, App Store e Meta Quest usam o marcador neutro, porque o app não tem essas marcas.
- O chip de loja ganhou hover e foco visível, porque é um link.
- Um nome de plataforma mais longo que a coluna termina em reticências. O `PropertyChip` não limitava a largura e cortava o texto na borda.
- As plataformas aparecem com o nome do IGDB, como “PC (Microsoft Windows)”.

### Baselines

São 12 baselines novas (`entertainment-item-stores`, `-stores-focus` e `-stores-crowded`, nos quatro projetos). Nenhuma existente mudou: em `item-4` a seção fica abaixo da primeira tela.

### Validação local

- API (JDK 25), sem `McpP2`, `McpP3` e `McpP4`, em duas partes paralelas que somam a suíte: 252 testes do Lazer e 318 dos demais, 570 no total, 0 falhas, 5 ignorados.
- `scripts/postgres-tests.sh EntertainmentLibraryPostgresTest EntertainmentCatalogPostgresTest OpenApiContractTest ControllerContractTest OpenInViewPostgresTest CyclomaticComplexityTest`: 41 testes verdes. O `openapi.json` mudou só por adição (34 linhas), e os tipos vieram de `npm run api:types`.
- Depois da regra por caminho, só na API: `CatalogSanitizerTest`, `IgdbCatalogProviderTest`, `EntertainmentLibraryPostgresTest`, `EntertainmentCatalogPostgresTest`, `OpenApiContractTest` e `CyclomaticComplexityTest`, 76 testes verdes. O contrato e as baselines não mudaram. A suíte completa acima e a regressão visual são anteriores a esse ajuste.
- `npm run lint`: 0 erros e 20 avisos. `npm run build`: concluído. `npm test` com Node 22: 634 testes verdes em 78 arquivos. Com o Node 26 desta máquina, 23 testes de `auth-session` e `habits-page` falham por causa do `localStorage` global do Node.
- `python3 -B scripts/check-docs-links.py`: 0 erros. `test_check_docs_links.py`: 8 testes verdes.
- Regressão visual completa no contêiner do guia, um contêiner por projeto, antes das baselines novas e dos dois ajustes de estilo acima: 208 verdes, 14 ignorados e 6 falhas. Quatro eram o teste novo, ainda sem baseline. As outras duas estão nas lacunas.
- Todas as specs do Lazer no código final, sem atualizar baselines: 119 verdes e 1 falha, descrita nas lacunas.

### Lacunas

- **Três falhas visuais intermitentes**, todas com os quatro contêineres rodando ao mesmo tempo, em arquivos que este diff não toca. Nenhuma foi reproduzida na base, então a causa segue sem confirmação:
  - `entertainment-history.spec.ts:29`, desktop claro: 15.621 pixels diferentes em `history-filtered`. Tinha passado na rodada completa e passou 4 de 4 isolada.
  - `task-description.spec.ts:124`, desktop claro: passou 2 de 2 em seguida.
  - `project-board.spec.ts:73`, celular claro: passou 2 de 2 em seguida.
- **API real do IGDB.** Não foi consultada, por falta de chave neste ambiente. As lojas e os tempos das fixtures foram escritos à mão a partir dos campos documentados.
- **Tempo ausente por até 7 dias.** Se a chamada extra falhar, o snapshot é gravado sem o tempo novo e só volta a ser consultado no próximo refresh ou quando o item for resolvido de novo.
- **Lojas que podem faltar.** Uma página em formato fora da tabela é recusada, mesmo que seja de loja. É o caso de `www.nintendo.com/sg/games/detail.html?id=…`, do formato antigo `/games/detail/…` e de slugs com caracteres codificados.
- **Meta Quest.** O endereço em `www.meta.com/experiences/` não diz o aparelho. Um app só de Rift nesse formato apareceria como Meta Quest.
- **itch.io fica de fora.** Cada estúdio usa um subdomínio próprio, e a lista só aceita hosts exatos.
- **CI.** Os checks não rodam em PRs para a branch de integração.

## #241 — Livros: onde comprar, acesso e citações

A página de um livro ganhou as seções **Onde comprar** e **Citações e trechos**. Os outros tipos não mudaram.

- **Fonte.** A documentação do Google Books ([volumes](https://developers.google.com/books/docs/v1/reference/volumes) e [uso da API](https://developers.google.com/books/docs/v1/using)) foi lida em 22/12/2026.
- **Venda.** O adapter lê `saleInfo.saleability` e `saleInfo.buyLink`. O link só é guardado quando o livro está à venda, em pré-venda ou é grátis, e quando a URL é a página do livro em `play.google.com/store/books/details`. O banco repete a regra em `ck_media_item_buy_url`.
- **Acesso digital.** `accessInfo` informa se há amostra ou o livro inteiro, a página do leitor (`play.google.com/books/reader`) e os formatos EPUB e PDF.
- **Página da fonte.** “Ver no Google Books” usa `canonicalVolumeLink`, depois `infoLink`, se for de `books.google.com` e do mesmo volume. Senão, usa o endereço montado com o id, como antes. “powered by Google” fica na seção.
- **`http` e `https`.** O Google Books pode devolver os próprios endereços em `http`, como faz nas capas. O adapter troca para `https` os links de compra, do leitor e da página da fonte, e só depois confere host, caminho e volume. O `CatalogSanitizer` continua recusando `http`.
- **País.** O adapter pede o Brasil, com `country=BR`. A documentação diz que a disponibilidade depende do IP do servidor, e o efeito desse parâmetro na resposta de venda não foi observado na API real.
- **Snapshot.** A migração `V27` acrescenta `saleability`, `buy_url`, `viewability`, `reader_url` e `ebook_formats` a `media_item`. Os livros já salvos recebem os dados no refresh do detalhe.
- **Citações.** A tabela `cycle_quote`, também da `V27`, guarda texto puro de até 2.000 caracteres, página opcional (1 a 100.000) e data, por ciclo e por conta.

| Rota em `/entertainment/library/{entryId}` | Uso |
| --- | --- |
| `GET /quotes` | Lista paginada de todos os ciclos, do mais recente ao mais antigo |
| `POST /cycles/{cycleId}/quotes` | Cria, com `Idempotency-Key` |
| `PUT` e `DELETE /quotes/{quoteId}` | Edita e exclui, com `If-Match` (409 se a versão mudou) |

Decisões:

- **Criar, editar e excluir.** O protótipo só desenha a leitura. O botão “Adicionar citação”, o menu “Ações da citação”, os diálogos e os avisos reusam os componentes do Lazer: `DraftDialog`, que pergunta antes de perder o rascunho, `ConfirmDialog` e o toast.
- **Nada some sem aviso.** A confirmação de descarte diz quantas citações serão apagadas, na lista de ciclos e no aviso de ciclo novo. O Desfazer de Reler não descarta um ciclo que já tem citações. Remover o livro da lista também avisa.
- **Citação criada em outra aba.** Criar uma citação muda a versão da entrada. Um descarte ou uma remoção pedidos numa tela antiga recebem 409. O “Tentar de novo” do descarte não aparece se surgirem mais citações do que as avisadas.
- **Editar e excluir não mudam a versão da entrada**, porque não aumentam o que o descarte apaga.
- **Livro que não está à venda.** A seção vira “No Google Books”, com a linha “Consultar”, para não chamar outra página de compra.
- **Dado pessoal.** O texto é sempre renderizado como texto e não vai para log. O [inventário](../data-inventory.md) registra a tabela e a cópia do texto no recibo de idempotência, por 24 h.

| Critério | Evidência |
| --- | --- |
| `NOT_FOR_SALE` não mostra link de compra | `GoogleBooksCatalogProviderTest`, `CatalogSanitizerTest.aBookIsBoughtAndReadOnlyOnItsGooglePlayPages`, `EntertainmentLibraryPostgresTest.aBooksOfferArrivesInARefreshAndLeavesWithTheSale`, `entertainment-books.test.tsx` e a baseline `entertainment-item-book-unsold`. |
| Link em `http` da própria fonte vira `https`, e outro host ou outro volume continua recusado | `GoogleBooksCatalogProviderTest.googlesPlainHttpLinksMoveToHttpsAndStillNeedTheRightHostAndVolume`, que falhava antes da correção. |
| Citação de outra conta responde 404 em todas as rotas | `EntertainmentQuotesPostgresTest`, com duas contas nas quatro rotas. |
| Idempotência, versão e limites | `EntertainmentQuotesPostgresTest`: repetição da chave, 409, 428, texto vazio, longo ou com caractere nulo, página e data inválidas. |
| Descartar o ciclo apaga só as citações dele, e excluir a conta apaga todas | `EntertainmentQuotesPostgresTest`. No cliente, `entertainment-books.test.tsx` confere o aviso e que cancelar não chama a API. |
| Contagem sem N+1 | `LibraryViews.quoted` conta as citações da página inteira em uma consulta. |
| Paridade pixel perfect com o protótipo | Medidas e capturas abaixo. |

### Comparações visuais de livros

O [protótipo Prateleira](prototypes/lazer.html) está à esquerda e o app à direita, com Torto Arado, os dois no Chromium do Playwright oficial linux/amd64. A barra do protótipo e os selos de fatia foram escondidos na captura.

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Livro (Torto Arado) | [PNG](evidence/entertainment-241/torto-desktop-light.png) | [PNG](evidence/entertainment-241/torto-desktop-dark.png) | [PNG](evidence/entertainment-241/torto-mobile-light.png) | [PNG](evidence/entertainment-241/torto-mobile-dark.png) |

- **Onde comprar, desktop.** 674×96 px nos dois lados. Só 31 canais de cor no claro e 24 no escuro passam de 5/255 de diferença, com máximo de 11/255.
- **Onde comprar, celular.** 358×154 px nos dois lados, com posição e tamanho iguais em título, rótulo, botões e texto. A comparação de pixels não serve de prova ali, porque a seção cai em posição vertical fracionária.
- **Citações.** Borda, recuo, fonte e espaço entre citações seguem o CSS do protótipo (2 px, 16 px, 14/20 px e 12 px).
- **Correções durante a medição.** O texto da citação saía com 16 px, e a marca do Google Play com 16 px em vez de 14 px.

Desvios em relação ao protótipo:

- Cada citação tem uma linha com página, data e, quando há mais de um ciclo, o número do ciclo, além do menu de ações. A seção termina com “Adicionar citação”.
- O itálico pedido no CSS aparece no app. Na captura do protótipo o texto sai reto.
- As linhas “Ler” e “Formatos” não estão no protótipo e só aparecem quando a fonte informa.
- “Comprar” vira “Grátis” ou “Pré-venda” conforme a fonte.

### Baselines de livros

- **32 novas**, oito telas nos quatro projetos: `entertainment-item-book`, `-buy-focus`, `-buy-reader`, `-book-unsold`, `-quote-form`, `-quotes-long`, `-quotes-error` e `-discard-quotes`. Todas foram abertas e conferidas.
- **2 alteradas**, `entertainment-item-6` no desktop claro e no escuro. O título “Onde comprar” passou a aparecer no pé da primeira tela, e o resto da imagem é igual (512 pixels de diferença no claro, todos no título).

### Validação local de livros

- API (JDK 25), suíte completa sem `McpP2`, `McpP3` e `McpP4`: 602 testes, 0 falhas, 5 ignorados, em duas partes paralelas (284 do Lazer e 318 dos demais), no código final.
- `scripts/postgres-tests.sh EntertainmentQuotesPostgresTest EntertainmentLibraryPostgresTest EntertainmentCyclesPostgresTest OpenApiContractTest ControllerContractTest OpenInViewPostgresTest CyclomaticComplexityTest`: 55 testes verdes. O `openapi.json` mudou só por adição.
- Depois da troca de `http` por `https`, só na API: `scripts/postgres-tests.sh GoogleBooksCatalogProviderTest CatalogSanitizerTest EntertainmentLibraryPostgresTest EntertainmentQuotesPostgresTest OpenApiContractTest`, 75 testes verdes. As 55 provas acima, o cliente e a regressão visual são anteriores a esse ajuste, que não muda o cliente nem o contrato.
- `npm run lint`: 0 erros e 20 avisos. `npm run build`: concluído.
- `npm test` com Node 22: 648 testes verdes em 79 arquivos. Uma rodada anterior, ao mesmo tempo que o build e os testes de PostgreSQL, teve 4 falhas em `explore`, `goals-roadmap`, `goals-summary` e `task-row-properties`, três delas por tempo esgotado em 5 s. Sozinha, a suíte passou inteira.
- Regressão visual completa no contêiner do guia, com os quatro projetos em sequência e sem atualizar baselines: 218 verdes, 14 ignorados e 0 falhas. Nenhum dos testes intermitentes conhecidos falhou.
- `python3 -B scripts/check-docs-links.py`: 0 erros. `test_check_docs_links.py`: 8 testes verdes.

### Lacunas de livros

- **API real do Google Books.** As três consultas sem chave responderam 429, por cota. As fixtures de venda e de acesso foram escritas à mão a partir dos campos documentados, e nenhuma resposta real com `country=BR` foi observada.
- **`http` ou `https`.** Não se sabe em qual dos dois a API real devolve `buyLink`, `webReaderLink`, `canonicalVolumeLink` e `infoLink`. O app aceita os dois e guarda sempre `https`.
- **Formato do link de compra.** O exemplo da documentação traz `buyLink` em `books.google.com`. Só a página da loja no Google Play é aceita, então um livro com o outro formato fica sem o botão de compra.
- **Exclusão de conta.** O teste limpa `creation_receipts` antes e prova só o `ON DELETE CASCADE` da `V27`. A exclusão completa ainda esbarra em outras tabelas, dívida já registrada no inventário.
- **Ciclo só com anotações.** Já era descartado sem confirmação antes desta tarefa, e continua assim.
- **CI.** Os checks não rodam em PRs para a branch de integração.

## #242 — Filmes, séries e animes: franquia, obras relacionadas e trailers

A página de um filme, série ou anime ganhou a seção **Franquia e trailers**. Jogos e livros não mudaram.

- **Rota.** `GET /entertainment/library/{entryId}/related`, só de leitura. Responde 404 para entrada de outra conta, 422 `WRONG_MEDIA_TYPE` para jogo e livro e 503 `TEMPORARILY_UNAVAILABLE` quando a fonte falha.
- **Filme.** `belongs_to_collection` leva à coleção do TMDB. As partes vêm em ordem de lançamento, com as sem data no fim, e a obra atual aparece como “Você está aqui”.
- **Anime.** Temporada japonesa anterior e próxima, pelo recorte do anime-lists, e depois os filmes do anime.
- **Série.** Até quatro recomendações do TMDB. Uma série recortada aparece como a primeira temporada japonesa dela, nunca como série. Um anime sem recorte (One Piece) também mostra os filmes.
- **Trailers.** Só vídeos `Trailer` e `Teaser` do YouTube, em português, inglês ou no idioma original, até seis, com os em português primeiro. O link é sempre `https://www.youtube.com/watch?v=` mais um id de 11 caracteres validado no adapter e no `CatalogSanitizer`. Abre em nova aba, sem player embutido.
- **Cache.** 24 h por referência externa, só com dados públicos. O estado da biblioteca é lido por conta, em lote, a cada resposta. Falha não entra no cache e não é repetida.

### Por que a migração V28

No arquivo real do anime-lists, as entradas com `themoviedb_id.movie` não trazem a série do TMDB. O único vínculo é o `tvdb_id` que o filme e a série compartilham, e o banco não guardava esse campo nem o arquivo. Das 1.395 entradas de filme, 243 se ligam a 130 séries.

A `V28` cria `anime_series_movie` (série, filme e data), sem dono e só aditiva. O job semanal grava a tabela na mesma transação de `anime_season_slice`. A carga da inicialização também roda quando só essa tabela está vazia, então os filmes chegam logo depois do deploy. Nenhum vínculo é deduzido pelo título.

### Decisões

- **Obra fora da lista.** Segue Buscar, Descobrir e Lançamentos: o título não é link e o botão “Adicionar à lista” usa o mesmo fluxo, com `Idempotency-Key`. Depois de adicionar, o título abre a página da obra. O protótipo desenha o link também nesse caso, mas não existe página para um item fora da biblioteca.
- **Temporadas de uma série.** Não viram cartões. A mesma página já tem o seletor de temporadas com o progresso de cada uma, e uma temporada não é um item que se possa abrir ou adicionar. **Ponto para o revisor confirmar**, porque o escopo cita “as temporadas”.
- **Coleção só com o próprio filme.** O bloco Franquia não aparece.
- **Filme de anime.** Mostra a coleção do TMDB, quando há, e não a série de origem.

| Critério | Evidência |
| --- | --- |
| Frieren T2 mostra a T1 como anterior | `TmdbRelatedTest.frierenSecondSeasonHasTheFirstAsThePreviousOne` |
| Filme sem coleção não mostra a franquia | `TmdbRelatedTest.aMovieWithoutACollectionOrAloneInItHasNoFranchise` e `entertainment-item.test.tsx` |
| Sem trailer, o bloco some; sem nada, a seção some | `entertainment-item.test.tsx` e o último passo do teste visual “franquia e trailers” |
| Entrada de outra conta responde 404 | `EntertainmentLibraryPostgresTest`, com duas contas |
| O estado de uma conta não aparece na outra, com cache compartilhado e consultas constantes | `EntertainmentLibraryPostgresTest.relatedWorksCarryOnlyTheCallersOwnEntriesOverASharedCacheInConstantQueries` |
| `http` e valor desconhecido na fonte | `TmdbRelatedTest` (capa e id de vídeo em `http`, site, tipo e idioma desconhecidos) e `CatalogSanitizerTest` |
| Ordem japonesa, filmes do anime e recomendações | `TmdbRelatedTest`, `AnimeListsSliceSourceTest`, `AnimeListsSyncPostgresTest` |
| Cache de 24 h, uma chamada por falha | `RelatedWorksTest` |
| Paridade com o protótipo | Medidas e capturas abaixo |

### Comparações visuais da franquia

O [protótipo Prateleira](prototypes/lazer.html) está à esquerda e o app à direita, os dois no Chromium do Playwright oficial linux/amd64, com os selos de fatia escondidos. Em Ruptura, a captura do protótipo ficou com as duas primeiras obras, as mesmas da fixture.

| Tela | Desktop claro | Desktop escuro | Celular claro | Celular escuro |
| --- | --- | --- | --- | --- |
| Filme (Duna: Parte Dois) | [PNG](evidence/entertainment-242/duna-desktop-light.png) | [PNG](evidence/entertainment-242/duna-desktop-dark.png) | [PNG](evidence/entertainment-242/duna-mobile-light.png) | [PNG](evidence/entertainment-242/duna-mobile-dark.png) |
| Série (Ruptura) | [PNG](evidence/entertainment-242/ruptura-desktop-light.png) | [PNG](evidence/entertainment-242/ruptura-desktop-dark.png) | [PNG](evidence/entertainment-242/ruptura-mobile-light.png) | [PNG](evidence/entertainment-242/ruptura-mobile-dark.png) |

- **Medidas.** Cartões, textos, botões e trailers têm a mesma posição e o mesmo tamanho nos dois lados.
- **Desktop.** Fora das capas e dos banners, 84 de 344.414 pixels passam de 5/255 em Duna e 4 de 264.208 em Ruptura. Em Duna, a sobra é a cor do ícone de adicionar.
- **Celular.** A comparação de pixels não serve de prova: a seção cai 1 px abaixo no app e o antialiasing muda. A conferência ali é pelas medidas.
- **Correções durante a medição.** As linhas de texto tinham 18 e 21 px em vez de 20 px, a linha de estado era 7 px mais baixa e a capa não acompanhava a altura do cartão.

Desvios em relação ao protótipo:

- O título de uma obra fora da lista não é link (decisão acima).
- O ícone de adicionar usa a cor do Button `ghost` do app, mais clara que a do protótipo.
- O fundo da marca de play é preto a 60%, como as outras sobreposições do app, no lugar do `--scrim` do protótipo.
- Capas e banners das fixtures são SVG e não reproduzem os gradientes em CSS pixel a pixel.
- Sem banner, o cartão do trailer usa o fundo `muted`.
- O cartão ganhou hover, e a falha da fonte tem mensagem com “Tentar de novo”. O protótipo não desenha esses estados.

### Baselines da franquia

- **24 novas**, seis telas nos quatro projetos: `entertainment-item-related`, `-related-focus`, `-related-series` (com o cartão focado), `-related-crowded`, `-related-crowded-trailers` e `-related-error`. Todas foram abertas.
- **12 alteradas**: `entertainment-item-cycles`, `-rewatch-cycles` e `-watch`, nos quatro projetos. Cada uma foi comparada com a base. A causa é a seção nova: ela aparece no pé da tela e, no desktop, a página mais alta deixa o conteúdo rolar até a posição pedida pelo teste.
- **Defeitos achados nas primeiras capturas.** O anel de foco do cartão saía com cantos retos e com um risco ao lado do título, e as capturas da seção no celular saíam cortadas. O anel foi corrigido no componente, e o teste passou a capturar a tela.

### Validação local da franquia

- API (JDK 25), suíte completa sem `McpP2`, `McpP3` e `McpP4`: 617 testes, 0 falhas, 5 ignorados, no código final.
- `scripts/postgres-tests.sh EntertainmentLibraryPostgresTest AnimeListsSyncPostgresTest OpenApiContractTest ControllerContractTest OpenInViewPostgresTest CyclomaticComplexityTest`: 43 testes verdes. O `openapi.json` mudou só por adição (70 linhas), e os tipos vieram de `npm run api:types`.
- `npm run lint`: 0 erros e 20 avisos. `npm run build`: concluído.
- `npm test` com Node 22, sozinho: 655 testes verdes em 79 arquivos.
- Regressão visual completa no contêiner do guia, com os quatro projetos em sequência e sem atualizar baselines: 222 verdes, 14 ignorados e 0 falhas. Nenhum dos testes intermitentes conhecidos falhou.
- `python3 -B scripts/check-docs-links.py`: 0 erros. `test_check_docs_links.py`: 8 testes verdes.

### Lacunas da franquia

- **API real do TMDB.** Não há chave neste ambiente. As fixtures de coleção, vídeos e recomendações foram escritas à mão a partir da documentação.
- **`include_video_language`.** A documentação descreve o parâmetro para séries, e não na página de vídeos de filmes. Se o TMDB o ignorar em filmes, só virão os trailers do idioma pedido (pt-BR).
- **Nome das partes da coleção.** A documentação atual mostra `name` onde o restante da API usa `title`. O adapter aceita os dois.
- **Vídeos de anime.** O TMDB lista os vídeos da série inteira, então a página de uma temporada pode mostrar o trailer de outra.
- **Primeiras 24 h após o deploy.** Um anime aberto antes de a carga da inicialização terminar fica sem os filmes até o cache expirar.
- **CI.** Os checks não rodam em PRs para a branch de integração.
