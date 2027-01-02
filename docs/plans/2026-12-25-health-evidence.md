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

## #323 — Catálogo de exercícios e exercícios customizados (31/12/2026)

- **Aprovações:** schema, rotas e fotos aprovados pelo dono em 28/12/2026. Fonte, licença e limite das fotos registrados na tabela de decisões no primeiro commit da branch, antes da carga.
- **Entrega:** migração [`V31`](../../apps/api/src/main/resources/db/migration/postgresql/V31__health_exercises.sql), 165 exercícios com animação ([guia do catálogo](../guides/exercise-catalog.md)), busca, exercícios customizados com fotos privadas, contrato OpenAPI e tipos do cliente. O contrato está descrito na [spec](2026-12-25-health-design.md#contrato-do-catálogo-de-exercícios-323).

### Critérios e provas

| Critério | Prova |
| --- | --- |
| Fonte, licença e crédito antes da carga | Commit `d8a3f28`, [guia do catálogo](../guides/exercise-catalog.md#fonte-e-licença). `anExerciseShowsItsMovementTheStepsAndTheCredit` confere o crédito na API |
| Carregar duas vezes não duplica nem corrompe | `startingAgainNeitherDuplicatesNorChangesTheCatalogue`, `aLoadRepairsWhatChangedAndKeepsTheIds`, `onlyTheRowsThatChangedAreWrittenAndABrokenLoadChangesNothing` |
| Todo exercício do catálogo tem demonstração | `everyExerciseHasItsAnimationAndPosterAndNothingElseIsPacked`, `theMediaIsServedByTheApiToWhoHasASession` |
| Regra de músculos e equipamentos | `OpenExercisesMappingTest`: 8 ou mais exercícios por grupo e os 8 equipamentos presentes |
| Sem músculo primário é recusado com Problem Details | `anInvalidExerciseIsRefusedWithAProblem` |
| Link validado | `aLinkMustBeAPlainHttpsAddress` (14 endereços recusados, na criação e na edição) |
| 0, 1 ou 2 fotos, início e fim | `anExerciseHasNoneOneOrTwoPhotosEachInItsPosition` |
| Foto inválida ou acima de 2 MB | `anInvalidOrOversizedPhotoIsRefusedAndKeepsTheCurrentOne`, `ImageUploadsTest` |
| Troca e remoção sem arquivo órfão | `aReplacedPhotoAndARemovedExerciseLeaveNoFile`, `photosSentAtTheSameTimeLeaveOneFile`, `anUploadThatIsUndoneKeepsTheOldPhotoAndItsFileGoesInTheCleanup`, `anInterruptedUploadIsRemovedOnlyOnceItCannotBeInProgress`, `theCleanupKeepsThePhotosInUseAndForgetsTheReplacedAndRemovedOnes` |
| A limpeza só apaga o que o banco registra | `theCleanupNeverRemovesAFileTheDatabaseDoesNotKnow`, `anEmptyDatabaseRemovesNoPhoto` |
| Falha ao apagar é tentada de novo | `aFileThatCannotBeRemovedIsTriedAgainWithoutHoldingTheOthers`, `withoutTheDirectoryNoPhotoIsForgotten` |
| Um envio usa uma conexão por vez | `anUploadNeedsOnlyOneConnection` |
| Posse, 404 e ausência na busca | `anExerciseOfAnotherAccountAndItsPhotosAreNotFoundAndStayIntact`, `theAccountsOwnExercisesComeInTheSameListAndNeverAnotherAccounts` |
| Link da foto | `aPhotoOpensOnlyByItsLinkAndUntilItExpires` |
| `If-Match` e `Idempotency-Key` | `aStaleOrMissingVersionIsRefused`, `repeatingTheRequestWithTheSameKeyCreatesOnlyOne`, `theSameKeyAtTheSameTimeCreatesOnlyOne` (6 envios) |
| Foco e apoio, filtros e páginas | `aMuscleSeparatesFocusFromSupport`, `everyWordMustMatchInAnyCaseAndWithoutAccents`, `thePagesFollowTheNamesWithoutGapsOrRepetition` |
| Sem N+1 | `thePageReadsInAFixedNumberOfQueries`: 5 consultas com 13 e com 100 exercícios |
| Exclusão de conta | `AccountDeletionPostgresTest`, com a tabela nova, uma criação concorrente e `thePhotosOfTheCustomExercisesLeaveTheDiskInTheCleanup` |
| Nada em log | `whatThePersonWritesNeverReachesTheLog` |

### Achados corrigidos na revisão

- **Perda de dados, achada pelo coordenador:** a limpeza varria o disco e apagava todo arquivo que o banco não conhecia. Com um banco vazio, antigo ou errado sobre o volume real, todas as fotos sumiriam. Agora ela parte dos registros de `health_exercise_photo`. Os dois testes da invariante falhavam no código anterior.
- A listagem respondia 500 se um exercício fosse excluído entre a busca da página e a leitura dos itens. `ExerciseLibraryTest` falhava antes da correção.
- Quando o PostgreSQL recusa uma linha, o driver repetia os valores dela no log. `logServerErrorDetail=false` vale para toda a API, inclusive as pesagens da #322.
- O primeiro CI reprovou no CodeQL (`java/path-injection`, 3 alertas em avatares e capas): a refatoração de `ImageUploads` passava a lista de extensões por parâmetro, e a análise deixou de reconhecer a validação. A checagem voltou a usar a lista constante, sem exceção registrada. Depois disso rodaram as classes afetadas (62 testes, 0 falhas) e, no CI, a suíte inteira.

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test` sem as classes `Mcp*PostgresTest`, com `-DforkCount=2` | 848 testes, 0 falhas, 3 ignorados |
| `scripts/postgres-tests.sh McpPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 166 testes, 0 falhas, 11 ignorados |
| `bun run lint` | 0 erros, 19 avisos de Fast Refresh |
| `bun run test` com Node 22.24.0 | 690 testes, 0 falhas |
| `bun run build` | concluído |
| `prove_nginx.py`, com a imagem da API desta branch | aprovado em HTTP/1.1 e HTTP/2, com o limite de 3 MB e os links das fotos |
| `test_nginx_vhost.py` | 9 testes, 0 falhas |
| `check-docs-links.py` | sem erros |

As duas suítes da API rodaram de novo depois da mudança na limpeza das fotos. Cliente e Nginx rodaram antes dela, que não altera o contrato HTTP nem o vhost.

A primeira execução dos testes do cliente, junto das suítes da API, teve 3 testes acima do limite de 5 s. Sozinha, a suíte passou inteira. Os testes `test_deploy*` e `test_resolve_release_publish` têm 28 falhas neste macOS, as mesmas na `main`; o diff não toca nesses scripts.

### Lacunas

- E2E e regressão visual não se aplicam: não há mudança de tela. Os tipos do cliente foram regerados.
- O envio de fotos acima de 1 MB em produção depende de instalar o vhost desta versão, um passo do deploy.
- Não há limite de exercícios por conta. Com até 4 MB de fotos em cada um, uma conta poderia encher o disco; o cadastro público está desligado em produção. Se ele abrir, defina um limite, como o dos anexos.
- O ensaio de restore confere só os anexos de tarefa, não as fotos de exercício, que entram no mesmo `tar`.
- As traduções foram revisadas por IA, não por um profissional de educação física. As animações da fonte foram geradas por IA e têm fundo branco também no tema escuro.

## #324 — Fichas, treino ao vivo, PR e fadiga muscular (31/12/2026)

- **Aprovações:** schema, rotas, fórmula e limites aprovados pelo dono em 28/12/2026, conforme a spec. As regras que ela não detalhava (histórico, arredondamento entre faixas, limites das fichas, reenvio de séries) estão no [contrato de treinos](2026-12-25-health-design.md#contrato-de-treinos-324), escritas nesta tarefa.
- **Entrega:** migração [`V32`](../../apps/api/src/main/resources/db/migration/postgresql/V32__health_workouts.sql), fichas, modelos, sessões, séries, PR, recuperação muscular e nota fixa, com contrato OpenAPI e tipos do cliente. Sem tela.

### Critérios e provas

| Critério | Prova |
| --- | --- |
| Duas criações simultâneas deixam uma sessão `IN_PROGRESS` | `simultaneousStartsLeaveASingleSessionUnderWay` (6 pedidos, e o índice único recusa a segunda linha no banco) |
| Sessão aberta volta com todas as séries | `theOpenSessionComesBackWithEverySavedSet` |
| Treino livre vazio, na ordem escolhida, sem mudar a ficha | `aFreeWorkoutStartsEmptyTakesExercisesInOrderAndChangesNoRoutine` |
| Encerrar ou trocar preserva as séries feitas; sem nenhuma, sem histórico | `finishingKeepsOnlyWhatWasDone`, `finishingWithoutAnySetDoneLeavesNothingInTheHistory`, `switchingWorkoutsAsksFirstThenKeepsTheSetsDone` |
| `80 kg × 8` → `101,3 kg`; aquecimento sem PR, volume nem fadiga | `PersonalRecordsTest`, `aWarmupGivesNoRecordVolumeOrFatigue` |
| `77,5 kg` e depois `80 kg × 9`; repetir não gera PR; primeira vez distinguível | `aNewWeightIsARecordOnceAndTheFirstTimeIsToldApart` |
| PR coerente depois de corrigir ou excluir | `correctingOrRemovingASetMovesTheRecordsWithIt` |
| `CHEST` 25%, `TRICEPS` 37,5%, `QUADS` 100% | `MuscleRecoveryTest.matchesTheExampleOfTheSpec`, `theRecoveryMatchesTheExampleOfTheSpec` (pela API) |
| Fronteiras de 35,5% e 79,5% | `theBandsHaveNoGapBetweenThem`, `theBoundariesHoldFromTheElapsedTime` |
| Série reenviada não duplica nem conflita | `sendingTheSameSetAgainNeitherDuplicatesNorConflicts` (5 envios ao mesmo tempo) |
| 404 entre contas, também nos IDs de vínculo | `aRoutineOfAnotherAccountIsNotFoundAndNothingOfItCanBeLinked`, `aSessionOfAnotherAccountIsNotFoundAndNothingOfItCanBeLinked`; chaves compostas com `user_id` no banco |
| `If-Match` e `Idempotency-Key` | `anEditKeepsTheWorkoutsThatComeWithTheirIdAndDropsTheOthers`, `repeatingTheRequestWithTheSameKeyCreatesOnlyOne`, `repeatingARequestWithTheSameKeyDoesItOnce` |
| Sem N+1 | `theRoutinesAndTheLastTimeOfEachExerciseReadInAFixedNumberOfQueries` (2 e 42 exercícios), `theSessionAndTheHistoryReadInAFixedNumberOfQueries` (2 e 20 exercícios, 1 e 4 sessões) |
| Editar ou excluir exercício e ficha não muda o histórico | `editingACustomExerciseChangesOnlyWhatComesNext`, `deletingAUsedCustomExerciseLosesNothingOfTheHistory`, `changingOrDeletingTheRoutineLeavesItsSessionsAsTheyWere`, `aDeletedCustomExerciseLeavesTheRoutines` |
| Rotação e dias fixos | `RoutineScheduleTest`, `finishingASessionAdvancesTheRotation`, `theFixedDaysFollowTheCalendarOfRecife` |
| Troca de exercício e correção do histórico | `swappingBeforeAnySetTakesThePlaceAndAfterKeepsWhatWasDone`, `aFinishedSessionCanBeCorrectedButNeverLeftEmpty` |
| Modelos PPL, Upper/Lower e Full Body | `everyTemplateCanBeSavedAsItComes` |
| Nota fixa por exercício | `theFixedNoteFollowsTheExercise` |
| Exclusão de conta | `AccountDeletionPostgresTest`, com as sete tabelas novas e um treino iniciado ao mesmo tempo |
| Nada em log | `loadsNotesAndExerciseNamesNeverReachTheLog` |

### Ajustes no que já existia

- A exclusão da #323 apagava a linha do exercício. Com as sessões apontando para ela, a chave estrangeira recusaria a exclusão. Agora o exercício já treinado é arquivado, e o banco recusa a exclusão direta.
- O primeiro CI reprovou no CodeQL (`java/tainted-arithmetic`, em `OneRepMax`): a soma das repetições era feita em `int`. Os limites de 1 a 100 já impediam o estouro, e a conta passou a ser toda em `BigDecimal`. Depois disso rodaram as classes afetadas e, no CI, a suíte inteira.
- O teste `anEmptyDatabaseRemovesNoPhoto` esvaziava a tabela com `TRUNCATE`, que as novas chaves estrangeiras recusam. Passou a usar `CASCADE`, com a mesma verificação.

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test` sem as classes `McpP2`, `McpP3` e `McpP4PostgresTest`, com `-DforkCount=2` | 969 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh McpPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 166 testes, 0 falhas, 11 ignorados |
| `tsc` e `eslint` do `bun run lint`, com Node 22.24.0 | 0 erros, 19 avisos de Fast Refresh |
| `vitest run` com Node 22.24.0 | 690 testes, 0 falhas |
| `vite build` | concluído |
| `check-docs-links.py` e os testes dele | 0 erros, 8 testes |

Os ignorados são provas opcionais, ligadas por variável de ambiente. As suítes da API rodaram ao mesmo tempo, em cópias separadas; a do cliente rodou à parte.

### Lacunas

- E2E e regressão visual não se aplicam: não há mudança de tela. Os tipos do cliente foram regerados.
- O recorde lê todas as séries efetivas dos exercícios mostrados, em uma consulta. É proporcional ao histórico da pessoa, e o desempenho com anos de treino não foi medido.
- Na sessão de estreia de um exercício, a segunda série mais pesada que a primeira conta como PR de carga. É a leitura literal da regra; confirme com o dono antes da tela da comemoração (#328).
- Voltar a API para a versão anterior com treinos gravados: ela mostraria os exercícios arquivados e não conseguiria excluir um exercício já treinado. Por leitura do código, nenhum dado se perde; o rollback não foi ensaiado.

## #325 — Base nutricional BR e refeições salvas (31/12/2026)

- **Aprovações:** schema, rotas e fotos aprovados pelo dono em 28/12/2026, conforme a spec. TACO liberada com citação da fonte e Open Food Facts aprovado pelo dono em 31/12/2026, só para os dados e com as condições do [guia de alimentos](../guides/food-catalog.md#licenças). A TBCA é proibida, e nenhum dado dela foi usado. As porções da Anvisa e as do protótipo foram aprovadas pelo coordenador em 31/12/2026. Tudo isso entrou no primeiro commit da branch, antes da carga.
- **Entrega:** migração [`V33`](../../apps/api/src/main/resources/db/migration/postgresql/V33__health_foods.sql), carga da TACO (592 alimentos), adapter do Open Food Facts, alimentos da pessoa, refeições salvas com foto e busca unificada, com contrato OpenAPI e tipos do cliente. Sem tela. As regras que a spec não detalhava estão no [contrato](2026-12-25-health-design.md#contrato-de-alimentos-e-refeições-salvas-325).

### Critérios e provas

| Critério | Prova |
| --- | --- |
| Licenças e atribuições antes da carga | [Guia de alimentos](../guides/food-catalog.md#licenças), no commit anterior ao do código |
| Carga repetida não duplica | `startingAgainNeitherDuplicatesNorChangesTheFoods`, `aLoadRepairsWhatChangedAndKeepsTheIds`, `onlyTheRowsThatChangedAreWrittenAndABrokenLoadChangesNothing` |
| Ordem Meus, TACO, Open Food Facts | `theSearchBringsTheirOwnThenTheTacoThenOpenFoodFacts` |
| Fonte lenta ou fora: resultado local e aviso | `withOpenFoodFactsDownTheRestAndWhatWasKeptStillCome`, `aSlowSourceHoldsTheSearchForTwoSecondsAndNoConnection`, `ExternalFoodsTest` |
| Adapter sem rede: timeout, erro, resposta incompleta | `OpenFoodFactsBrProviderTest` (51 casos: também redirecionamento, limite de tamanho, limite de chamadas e números absurdos) |
| Marmita de frango com 367 kcal | `theLunchBoxOfTheSpecHas367Calories`, `NutritionTest.matchesTheExampleOfTheSpec` |
| Refeição sem alimento é recusada | `anInvalidMealIsRefusedAndNothingIsSaved`, `anEditReplacesTheFoodsAndKeepsThePhoto` |
| Sem foto, e foto inválida ou grande recusada | `theLunchBoxOfTheSpecHas367Calories`, `anInvalidOrOversizedPhotoIsRefusedAndKeepsTheCurrentOne` |
| Trocar ou excluir a foto não apaga a de um dia registrado | `changingOrRemovingThePhotoKeepsTheImageOfADayOnRecord`, com uma segunda linha no lugar da tabela do diário, que só nasce na #326 |
| 404 entre contas, também como vínculo e na busca | `theMealFoodAndPhotoOfAnotherAccountAreNotFound`, `theirOwnFoodsAndMealsNeverShowUpForAnotherAccount`; chaves compostas com `user_id` no banco |
| `If-Match` e `Idempotency-Key` | `aStaleOrMissingVersionIsRefused`, `aFoodIsCreatedListedEditedAndRemoved`, `repeatingTheRequestWithTheSameKeyCreatesOnlyOne` (alimento e refeição) |
| Sem N+1 | `theNumberOfMealsAndFoodsDoesNotChangeTheNumberOfQueries` (1 e 9 refeições, 2 e 7 alimentos) |
| PostgreSQL com `ddl-auto=validate` | `HealthFoodsPostgresTest`, `HealthSavedMealsPostgresTest` |
| Exclusão de conta e inventário | `AccountDeletionPostgresTest`, com as tabelas novas, a foto e um alimento criado ao mesmo tempo; [inventário](../data-inventory.md) |
| Valor ausente não vira zero | `aSumSaysWhatItDoesNotKnowInsteadOfTakingItAsZero`, `aPortionCountsWithItsGramsAndWhatIsUnknownIsNamed` |
| Grama e mililitro nunca se convertem | `theServingIsKeptOnlyInTheUnitOfTheProduct`, `everyPortionNamesItsOriginAndFoodsThatExist` (óleos só em gramas), `whatTheRectifiedActGivesInMillilitresHasNoPortion` |
| Nada em log | `whatThePersonSearchesAndWritesNeverReachesTheLog`, `whatThePersonWritesNeverReachesTheLog` |

### Porções

Dos 592 alimentos, 118 têm porção da Anvisa, 7 têm referência do Oriens e **467 ficam só com gramas**. As associações estão em [`taco-portions.json`](../../apps/api/src/main/resources/health/taco-portions.json), uma lista explícita por número do alimento. O Anexo V traz as gramas e sugere o utensílio, sem a contagem. Por isso o nome é sempre “1 porção”.

### Achados corrigidos

- O cache assíncrono do Caffeine registrava a exceção da fonte com a mensagem, que poderia conter o termo buscado. A API passou a guardar só as respostas em um cache síncrono (`aFailureIsNotKeptAndTheLogNeverHasTheWords`).
- Um número fora do limite, como `1e400`, em um só produto derrubava a resposta inteira da fonte. Agora só esse produto sai (`anEndlessNumberLosesOnlyItsProduct`).
- A primeira versão usava o Anexo V original, com a coluna “g ou ml” sem unidade por linha, e deixou 11 alimentos sem porção por dúvida. A revisão apontou a retificação de 2022, que define gramas para eles: iogurtes (448, 449, 451 e 452), leite fermentado (460), creme de leite (447), leite de coco (523), leite condensado (453), glicose (503), mel (507) e melado (508). As porções entraram neste PR.

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test` sem as classes `McpP2`, `McpP3` e `McpP4PostgresTest`, com `-DforkCount=2` | 1.106 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh McpPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 166 testes, 0 falhas, 11 ignorados |
| `TacoCatalogTest`, `HealthFoodsPostgresTest` e `HealthSavedMealsPostgresTest`, de novo depois das 11 porções da revisão | 76 testes, 0 falhas |
| `bun run lint`, com Node 22.24.0 | 0 erros, 19 avisos de Fast Refresh |
| `vitest run --maxWorkers=4`, com Node 22.24.0 | 690 testes, 0 falhas |
| `vite build` | concluído |
| `prove_nginx.py`, com a imagem da API desta branch | aprovado em HTTP/1.1 e HTTP/2, com o limite de 3 MB da foto de refeição |
| `check-docs-links.py`, os testes dele e `test_nginx_vhost.py` | 0 erros, 8 e 9 testes |
| Adapter contra o Open Food Facts real, uma vez, em um teste fora do commit | 4 buscas respondidas, entre 0,2 e 1,5 s |

Os ignorados são provas opcionais, ligadas por variável de ambiente. As duas suítes da API rodaram ao mesmo tempo, em cópias separadas. O Vitest rodou três vezes: junto com o build teve 6 falhas, e sozinho, com a CPU ocupada por outros processos, 1. Cinco foram o limite de 5 s por teste, e a de `task-row-properties.test.tsx`, nas duas vezes, a espera pelo editor. Esse arquivo sozinho passou, e a suíte com 4 processos passou inteira, e o cliente só mudou nos tipos gerados. `unittest discover -s scripts/tests` tem 28 falhas neste macOS, as mesmas na `main` sem esta mudança.

### Lacunas

- E2E e regressão visual não se aplicam: não há mudança de tela. Os tipos do cliente foram regerados.
- `scripts/deploy.sh` e o workflow de deploy não repassam `OPEN_FOOD_FACTS_CONTACT`: mudar workflow não estava liberado. Sem ela, o `User-Agent` vai só com `Oriens/1.0`. A fonte pede um contato, e o dono decide se quer informar um.
- As porções seguem o Anexo V da IN 75/2020 **retificado no DOU nº 195, de 13/10/2022**, conferido em 31/12/2026 na [versão compilada](https://visa.jundiai.sp.gov.br/wp-content/uploads/2024/08/IN_75_2020-requisitos-para-rotulagem-nutricional.pdf) da Vigilância Sanitária de Jundiaí. As gramas das 49 categorias usadas são iguais. A compilada do site da Anvisa recusou o acesso, então a conferência é com essa cópia.
- O limite de 10 chamadas por minuto é de toda a API, não por conta. Com um único usuário basta; com mais, uma conta pode esgotar a vez das outras, que recebem o resultado local com `partial`.
- Se a fonte corrigir a unidade de um produto de g para ml, a refeição salva passa a mostrar a mesma quantidade em ml. Nenhum valor é convertido.
- Não há limite de alimentos nem de refeições por conta, como nos exercícios da #323.
- Voltar a API para a versão anterior deixa as tabelas novas sem uso. O rollback não foi ensaiado.

## #326 — Diário alimentar, água, Resumo e Evolução (31/12/2026)

- **Aprovações:** schema e rotas aprovados pelo dono em 28/12/2026, conforme a spec. O histórico das metas foi pedido pelo coordenador nesta tarefa, por causa da lacuna da #322.
- **Entrega:** migração [`V34`](../../apps/api/src/main/resources/db/migration/postgresql/V34__health_diary.sql), cardápios, dia, água, aviso de refeições sem check, histórico das metas, Resumo e Evolução, com contrato OpenAPI e tipos do cliente. Sem tela. As regras que a spec não detalhava estão no [contrato](2026-12-25-health-design.md#contrato-de-cardápio-diário-água-resumo-e-evolução-326).

### Critérios e provas

| Critério | Prova |
| --- | --- |
| 150 g do frango do exemplo: `238,5 kcal · 48,0 g P · 0 g C · 3,8 g G` | `aHundredAndFiftyGramsOfTheChickenOfTheSpecKeepItsValues` |
| 1.010 → 1.538 → 1.010 kcal | `onlyTheMealsWithACheckCount` |
| Ajuste do dia não muda cardápio nem outras datas | `aChangeInTheDayLeavesThePlanAndTheOtherDaysAlone`, `anotherPlanOnlyForTheDayKeepsTheAnsweredMeals` |
| Editar ou excluir cardápio não muda datas passadas nem refeições respondidas ou ajustadas | `anEditIsValidFromTodayOnAndThePastKeepsItsPlan`, `todayTheEditReachesOnlyTheMealsWithoutAnAnswerOrAChange`, `aDeletedPlanStaysInTheDaysThatHadIt`, `theChosenPlanOfAPastDayStaysAsItWas` |
| Um cardápio por dia da semana, também em gravações simultâneas | `plansWrittenAtTheSameTimeNeverShareADay` (6 ao mesmo tempo e o índice único), `aDayOfTheWeekChosenAgainLeavesThePlanThatHadIt` |
| Sem check: fora do total, no aviso depois do horário, some com a resposta | `aPlannedMealWaitsInTheNoticeOnlyAfterItsTimeAndUntilItsAnswer` |
| Mudar ou excluir alimento ou refeição salva não muda registros | `aRecordKeepsTheFoodAndTheSavedMealOfItsMoment`; no cardápio, `aPlanKeepsTheFoodAndTheSavedMealThatWereChangedOrDeleted` |
| Dia sem refeição marcada fica fora da média | `theAverageOnlyHasTheDaysThatAreOverAndHaveAConfirmedMeal` |
| Repetir o check ou a chave não duplica | `repeatingTheCheckDuplicatesNothing`, `theSameKeyRecordsOnlyOnce` (refeição salva e água), `aStaleVersionIsRefusedAndTheKeyCreatesOnlyOne` (cardápio) |
| 404 entre contas, também como vínculo, e agregados só do dono | `nothingOfAnotherAccountIsFound`, `nothingOfAnotherAccountIsFoundOrCounted`, `theEvolutionPutsEverySeriesOnTheSameDates`; chaves compostas com `user_id` |
| `If-Match` com versão antiga | `everyChangeOfTheFoodsMovesTheVersionOnce`, `ofTwoChangesAtTheSameTimeOnlyOneEnters`, `choosingAPlanMovesTheVersionOfEachMealOnce`, `aStaleVersionIsRefusedAndTheKeyCreatesOnlyOne`, `repeatingTheCheckDuplicatesNothing`, `aChangeInTheDayLeavesThePlanAndTheOtherDaysAlone` |
| Sem N+1 em dia, `summary` e `evolution` | `aYearOfRecordsNeedsNoMoreQueriesThanAWeek`, também no aviso e na lista de cardápios |
| Conta sem dados | `anAccountWithoutDataHasNothingInsteadOfZeros` |
| PostgreSQL com `ddl-auto=validate` e virada do dia | `HealthMealPlansPostgresTest`, `HealthDiaryPostgresTest`, `HealthOverviewPostgresTest`; `theDayTurnsAtMidnightInRecife` |
| Meta de cada dia, com mudança no meio do período | `eachDayHasTheGoalInForceOnIt`, `aProfileFromBeforeTheHistoryKeepsItsGoals` |
| `GET` não grava | `openingADayWritesNothing` |
| Foto do dia registrado | `changingOrRemovingThePhotoKeepsTheImageOfADayOnRecord`, agora com o dia real |
| Exclusão de conta e inventário | `AccountDeletionPostgresTest`, com as seis tabelas e criações ao mesmo tempo; [inventário](../data-inventory.md) |
| Nada em log | `whatThePersonWritesNeverReachesTheLog` |

### Medição com um ano de dados

366 dias com 4 refeições de 3 itens, 5 registros de água e uma pesagem por dia, e 4 treinos por semana de 6 exercícios com 4 séries. Local, com PostgreSQL 17 em contêiner, 20 leituras de cada rota pelo MockMvc, sem rede.

| Rota | Consultas | Mediana | Pior | Resposta |
| --- | --- | --- | --- | --- |
| `evolution`, 366 dias | 9 | 91 ms | 138 ms | 422 KB, sem compressão |
| `summary` | 16 | 18 ms | 26 ms | 4 KB |
| dia | 6 | 7 ms | 9 ms | 6 KB |
| refeições sem check | 5 | 13 ms | 16 ms | 21 bytes, sem pendência |
| lista de cardápios | 3 | 4 ms | 7 ms | 6 KB |

### Achados corrigidos

- Um cardápio criado hoje e escolhido para um dia passado ainda mudaria esse dia se fosse editado hoje. O dia passou a copiar os alimentos (`aNewPlanCanBeChosenForAnEarlierDayAndForADayToCome`).
- Um dia passado que trocou de cardápio não conseguia voltar ao seu, se ele já tivesse sido excluído (`anEarlierDayGoesBackToItsPlanEvenAfterThePlanWasDeleted`).
- O CodeQL do PR reprovou três contas com `int` em `HealthPlan` (`java/tainted-arithmetic`). Elas passaram a usar `BigDecimal`, com a mesma fórmula e os mesmos resultados (`HealthPlanTest`).
- A revisão independente provou que a versão da refeição não subia quando só os alimentos mudavam, e uma segunda edição com a versão antiga era aceita. Agora toda escrita de alimentos sobe a versão uma vez (`everyChangeOfTheFoodsMovesTheVersionOnce`, `ofTwoChangesAtTheSameTimeOnlyOneEnters`, `choosingAPlanMovesTheVersionOfEachMealOnce`).
- A mesma revisão provou que desmarcar uma refeição de um dia anterior ao cardápio descartava a cópia. Agora a cópia fica, também com o cardápio editado ou excluído. Na correção apareceu outro caso: as refeições vazias do cardápio não eram copiadas, e um alimento posto nelas depois aparecia no dia passado (`uncheckingAnEarlierDayKeepsItsCopyOfANewPlan`).

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test` sem as classes `McpP2`, `McpP3` e `McpP4PostgresTest`, com `-DforkCount=2` | 1.156 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh McpPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 166 testes, 0 falhas, 11 ignorados |
| `HealthPlanTest`, `ProfileLimitsTest`, `HealthProfilePostgresTest`, `HealthOverviewPostgresTest`, `CyclomaticComplexityTest` e `OpenApiContractTest`, de novo depois da correção do CodeQL | 92 testes, 0 falhas |
| Cardápio, diário, Resumo, refeições salvas, exclusão de conta, matriz de acesso, contratos e complexidade, de novo depois da revisão independente | 111 testes, 0 falhas |
| `bun run lint`, com Node 22.24.0 | 0 erros, 19 avisos de Fast Refresh |
| `vitest run --maxWorkers=4`, com Node 22.24.0 | 690 testes, 0 falhas |
| `bun run build` | concluído |
| `check-docs-links.py` e os testes dele | 0 erros, 8 testes |

### Lacunas

- Em um dia anterior ao cardápio, uma refeição que a pessoa esvaziou e depois desmarcou recebe o cardápio como está naquele momento: a cópia anterior saiu quando ela esvaziou a refeição. O nome do cardápio nesse dia também é o atual.
- E2E e regressão visual não se aplicam: não há mudança de tela.
- O aviso no cabeçalho depende da central de notificações do dono. Esta entrega tem só a consulta, limitada a 30 dias, um número que a spec não define.
- O cardápio guarda cópia, então corrigir um alimento não muda os cardápios que o usam. A pessoa escolhe o alimento de novo.
- Se o cardápio mudar em outro aparelho entre abrir o dia e marcar a refeição, o check grava os alimentos novos. A resposta traz o dia atualizado.
- Metas de edições do perfil anteriores à última, feitas antes da V34, não existem no banco e ficam ausentes.
- Voltar a API para a versão anterior deixa as tabelas novas sem uso, mas a limpeza de fotos dela não conhece o dia: apagaria a foto que só um dia registrado usa. O rollback não foi ensaiado.

## #327 — Contexto Saúde, primeiros passos, Resumo e boneco de fadiga (31/12/2026)

- **Aprovações:** protótipo e token `--label-pink` aprovados pelo dono em 28/12/2026. As duas rotas de prévia, do plano e da pesagem, foram autorizadas pelo coordenador nesta tarefa. Elas não gravam nada e recusam o mesmo que a gravação.
- **Entrega:** contexto Saúde atrás de `VITE_HEALTH_ENABLED`, desligada por padrão, primeiros passos, tour compartilhado com Hábitos, Resumo, pesagem com régua, água e boneco. Sem migração e sem dependência nova. As regras das telas e a origem do boneco estão no [guia](../guides/health-screens.md).

### Critérios e provas

Os testes ficam em `apps/client/src/__tests__/health-page.test.tsx`, salvo quando a linha diz outro arquivo.

| Critério | Prova |
| --- | --- |
| Paridade com o protótipo | Capturas lado a lado abaixo e a lista de diferenças |
| Plano da API, aviso do mínimo e primeira pesagem | `mostra o plano da API com o aviso do mínimo, registra o peso e abre o tour uma vez`; com a API real, `e2e/health.spec.ts` |
| O peso dos primeiros passos é a pesagem de hoje, como está agora | bloco `peso de hoje`: correção e primeira pesagem depois de a página abrir, duas casas até salvar, página aberta de um dia para o outro, e o que foi digitado fica com os passos abertos |
| “Meta alcançada” na meta ou além dela | `com objetivo %s e meta de %d kg, diz "%s"`, com Perder e Ganhar antes, na meta e depois |
| Dispensar os primeiros passos ou o tour não os reabre | `abre sozinho só para quem não começou, e "Agora não" não volta a perguntar`, `o tour já visto não abre ao salvar; o botão de ajuda o reabre`; o E2E recarrega a página depois de cada um |
| Tour com pular, `Esc`, foco e movimento reduzido | `guided-tour.test.tsx`; `habits-page.test.tsx` continua sem mudança |
| Régua por arraste, toque e teclado, e peso digitado | teclado e digitação nos testes de `pesagem`; arraste do mouse no E2E, em 1440 e 390 px. Toque conferido à mão com eventos de toque do Chromium em 390 px: 81,3 → 82,2 kg, sem fechar a gaveta |
| Músculos pelo teclado, com nome, percentual e faixa | `alcança cada músculo pelo teclado, uma vez, com nome, percentual e faixa` |
| Excesso sem `destructive` nem texto que culpa | `no descanso usa a média da API, avisa a soma parcial e não pune o excesso` |
| Descanso não reduz as metas | o mesmo teste, com 79% da API, e `health-rules.test.ts` |
| Pesagem e água atualizam o Resumo, e duplo clique não duplica | `um duplo clique soma uma vez; 250 e depois 500 são duas somas, e o resumo atualiza`, `abre no último peso, mostra o efeito antes de salvar…`; no E2E, 750 ml depois de um duplo clique em 250 e um clique em 500 |
| Conflito, 404 e queda visíveis | `no conflito de versão mantém os dados e salva com a versão nova`, `mostra a recusa da API e permite desfazer, mesmo se o registro já saiu`, `na queda mantém o que foi digitado e repete a chave; outro peso é outra pesagem` |
| Vazio, carregando e erro | `diz "sem registro" para a conta vazia, nunca zero`, `mostra carregando, erro com nova tentativa…` e as imagens da regressão visual |
| Teclado, foco, rótulos e ARIA | seis telas da Saúde no axe, nos quatro projetos |
| Regressão visual em 1440 e 390 px, claro e escuro | `e2e/visual/health-summary.spec.ts`, 56 imagens |
| Prévias: posse, limites e nada gravado | `HealthProfilePostgresTest` e `HealthWeightsPostgresTest`; as duas rotas estão na matriz de acesso |

### Protótipo e app

Em cada par, o protótipo vem à esquerda. As fotos de exercício do protótipo não têm licença e foram bloqueadas na captura.

| Tela | Claro | Escuro |
| --- | --- | --- |
| Resumo, 1440 px | [captura](../screenshots/health/327-resumo-1440-light.png) | [captura](../screenshots/health/327-resumo-1440-dark.png) |
| Resumo e Fadiga, 390 px | [captura](../screenshots/health/327-resumo-390-light.png) | [captura](../screenshots/health/327-resumo-390-dark.png) |
| Pesagem e primeiros passos, 1440 px | [captura](../screenshots/health/327-pesagem-e-primeiros-passos-1440-light.png) | [captura](../screenshots/health/327-pesagem-e-primeiros-passos-1440-dark.png) |
| Pesagem e primeiros passos, 390 px | [captura](../screenshots/health/327-pesagem-e-primeiros-passos-390-light.png) | [captura](../screenshots/health/327-pesagem-e-primeiros-passos-390-dark.png) |

| Diferença | Motivo |
| --- | --- |
| Menu só com Resumo; sem “Treino ao vivo”, “Marcar refeição”, “Ver evolução”, seta do diário e Iniciar, Continuar ou Repetir | As telas são da #328, #329 e #330. Os botões que já estão no código aparecem quando o endereço da aba entra em `HEALTH_TABS` |
| Sem período de 30 e 90 dias e sem as pesagens antigas no gráfico | O Resumo faz uma consulta, e ela traz 7 dias e só a última pesagem |
| Sem fotos nem carga dos exercícios de hoje, e sem a lista de exercícios do músculo | O `summary` não traz os exercícios |
| “por semana” no lugar de “em 7 dias” | É o ritmo semanal que a API calcula |
| Médias sem o dia de hoje, com a contagem de dias registrados | Regra da spec para a média |
| “Séries da sessão” e “100% em” no músculo | A API informa a última sessão, e o fim da janela é 100%, não a faixa “Pronto” |
| “Meta alcançada” quando a tendência chega à meta ou passa dela | No protótipo o cartão de peso seguiria com “faltam”. O texto é o da Evolução do protótipo |
| Cartão de água com +250 e +500 ml no desktop e na aba Ingestão | Pedido da tarefa |
| Navegação pela gaveta do app no celular, não por barra inferior | É a navegação do Oriens |
| Diálogos com título, “Voltar” e botões no padrão do app | Usam o `ResponsiveDialog` |
| “−” e “+” das calorias não param no limite | O limite é da API, e a mensagem dela aparece no campo |
| Tour com um passo | Cada aba entregue acrescenta o seu |

### Achados corrigidos

- Os textos só para leitor de tela da fileira de músculos alargavam a página para 1.198 px no celular. A regressão visual acusou, e a fileira passou a contê-los.
- Uma água ou pesagem sem resposta, repetida 24 horas depois, nunca mais seria aceita, e o botão da água travava. Agora a tela avisa que a tentativa expirou e a próxima é outra.
- O convite “Definir metas” era anunciado como alerta. Passou a `status`.
- A revisão independente provou que os primeiros passos copiavam a pesagem de hoje uma vez, ao abrir a página, com uma casa. Salvar as metas podia desfazer uma correção feita depois ou gravar 81,3 no lugar de 81,25. Agora o campo segue a pesagem de hoje até a pessoa digitar, e cada abertura recomeça dela. Pelo mesmo motivo, um peso digitado antes de “Agora não” não volta na abertura seguinte. As outras respostas ficam.
- A mesma revisão provou que “faltam X kg” continuava depois de passar da meta. O cartão agora olha o objetivo.

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test` sem as classes `McpP2`, `McpP3` e `McpP4PostgresTest`, com `-DforkCount=2` | 1.165 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh McpPostgresTest McpP2PostgresTest McpP3PostgresTest McpP4PostgresTest` | 166 testes, 0 falhas, 11 ignorados |
| `bun run lint`, com Node 22.24.0 | 0 erros, 19 avisos de Fast Refresh, os mesmos da `main` |
| `bun run test`, com Node 22.24.0 | 746 testes, 0 falhas |
| `bun run build`, com a variável ligada e desligada | concluídos; o aviso MIT do boneco está no JavaScript gerado |
| `bun run test:a11y` | 101 testes, 0 falhas, 7 ignorados pelo próprio spec |
| `bun run test:visual`, na imagem Linux amd64 | 264 testes: 250 aprovados, 0 falhas, 14 ignorados pelo próprio spec. Em 8 partes, duas por vez |
| `scripts/e2e.sh` | 120 testes: 94 aprovados, 24 ignorados e 2 falhas que já existem na `main` (abaixo). `health.spec.ts` passa em 1440 e 390 px |
| `check-docs-links.py` e os testes dele | 0 erros, 8 testes |

Depois da revisão independente, só o cliente mudou. Rodaram de novo os unitários completos, lint, tipos, os dois builds, `health-summary.spec.ts` na imagem Linux amd64 (20 testes, sem mudar imagem de referência), o axe da Saúde e de Hábitos e `health.spec.ts` com a API real, todos sem falha. As outras linhas são da primeira rodada.

### Lacunas

- `project-timeline.spec.ts:44` falha em 1440 e 390 px nos dias em que somar e tirar 4 meses não volta à mesma data: 31/12 vira 30/04 e depois 30/12. O CI do PR de release falhou igual em 31/12/2026, sem esta entrega ([execução](https://github.com/Guga2111/Oriens/actions/runs/53038858864)). A correção é do teste da linha do tempo e ficou fora desta tarefa.
- Leitor de tela real e aparelho físico não foram usados. O toque foi simulado no Chromium.
- A produção continua sem a Saúde até o dono ligar a variável no build de deploy.
- O aviso de refeição sem resposta depende da central de notificações do dono.

## #328 — Treinos, Biblioteca com Demonstração e Modo Treino ao Vivo (31/12/2026)

- **Aprovações:** protótipo aprovado pelo dono em 28/12/2026. Sem migração, dependência nova nem mudança de contrato.
- **Entrega:** aba Treinos nos quatro lugares do contexto, com fichas, editor, histórico, biblioteca, demonstração e cadastro de exercício. Treino ao vivo em `/health/workouts/live/:id`, com comemoração de recorde, encerramento e resultado. Iniciar, Continuar e Repetir do Resumo passam a funcionar. O contexto continua desligado por padrão. As regras das telas estão no [guia](../guides/health-screens.md).

### Critérios e provas

Os testes ficam em `apps/client/src/__tests__/`: `live-workout.test.tsx` (vivo), `health-workouts.test.tsx` (abas) e `set-saver.test.ts` (fila). O E2E é `e2e/workouts.spec.ts`, com a API real, em 1440 e 390 px.

| Critério | Prova |
| --- | --- |
| Paridade com o protótipo | Capturas lado a lado e lista de diferenças abaixo |
| Músculo no corpo ou na lista muda os dois e o resultado, também pelo teclado | abas: `o músculo escolhido no corpo ou na lista muda os dois e o resultado, também pelo teclado` |
| Sem resultado há uma saída | abas: `sem resultado oferece limpar ou criar com o que foi buscado` |
| Criar com 0, 1 ou 2 fotos | abas: `cria com %i foto(s)`, `a foto recusada não perde o exercício, e repetir não cria outro` |
| Foto em pé inteira e arquivo inválido com aviso | abas: `a foto em pé aparece inteira, e a deitada preenche o quadro`, `avisa o arquivo que não é foto` |
| Treino livre vazio não deixa histórico | vivo: `sair do treino livre vazio encerra a sessão, e o com exercícios fica aberto`; E2E |
| Trocar de treino confirma e mantém as séries feitas | abas: `com outro em andamento, pergunta e só troca quando a pessoa confirma`; E2E |
| Carga anterior preenchida; um toque salva e inicia o descanso | vivo: `traz a carga da última vez, e um toque salva a série inteira e começa o descanso sem esperar a rede` |
| Recarregar recupera a sessão | E2E: recarrega no meio do treino |
| Falha visível, sem duplicar ao repetir | vivo: `mostra a série que não foi salva, guarda o digitado e salva uma vez só ao repetir`; os 8 testes da fila; E2E com queda de rede em uma série |
| Sem Screen Wake Lock o treino segue | vivo: `sem Screen Wake Lock, ou com a recusa do aparelho, o treino segue` |
| Aquecimento não gera PR; primeira vez e repetição também não | vivo: `só avisa o recorde de 1RM, e nada no aquecimento nem na primeira vez`; `workout-rules.test.ts` |
| Recorde comemora com o ganho, é anunciado e devolve o foco | vivo: `comemora a carga nova com o ganho, devolve o foco ao fechar e não repete ao desmarcar e marcar`; é um diálogo com título e descrição |
| Correção não salva de treino encerrado fica à vista, e ninguém sai achando que salvou | vivo: `concluir a edição com falha mantém o aviso, o número da API e o caminho até a série`, `Voltar ao Resumo tenta salvar, e com falha só sai depois de a pessoa decidir`, `sair pelo navegador com falha avisa, e a correção vai quando a conexão volta`, `o conflito continua à vista no resultado, e escolher leva ao valor certo` |
| Salvar um exercício depois de um conflito só muda o que a pessoa tocou | abas: os seis testes de `depois de uma mudança em outro aparelho` |
| O que muda nas séries chega às outras telas, sem reler tudo a cada série | vivo: `a correção e a remoção chegam às outras telas da Saúde`, `marcar séries não relê as outras telas; sair do treino ao vivo atualiza o Resumo`, `a nota fixa salva no treino renova a demonstração do exercício próprio` |
| Movimento reduzido | vivo: `com movimento reduzido vai direto ao resultado`; a regressão visual e o axe rodam com movimento reduzido |
| Conflito de versão e 404 visíveis | vivo: `no conflito de versão mostra os dois valores e deixa a pessoa escolher`, `diz que o treino %s não existe`; abas: `a edição que bate com outra mudança fica na tela até a pessoa escolher` |
| Vazio, carregando e erro, com a mídia que não carrega | abas: `a demonstração credita a obra, e a mídia que não carrega tem uma saída`, `sem conexão oferece tentar de novo e volta com as fichas`; imagens da regressão visual |
| Teclado, foco, rótulos e ARIA; alvos de 44 px | axe em 15 telas e diálogos novos, nos quatro projetos, e `Treinos e o treino ao vivo têm alvos de ao menos 44 px no celular` |
| Regressão visual em 1440 e 390 px, claro e escuro | `e2e/visual/health-workouts.spec.ts`, 92 imagens |

### Protótipo e app

Em cada par, o protótipo vem à esquerda. As fotos de exercício dele não têm licença e foram bloqueadas na captura. As do app são do catálogo da #323, CC BY 4.0, com [crédito](../../apps/client/e2e/visual/fixtures/exercise-media/README.md).

| Tela | 1440 claro | 1440 escuro | 390 claro | 390 escuro |
| --- | --- | --- | --- | --- |
| Fichas e biblioteca | [captura](../screenshots/health/328-treinos-1440-light.png) | [captura](../screenshots/health/328-treinos-1440-dark.png) | [captura](../screenshots/health/328-treinos-390-light.png) | [captura](../screenshots/health/328-treinos-390-dark.png) |
| Demonstração e cadastro | [captura](../screenshots/health/328-exercicio-1440-light.png) | [captura](../screenshots/health/328-exercicio-1440-dark.png) | [captura](../screenshots/health/328-exercicio-390-light.png) | [captura](../screenshots/health/328-exercicio-390-dark.png) |
| Treino ao vivo e recorde | [captura](../screenshots/health/328-treino-ao-vivo-1440-light.png) | [captura](../screenshots/health/328-treino-ao-vivo-1440-dark.png) | [captura](../screenshots/health/328-treino-ao-vivo-390-light.png) | [captura](../screenshots/health/328-treino-ao-vivo-390-dark.png) |
| Encerrar e resultado | [captura](../screenshots/health/328-resultado-1440-light.png) | [captura](../screenshots/health/328-resultado-1440-dark.png) | [captura](../screenshots/health/328-resultado-390-light.png) | [captura](../screenshots/health/328-resultado-390-dark.png) |

| Diferença | Motivo |
| --- | --- |
| Mídia em 4:3, com brilho menor no escuro e borda nos selos sobre ela | A arte do catálogo seria cortada no quadro do protótipo, e o fundo dela é branco |
| Crédito e licença em cada demonstração, e dicas abaixo dos passos | CC BY 4.0 e dados do catálogo |
| Sem duração estimada da ficha | A API não informa |
| “Treinos” no lugar de “sessões” da ficha | Separa o modelo do treino feito |
| Modelos em “Primeira ficha” e no editor, não em “Outras fichas” | Modelo só vira ficha quando a pessoa a cria |
| “Excluir ficha” no editor e “Editar” na demonstração do exercício próprio | A API permite, e o protótipo não tinha caminho |
| Criar exercício abre sobre o editor da ficha | Não perde o rascunho |
| Histórico abre o resultado e tem “Ver mais” | Lista paginada da API |
| “Treino ao vivo” abre menu no desktop e gaveta no celular, sem a transição do protótipo; no Resumo fica no cabeçalho | Componentes do app |
| O treino ocupa a tela toda, sem a barra do app | Mais espaço para as séries; “Minimizar” volta ao app |
| “Editar nota” e “Descanso” no treino ao vivo | Nota fixa pedida na tarefa; descanso sem marcar série |
| Avisos de série não salva e de conflito | Não existem no protótipo |
| `+` e troca não listam o que já está no treino | A API recusa exercício repetido |
| Desfazer a remoção devolve a série ou o exercício ao fim; com série feita, pede confirmação | A API só acrescenta no fim, e uma série feita não volta |
| “Editar sessão” corrige ou exclui séries, sem reabrir o treino | Regra da API para sessão encerrada |
| “x de y” séries só logo após encerrar; em treino antigo, “Prontidão agora” | A API descarta as séries não feitas, e a fadiga é a do momento |
| Mapa de fadiga do treino usa o boneco do Resumo | Um componente só, acessível pelo teclado |
| Navegação pela gaveta do app no celular; diálogos no padrão do app | É a navegação do Oriens |
| Alvos de ao menos 44 px no celular, em alguns casos maiores que no protótipo | Pedido da tarefa |
| Cardio fora | É da Fatia 2 |

### Achados corrigidos

- Ao receber a resposta, a série marcada voltava por um instante ao estado antigo. Um teste provou, e a tela passou a ler o cache junto com a fila.
- Marcar a última série levava sozinho ao próximo exercício. Agora ele fica na tela, com “Próximo” ao lado.
- Depois de trocar de treino, o encerrado demorava a aparecer no histórico. A troca passou a atualizar a Saúde.
- Fechar o tour logo ao chegar em Treinos deixava a pessoa lá, sem foco. O E2E acusou.
- A sombra de `LineShadowText` quebrava em duas linhas no título do recorde. Foi corrigida no design system.
- O axe acusou nomes diferentes do texto visível em “−15 s”, “+15 s” e nas fotos do cadastro.
- A revisão achou botões de 28 px no cabeçalho de Treinos no celular. O teste de 44 px passou a cobrir a aba.

Da revisão independente do PR, cada um com teste que falhava antes:

- No treino encerrado, a correção que falhou sumia ao concluir a edição, e o resultado somava um valor que a API não tinha. O aviso passou para o resultado, os números são os salvos, e sair com algo por salvar pergunta ou avisa.
- A nova tentativa ao voltar a conexão só valia com a tela do treino aberta. Agora vale enquanto a página estiver aberta.
- Depois de um conflito, salvar um exercício próprio apagava a foto incluída em outro aparelho. Agora só sai a foto que a pessoa viu e removeu. Os campos não tocados também seguem a API.
- Corrigir ou remover uma série de treino encerrado, sair do treino ao vivo e mudar a nota fixa deixavam valores antigos em outras telas.
- Os testes novos mostraram mais um: “Editar”, na demonstração, podia falhar com “CancelledError”. Fechar a demonstração cancelava a leitura que abre o formulário, quando a API demorava mais que a animação.

### Comandos

| Comando | Resultado |
| --- | --- |
| `bun run lint` e `tsc -p tsconfig.typecheck.json` | 0 erros; os mesmos 19 avisos de Fast Refresh da `main` |
| `bun run test`, com Node 22.24.0, em 3 partes ao mesmo tempo | 823 testes, 0 falhas |
| `bun run build`, com a variável ligada e desligada | concluídos |
| `bun run test:a11y` | 168 testes: 158 aprovados, 0 falhas, 10 ignorados pelo próprio spec. Depois da revisão independente, as telas da Saúde e dos treinos rodaram de novo: 85 aprovados, 3 ignorados |
| `bun run test:visual`, na imagem Linux amd64, desktop e celular em contêineres separados | 300 testes: 286 aprovados, 0 falhas, 14 ignorados pelo próprio spec. Depois dos últimos ajustes, `health-*` rodou de novo: 56 aprovados. O mesmo depois da revisão independente, com 4 imagens novas e nenhuma das antigas alterada |
| `scripts/e2e.sh` | 126 testes: 100 aprovados, 24 ignorados e 2 falhas de `project-timeline.spec.ts:44`, que já existem na `main`. Os de `workouts.spec.ts` e `health.spec.ts` passam em 1440 e 390 px |
| `workouts.spec.ts` e `health.spec.ts`, 4 vezes seguidas com a API real | 32 aprovados, 0 falhas. Depois da revisão independente, 2 vezes seguidas: 16 aprovados. O E2E agora corrige sem conexão um treino encerrado |
| `check-docs-links.py` e os testes dele | 0 erros, 8 testes |

A API não mudou, então os testes Maven não foram repetidos aqui. O CI do PR os executa.

Na primeira rodada do E2E completo, com outras suítes ao mesmo tempo, dois testes da Saúde falharam. Nos dois a causa era o teste. Um procurava o botão da série atrás da comemoração aberta. No outro, o aviso de água ficava sob o ponteiro e cobria o botão seguinte. Os testes foram corrigidos e repetidos.

### Lacunas

- “Melhor série” considera os últimos 12 meses, pois `/health/evolution` aceita até 366 dias.
- O plano de séries da ficha escolhe entre as combinações do protótipo, mais a atual. A API aceita outras.
- Excluir um exercício próprio não está na tela.
- A lupa da biblioteca tem 40 px no celular. Ela é o componente de busca do cabeçalho de todo o app.
- `project-timeline.spec.ts:44` continua falhando em alguns dias, como descrito na #327.
- A busca da biblioteca vai em `?q=` no pedido à API, como no contrato da #323. Ela não entra no endereço da página.
- Leitor de tela real, aparelho físico e Screen Wake Lock em aparelho não foram usados.
- A produção continua sem a Saúde até o dono ligar a variável no build de deploy.

## #329 — Dieta: Cardápios com Check, Busca, Refeições Salvas e Lançamento Rápido (01/01/2027)

- **Aprovações:** protótipo aprovado pelo dono em 28/12/2026. Sem migração e sem dependência nova. O contrato cresceu em três pontos, só de leitura, aprovados na coordenação: `GET /health/foods/recent`, e `baseAmount`, `baseNutrition` e `portions` em cada alimento da refeição salva.
- **Entrega:** aba Dieta em `/health/nutrition`, nos quatro lugares do contexto: dia com check por refeição, ajuste só no dia, `+ Adicionar`, editor de cardápios, refeição com foto, lançamento rápido, alimento próprio e água. O contexto continua desligado por padrão. As regras das telas estão no [guia](../guides/health-screens.md#dieta).

### Critérios e provas

Os testes da tela ficam em `apps/client/src/__tests__/`: `health-diet.test.tsx` (tela), `diet-writer.test.ts` (fila) e `diet-rules.test.ts` (contas). O E2E é `e2e/diet.spec.ts`, com a API real, em 1440 e 390 px.

| Critério | Prova |
| --- | --- |
| Paridade com o protótipo | Capturas lado a lado e lista de diferenças abaixo |
| O dia abre com o cardápio do dia da semana | tela: `abre com o cardápio do dia da semana, as metas e o que já foi marcado`; E2E |
| Marcar e desmarcar mudam calorias e macros na hora | tela: `marcar conta na hora, sem esperar a rede, e desmarcar volta ao total`; E2E |
| Trocar, tirar e adicionar valem só no dia, com Desfazer, sem tocar no cardápio | tela: `remover e desfazer, sem tocar no cardápio`, `trocar um alimento abre a busca no lugar dele`, `abre com os recentes, soma o que entrou e desfaz tudo de uma vez ao fechar`; E2E |
| Trocar o cardápio do dia mantém o que foi respondido | tela: `trocar o cardápio do dia mantém o que foi marcado, e desfazer devolve`; E2E |
| Dia que passou pode ser aberto e respondido | E2E: abre o dia anterior, escolhe um cardápio, marca e recarrega; contas: `abre de 1900 a um ano daqui e recusa o que não é um dia` |
| Passar da meta é neutro | tela: `passar da meta é um número neutro em âmbar, nunca um erro` |
| `+ Adicionar` abre com recentes e mais usados | tela: `abre com os recentes…`; API: `HealthRecentFoodsPostgresTest` |
| A prévia muda com a porção e é igual ao que fica salvo | tela: `a porção muda a prévia e o que fica salvo é igual a ela`, `a quantidade muda na porção do item, com a prévia igual ao que fica salvo`; contas: `bate com a conta decimal exata em todo o intervalo de quantidades de tela` |
| Refeição salva com e sem foto entra no dia e no cardápio | tela: `cria com foto; a foto que falha não perde a refeição nem cria outra`, `cria um cardápio, avisa de qual ele tira o dia…`; E2E com envio real da foto |
| Editar ou excluir a refeição não muda dia registrado | tela: `entra como um item só e excluir não muda o dia`; E2E |
| Foto inválida ou que falha avisa e mantém o que foi preenchido | tela: `cria com foto; a foto que falha não perde a refeição nem cria outra` |
| Open Food Facts fora do ar mostra o que há no Oriens, com aviso discreto | tela: `busca sem o Open Food Facts enquanto digita e completa ao confirmar, sem pôr o termo no endereço`; imagem `diet-add-partial` |
| Clique duplo e resposta perdida não duplicam | tela: `o clique duplo no check não marca e desmarca`, `o item que não chegou não conta como adicionado e repete a mesma chave`, `cadastra um alimento uma vez só, mesmo com a resposta perdida, e já adiciona` |
| A última escolha da pessoa vale quando a anterior falha a caminho | tela: os 8 testes de `a última escolha da pessoa vale quando a anterior falha a caminho`; fila: os 6 de `a última resposta da pessoa vale`; E2E com a resposta perdida depois de chegar à API |
| Falha de gravação sempre à vista, também fora da tela | tela: `uma marcação que falha sai do total, diz qual refeição foi e pode ser tentada de novo`, `o que falhou continua à vista em outro dia e avisa depois de sair da tela`; fila: 16 testes; E2E com queda de rede no check |
| Conflito de versão e 404 visíveis | tela: `conflito de versão mostra o dia como está e só repete se a pessoa quiser`, `no conflito guarda o que foi mexido e manda os itens com os ids de agora`, `no conflito que não consegue reler, não diz que trouxe o que mudou`, `um cardápio excluído em outro lugar pode ser salvo como outro` |
| Porção salva que não existe mais | tela: `pede outra porção quando a salva não existe mais, sem perder a quantidade nem os outros itens` |
| Sem registro, sem meta e sem cardápio são diferentes de zero | tela: `sem registro, sem meta e sem cardápio são diferentes de zero` |
| Vazio, carregando e erro no dia, no editor e na busca | tela: `carregando e erro têm a sua tela, e o erro tenta de novo`, `uma data impossível no endereço tem saída`, `busca vazia leva o nome para o lançamento rápido…`; imagens da regressão visual |
| Crédito das fontes em toda lista | tela: `credita as fontes também quando só há refeições salvas na lista` |
| Teclado, foco, rótulos e ARIA; alvos de 44 px | axe nas telas e diálogos da Dieta, nos quatro projetos, e `a Dieta e os seus diálogos têm alvos de ao menos 44 px no celular` |
| Regressão visual em 1440 e 390 px, claro e escuro | `e2e/visual/health-diet.spec.ts`, 68 imagens |
| Dono e 404 entre contas, consultas em lote | API: `HealthRecentFoodsPostgresTest`, `HealthSavedMealsPostgresTest` e a matriz de acesso |

### Protótipo e app

Em cada par, o protótipo vem à esquerda. Os dados são sintéticos.

| Tela | 1440 claro | 1440 escuro | 390 claro | 390 escuro |
| --- | --- | --- | --- | --- |
| Dia com o almoço aberto e refeições salvas | [captura](../screenshots/health/329-dia-e-refeicoes-1440-light.png) | [captura](../screenshots/health/329-dia-e-refeicoes-1440-dark.png) | [captura](../screenshots/health/329-dia-e-refeicoes-390-light.png) | [captura](../screenshots/health/329-dia-e-refeicoes-390-dark.png) |
| Adicionar e porção | [captura](../screenshots/health/329-adicionar-1440-light.png) | [captura](../screenshots/health/329-adicionar-1440-dark.png) | [captura](../screenshots/health/329-adicionar-390-light.png) | [captura](../screenshots/health/329-adicionar-390-dark.png) |
| Lançamento rápido e alimento próprio | [captura](../screenshots/health/329-lancar-e-cadastrar-1440-light.png) | [captura](../screenshots/health/329-lancar-e-cadastrar-1440-dark.png) | [captura](../screenshots/health/329-lancar-e-cadastrar-390-light.png) | [captura](../screenshots/health/329-lancar-e-cadastrar-390-dark.png) |
| Editor de cardápio e refeição salva | [captura](../screenshots/health/329-cardapio-e-refeicao-1440-light.png) | [captura](../screenshots/health/329-cardapio-e-refeicao-1440-dark.png) | [captura](../screenshots/health/329-cardapio-e-refeicao-390-light.png) | [captura](../screenshots/health/329-cardapio-e-refeicao-390-dark.png) |

| Diferença | Motivo |
| --- | --- |
| Sem leitor de código de barras | É da #334 |
| “Recentes e mais usados” no lugar de “Recentes e favoritos” | Favorito não foi aprovado: a lista vem do que a pessoa comeu e criou |
| Refeições salvas também em “Buscar” | A API as devolve na busca e nos recentes |
| Crédito das fontes e origem em cada item; TBCA não é citada | Licenças da TACO e do Open Food Facts; a TBCA não entra no app |
| Nutriente não informado é “—”, com “Soma parcial”; macro vazio também é “—” | Desconhecido não é zero |
| No item do dia, só a quantidade muda; para outra porção, “Trocar”, dito na tela | O registro é uma cópia e não guarda as outras porções do alimento |
| Porção escolhida em uma lista, com a caseira ou gramas | A API oferece mais de uma porção |
| Quantidade digitada nos editores, em vez de uma lista de múltiplos; na refeição salva, com a porção ao lado | Aceita qualquer quantidade e outra porção |
| Ao abrir a porção, a busca some e “Voltar” a traz de volta com o que foi digitado | Cabe no celular com o teclado aberto |
| Editores de cardápio e de refeição abrem em diálogo próprio, com descrição e “Cancelar” | Não perdem o que estava aberto; componentes do app |
| No celular, a gaveta fecha por gesto, “Cancelar” ou “Concluir”, sem X | Componente do app |
| Calendário no nome do dia, e dias por vir, que só trocam de cardápio | Pedido da tarefa e regra da API |
| Avisos “Não salva”, com repetir e descartar | Falha de gravação não existe no protótipo |
| Excluir pede confirmação | Padrão do app |
| “Editar” na porção do alimento próprio | A API permite, e o protótipo não tinha caminho |
| Água como “1,75 L / 3 L” | Mesmo formato do Resumo |
| Um passo do tour, e não uma barra flutuante de abas no celular | Navegação do Oriens |
| Alguns alvos maiores no celular | Ao menos 44 px, pedido da tarefa |

Algumas somas diferem do protótipo em 1 kcal, como o almoço, 658 e 657: o app soma os valores exatos e só arredonda no fim.

### Achados corrigidos

- O endereço era `/health/diet`, e a spec define `/health/nutrition`. Foi corrigido antes do PR.
- O crédito sumia quando a lista só tinha refeições salvas, e no cardápio ou na refeição ainda não salvos. Dois testes cobrem.
- Depois de um conflito, três formulários diziam ter trazido o que mudou mesmo quando a releitura falhava ou o registro já não existia.
- O axe acusou nomes diferentes do texto visível e um aviso com papel errado dentro de uma lista. O teste de 44 px acusou alvos menores no seletor de dia, no check e nas quantidades.

Da revisão independente do PR, cada um com teste que falhava antes:

- Uma mudança que falhava a caminho ficava na fila mesmo com outra mais nova da mesma refeição, do cardápio do dia ou do mesmo item. Ao voltar a conexão, ela ia por cima da escolha mais nova. Agora ela sai da fila, e a nova relê o dia antes de ir.
- No mesmo fluxo, a segunda mudança de quantidade acusava um conflito que não existia, e uma mudança de outro aparelho seria desfeita sem perguntar. Os dois casos têm teste.
- Depois de um conflito, a refeição salva escondia a foto que outro aparelho tinha posto. Ela usa agora a mesma regra do exercício próprio. Sem outra mudança na tela, um aviso mostra a foto nova antes de fechar.
- Trocar a porção de um item da refeição salva mantinha o número: 150 g viravam 150 conchas.
- A prévia mostrava calorias com decimal.
- O `diet.spec.ts` recarregava a página antes de a gravação sair, o que o navegador perguntaria a uma pessoa, e falhava conforme o tempo. Agora ele espera a fila esvaziar.

### Comandos

| Comando | Resultado |
| --- | --- |
| `bun run lint`, com a verificação de tipos | 0 erros; os mesmos 19 avisos da `main` |
| `bun run test`, com Node 22.24.0 | 885 testes, 0 falhas |
| `bun run build`, com a variável ligada e desligada | concluídos; a tela só está no build com a variável |
| `bun run test:a11y` | 216 testes: 203 aprovados, 0 falhas, 13 ignorados pelo próprio spec |
| `bun run test:visual`, na imagem Linux amd64, desktop e celular em contêineres separados | 316 testes: 300 aprovados, 14 ignorados pelo próprio spec e 2 com tempo esgotado ao abrir a primeira página, com outras suítes ao mesmo tempo. O spec dos dois, `entertainment-collections`, rodou de novo nos quatro projetos: 16 aprovados |
| `scripts/e2e.sh` | 130 testes: 106 aprovados, 0 falhas, 24 ignorados pelo próprio spec. `diet.spec.ts` também rodou 2 vezes seguidas: 8 aprovados |
| `./mvnw test`, sem as três classes do MCP | 1173 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh` | 143 testes, 0 falhas, 9 ignorados |
| `check-docs-links.py` e os testes dele | 0 erros, 8 testes |

Depois da revisão independente, sem mudança na API:

| Comando | Resultado |
| --- | --- |
| `bun run lint`, com a verificação de tipos | 0 erros; os mesmos 19 avisos |
| `bun run test`, com Node 22.24.0 | 903 testes, 0 falhas |
| `bun run build`, com a variável ligada e desligada | concluídos |
| `bun run test:a11y`, telas da Saúde | 84 testes: 78 aprovados, 0 falhas, 6 ignorados pelo próprio spec |
| `bun run test:visual health-`, na imagem Linux amd64 | 72 testes: 68 iguais; os 4 de `diet-item` mudaram só no número das calorias, e as imagens foram atualizadas |
| `scripts/e2e.sh diet.spec.ts health.spec.ts workouts.spec.ts --repeat-each=3` | 36 aprovados, 0 falhas |

### Lacunas

- O item de um dia ou de um cardápio só muda de porção pela busca, em “Trocar”.
- “Mais usados” conta as refeições marcadas no último ano. Um alimento só planejado não entra.
- O E2E pede a busca sem o Open Food Facts, para não depender da fonte nem consumir o limite dela. O aviso de resultado parcial é coberto por teste de tela e imagem.
- O aviso de refeição sem resposta depende da central de notificações do dono.
- Leitor de tela real, aparelho físico e câmera não foram usados.
- A produção continua sem a Saúde até o dono ligar a variável no build de deploy.

## #330 — Evolução Unificada: Treino × Dieta × Peso, PRs e Volume (01/01/2027)

- **Aprovações:** protótipo aprovado pelo dono em 28/12/2026. Sem migração e sem dependência nova. O contrato cresceu em um ponto, aprovado na coordenação: `source` e `id` do exercício em cada item de `records`. O mapa de 52 semanas e as barras por músculo entram juntos, também por decisão da coordenação.
- **Entrega:** aba Evolução em `/health/evolution`, nos quatro lugares do contexto, com o atalho do Resumo funcionando. Tem quatro números, síntese, gráfico em três faixas, força e carga por exercício, séries por músculo, mapa de treinos, pesagens editáveis e **Editar metas**. O contexto continua desligado por padrão. As regras das telas estão no [guia](../guides/health-screens.md#evolução).

### Critérios e provas

Os testes da tela ficam em `apps/client/src/__tests__/`: `health-evolution.test.tsx` (tela) e `evolution-rules.test.ts` (regras). O E2E é `e2e/health-mvp.spec.ts`, com a API real, em 1440 e 390 px.

| Critério | Prova |
| --- | --- |
| Paridade com o protótipo | Capturas lado a lado e lista de diferenças abaixo |
| O dia em foco aparece nas três faixas, por mouse, toque e teclado | tela: `mostra o mesmo dia nas três faixas pelo ponteiro…`, `percorre os dias pelo teclado e diz os três valores juntos`; E2E com as setas |
| Dia sem registro é ausência, nunca zero | regras: `separa ausência de um dia registrado com zero`; tela: `…diz a ausência, nunca zero`; E2E: dia sem nada é lido como “sem registro” |
| O gráfico confere com as médias da API | tela: `usa a média da API e avisa a soma parcial`; E2E: com um só dia encerrado, a média da API é igual ao ponto do gráfico |
| Tendência em destaque, sem vermelho nem tom punitivo | tela: o primeiro teste recusa as classes destrutivas e negativas; imagens |
| A mesma entrada dá a mesma síntese; com poucos dados, ela diz | regras: os 4 testes de `síntese`, um por bloco e um de repetição; E2E: “São poucos registros” |
| Editar ou excluir pesagem atualiza tendência e gráfico | tela: `um duplo clique corrige uma vez…e relê gráfico, mapa, lista e Resumo`; E2E |
| Conflito de versão e 404 visíveis | tela: `no conflito mantém o que foi digitado, e o que não foi tocado segue a API`, `se ela já foi excluída, diz e não deixa salvar`, `pergunta antes de excluir; no conflito pede de novo, com a versão nova` |
| Falha de gravação não parece salva | tela: `numa queda nada parece salvo; um peso fora da faixa nem é enviado` |
| Editar metas mostra o plano antes de salvar | tela: `abre com o que está salvo, mostra o plano antes de salvar e não registra pesagem`; E2E confere a versão do perfil antes e as calorias depois |
| Calorias à mão, prévia atrasada e 409 nas metas | tela: `respeita as calorias ajustadas à mão…`, `voltar para a sugestão vale também depois de mudar outra resposta`, `as calorias digitadas agora valem mais que as salvas…`, `a prévia atrasada não entra no lugar da mais nova`, `no 409 mantém o que foi digitado e salva com a versão nova` |
| Períodos pelo dia da API, até 366 dias | regras: `contam os dias até o dia da API…`, `um ano nunca passa dos 366 dias…, nem com 29 de fevereiro` |
| A resposta do período anterior não entra no lugar | tela: `o período fica no endereço, e a resposta atrasada do anterior não entra no lugar` |
| Exercício excluído, sem carga e com nome repetido | tela: `procura um exercício, inclusive o próprio já excluído e o sem carga`; regras: `casa o recorde pela origem e pelo id, não pelo nome`; API: `eachRecordSaysWhichExerciseItIsOf` |
| Exercício feito ora com carga, ora sem | tela: `sem carga na primeira sessão…`, `…numa do meio…`, `…na última sessão…` e `só uma sessão com carga…` |
| A virada do dia não mexe em diálogo aberto | tela: `Pesar mantém o que foi digitado e grava na data que mostra` e `Editar metas continua no mesmo passo, sem pedir o peso`, com a leitura nova atrasada, recusada e sem o dia |
| Mapa com regra de tom testada | regras: `o tom vem do quarto do dia de maior volume…`, `só com treinos sem carga, os dias ainda aparecem`; tela: `o mapa tem uma parada de Tab…` |
| O mapa não atrasa a tela | tela: `no celular o mapa só é lido quando a aba Ritmo abre`, `em um ano, o mapa aproveita a leitura da tela` |
| Alternativa em texto, sem depender só de cor | `slider` com os valores em texto, tabela de treinos e rótulo em cada dia do mapa; recorde marcado como “PR” na tabela |
| Vazio, carregando e erro | tela: `conta vazia…`, `erro com nova tentativa…`; imagens dos três estados |
| Teclado, foco, rótulos e ARIA; alvos de 44 px | axe na tela e no diálogo, nos quatro projetos, e um teste de 44 px no celular para a Evolução |
| Regressão visual em 1440 e 390 px, claro e escuro | `e2e/visual/health-evolution.spec.ts`, 34 imagens |
| E2E do MVP inteiro | `health-mvp.spec.ts`: primeiros passos, tour, treino, refeição, pesagem, Resumo, Evolução, correção, exclusão e metas |
| Dono e consultas em lote | API: `eachRecordSaysWhichExerciseItIsOf` com duas contas e `aYearOfRecordsNeedsNoMoreQueriesThanAWeek`, da #326 |

### Medição do ano inteiro

`GET /health/evolution` com 366 dias de registros e treino em 4 dias de cada 7, com 6 exercícios de 4 séries, no MockMvc com PostgreSQL 17: 109 a 176 ms e 417 KB de JSON, ou 17 KB comprimido. Os dados são repetitivos, então a compressão real é menor. Em 30 dias, 32 ms e 40 KB. O tempo inclui ler e comprimir a resposta no teste. O mapa usa essa leitura à parte e não segura o resto da tela.

### Protótipo e app

Em cada captura, o protótipo vem à esquerda. Os dados são sintéticos.

| Tela | 1440 claro | 1440 escuro | 390 claro | 390 escuro |
| --- | --- | --- | --- | --- |
| Evolução em 30 dias | [captura](../screenshots/health/330-evolucao-1440-light.png) | [captura](../screenshots/health/330-evolucao-1440-dark.png) | [captura](../screenshots/health/330-evolucao-390-light.png) | [captura](../screenshots/health/330-evolucao-390-dark.png) |
| Abas Carga, Ritmo e Pesagens, em pares | — | — | [captura](../screenshots/health/330-abas-390-light.png) | [captura](../screenshots/health/330-abas-390-dark.png) |
| Metas, com a correção de pesagem no fim, que só existe no app | [captura](../screenshots/health/330-metas-e-pesagem-1440-light.png) | [captura](../screenshots/health/330-metas-e-pesagem-1440-dark.png) | [captura](../screenshots/health/330-metas-e-pesagem-390-light.png) | [captura](../screenshots/health/330-metas-e-pesagem-390-dark.png) |

| Diferença | Motivo |
| --- | --- |
| Síntese do período e séries por músculo | Pedidas pela spec; o protótipo não as tem |
| Cinco períodos também no celular, abaixo do cabeçalho | A spec pede `6m`, e cinco alvos de 44 px não cabem ao lado do título |
| Um ponto por dia, e não um por semana; volume por dia, com o nome do treino | Dados reais, nas mesmas datas das três faixas |
| “Hoje” no lugar de “Atual” e “Média diária” no lugar de “Calorias” | Dizem o que o número é |
| Volume médio com o número de treinos e a data de início, sem “+18%” nem “Progressão de carga” | A API não compara com outro período, e a média conta desde o primeiro treino |
| Progresso da meta contado do peso e da data do plano | É o começo que a API guarda |
| Força com nome inteiro, “Todos”, melhor de sempre e recordes; “Variação” no lugar de “Ganho líquido” | Pedido da tarefa, e a variação pode ser negativa |
| Carga com a coluna Volume e “PR”, sem “por halter” | Pedido da tarefa, e a API não diz se a carga é por halter |
| Mapa com “Sem treino” e tons em partes do maior dia, e não “Descanso” e “Treino intenso / PR” | A legenda só diz o que a regra faz |
| Mapa de segunda a domingo, com células de 44 px e rolagem no celular | Alvo de toque |
| Corrigir pesagem, paginação e confirmação ao excluir | Pedidos da tarefa e padrão do app |
| “Editar metas” quando elas existem, sem pedir o peso e com “Cancelar” | Uma pesagem nova e uma meta são coisas diferentes |
| Hoje com “Restam 1.190 kcal hoje”, sem comparar como dia encerrado | O dia ainda está em andamento |
| Medidas corporais fora | São da #333 |
| Menu do Oriens, e não a barra flutuante no celular | Navegação do app |

### Achados corrigidos

- A revisão de código achou três defeitos, cada um com teste que falhava antes. Com a leitura do período em erro ou a caminho, “Editar metas” tratava a conta como sem pesagem e pedia o peso. Perto da meta, a tela dizia “Faltam 0,0 kg”. O mapa ficava no último dia apontado depois que o mouse saía.
- O recorde casava pelo nome, que muda e se repete. Por isso a API passou a mandar `source` e `id`.
- O cartão de carga abria em um exercício sem carga. Agora abre no mais treinado que tem carga.
- O rótulo do primeiro mês podia sumir no mapa. A grade é a mesma do Calendário de atividade das Estatísticas, então a correção vale nos dois.
- A área de toque nova dos primeiros passos mudava a suavização do texto também no desktop. Ela vale só no celular.
- Cinco períodos, botões de diálogo e ordenação da tabela tinham alvos menores que 44 px no celular.

Da revisão do coordenador em `93eb6fe0`, cada um com teste que falhava antes:

- **Importante.** No exercício feito ora com carga, ora sem, a sessão sem carga virava “1RM de 0 kg”, e a variação e a carga caíam até zero. Ela agora só entra na tabela, com “—” e as repetições.
- **Menor.** A virada do dia fechava “Pesar” por dentro e apagava o peso digitado, e “Editar metas” passava a pedir o peso. O mesmo acontecia se a leitura do dia novo falhasse. Os dois diálogos agora ficam como estavam.
- **Menor.** Em “Editar metas”, voltar para a sugestão de calorias se perdia ao mudar outra resposta, e as calorias antigas reapareciam. As digitadas ali também se perdiam.
- **Detalhe.** Hoje era comparado com a meta como um dia encerrado.

### Comandos

| Comando | Resultado |
| --- | --- |
| `bun run lint`, com a verificação de tipos | 0 erros; os mesmos 19 avisos da `main` |
| `bun run test`, com Node 22.24.0 | 942 testes, 0 falhas |
| `bun run build`, com a variável ligada e desligada | concluídos; a tela só está no build com a variável |
| `bun run test:a11y` | 232 testes: 216 aprovados, 0 falhas, 16 ignorados pelo próprio spec |
| `bun run test:visual`, na imagem Linux amd64, um contêiner por projeto | 328 testes: 309 aprovados, 14 ignorados pelo próprio spec e 5 falhas. Duas eram da Evolução em erro: “Editar metas” passou a ficar desligado ali, e as duas imagens foram atualizadas. As outras três, no Diário do Entretenimento, no roadmap de Metas e no quadro, são de telas sem mudança e variaram de projeto entre duas rodadas com quatro contêineres emulados ao mesmo tempo. O Diário passou na segunda rodada, e os outros dois passaram nos quatro projetos em um contêiner só |
| `scripts/e2e.sh` | 132 testes: 108 aprovados, 0 falhas, 24 ignorados pelo próprio spec. `health-mvp.spec.ts` também rodou 2 vezes seguidas: 4 aprovados |
| `./mvnw test`, sem as três classes do MCP | 1174 testes, 0 falhas, 5 ignorados |
| `scripts/postgres-tests.sh` | 143 testes, 0 falhas, 9 ignorados |
| `check-docs-links.py` e os testes dele | 0 erros, 8 testes |

Depois da revisão do coordenador, sem mudança na API:

| Comando | Resultado |
| --- | --- |
| `bun run lint`, com a verificação de tipos | 0 erros; os mesmos 19 avisos |
| `bun run test`, com Node 22.24.0 | 956 testes, 0 falhas. Os da Saúde e das Estatísticas são 245 |
| `bun run build`, com a variável ligada e desligada | concluídos |
| `bun run test:visual health-`, na imagem Linux amd64 | 84 testes: 83 iguais e 1 falha de 32 pixels em `health-evolution-goals`, no celular claro, que passou ao rodar de novo com a mesma imagem. Só as 4 imagens do mês mudaram, pelo texto de hoje |
| `bun run test:a11y`, telas da Saúde, na imagem Linux amd64 | 144 testes: 135 aprovados, 0 falhas, 9 ignorados pelo próprio spec |
| `scripts/e2e.sh` com `health-mvp`, `health`, `diet` e `workouts` | 14 aprovados, 0 falhas |

**`test-visual` no CI, em `93eb6fe0`:** cancelado pelo limite de 25 minutos nas duas rodadas, sem teste falhando. As 314 comparações de imagem passaram nas duas, em 21m33s e 18m51s, contra 18m19s no PR anterior. O corte veio durante a acessibilidade, com 187 de 232 testes feitos na segunda. Na segunda rodada, os specs visuais da Saúde somaram 9 segundos a menos que no PR anterior, mesmo com a Evolução, e a acessibilidade ganhou 16 testes. O job do PR anterior já tinha levado 24m13s. O limite é uma decisão do dono.

**Imagem `health-evolution-goals` no celular:** ela tinha oscilado em 2 rodadas locais. A gaveta deixa à vista um fio da página, e a rolagem dependia do que já tinha carregado no primeiro clique: com a CPU lenta, parou em 1100 em vez de 785 em 1 de 12 vezes. O spec agora fixa a rolagem antes de abrir “Editar metas”, no ponto em que ela costumava parar, e a imagem de referência não mudou. Prova em Linux amd64, sem outro contêiner de teste ao mesmo tempo: `bun run test:visual health-evolution --repeat-each=5 --update-snapshots=none`, nos 4 projetos, com 60 aprovados e 0 falhas. A tolerância segue em zero pixel, e não há nova tentativa.

### Lacunas

- Girar o celular para uma largura a partir de 768 px com o diálogo de corrigir pesagem aberto fecha o diálogo, e o que foi digitado se perde. Nada é gravado.
- `project-timeline.spec.ts:44` continua podendo falhar em alguns dias do mês, como descrito na #327.
- Leitor de tela real e aparelho físico não foram usados. O toque foi simulado.

## Fechamento do MVP (#322 a #330)

**Provado.** O caminho inteiro funciona contra a API real, em 1440 e 390 px: primeiros passos, treino, refeição, pesagem, Resumo, Evolução, correção e metas. Cada escrita tem dono, versão ou chave de repetição, e recurso de outra conta responde 404. Nenhum dado de saúde vai para log, console, `localStorage` ou telemetria.

**Não provado.** Uso em aparelho físico, com leitor de tela real e com a tela sempre acesa durante o treino. Anos de treino de uma pessoa real: as medições usam dados gerados. A volta para a versão anterior com dados de Saúde gravados não foi ensaiada.

**O que o dono precisa fazer antes do deploy:**

1. Provar o par de rollback. Entre a `v1.12.0` e esta versão há as migrações V30 a V34, então vale a prova com banco do [guia de deploy](../guides/deploy.md#falha-e-rollback). Sem ela, apagar a variável do par. O risco conhecido da volta está nas lacunas da #324 e da #326.
2. Instalar o vhost do Nginx desta versão, que aceita as fotos acima de 1 MB (#323).
3. Ligar `VITE_HEALTH_ENABLED=true` no build de deploy. É uma mudança em `.github/workflows/`, que não estava liberada. Sem ela, a API vai ao ar e a Saúde não aparece.
4. Decidir se informa `OPEN_FOOD_FACTS_CONTACT`, o contato que a fonte pede (#325).

O aviso de refeição sem resposta continua dependendo da central de notificações do dono. Ficam para as próximas fatias o código de barras (#334), o cardio e as medidas (#333).

## Fatia 2: proposta visual e regras (#332 e #333)

Só documentação e protótipo; nada em `apps/` mudou. **Aguarda a aprovação do dono.** As regras estão em [regras de contagem](2026-12-25-health-slice2-rules.md), e as capturas, em `docs/screenshots/health/43-*.png`.

**Como abrir:** no [protótipo](prototypes/saude), ligue “+ Preview Fatias 2–3”. “Cardio e medidas”, na mesma barra, alterna entre com dados, vazio, carregando e erro. A prévia da Fatia 3 não mudou.

| Verificação, em 1440 e 390 px | Resultado |
| --- | --- |
| `bunx tsc -b` e `bunx vite build` no protótipo | concluídos |
| Exemplos de progressão, drop set e ordem do superset, por script sobre as funções do protótipo | iguais aos das regras |
| Roteiro no navegador: usar, desfazer e ignorar sugestão; volta do superset com 4 e 3 séries; primeira vez; drop set; fim do treino; ficha; cardio; medidas | passou nos dois tamanhos, sem erro no console |
| Juntar, tirar, trocar no meio da volta e criar drop set durante o treino | passou em 1440 px |
| Teclado: usar sugestão, trocar no superset, registrar cardio e foco de volta ao botão | passou em 1440 px |
| Alvos dos controles novos no celular | 44 px, menos “Não” do drop set na ficha, com 43 de largura |
| Protótipo com a prévia desligada contra o da `main`, em 7 telas | mesmo texto, fora o relógio; restaram diferenças de poucos pixels em algumas imagens |

As fotos de exercício, sem licença, foram bloqueadas na captura. Os dados são sintéticos.

**Mudança no protótipo fora da prévia:** trocar um exercício no meio do treino agora guarda as séries feitas no original, como o app já faz.

**Lacunas:** sem aparelho físico nem leitor de tela real. Os controles antigos da ficha seguem com 40 px no celular. Os roteiros não foram versionados.

## #332 — Progressão, supersets e drop sets: API (02/01/2027)

- **Entrega:** migração [`V35`](../../apps/api/src/main/resources/db/migration/postgresql/V35__health_progression.sql), só com colunas novas, [contrato](2026-12-25-health-design.md#contrato-de-progressão-supersets-e-drop-sets-332), OpenAPI e tipos do cliente. **A tela vem em outro PR**, depois da aprovação visual. As regras ainda esperam o aval do dono.

### Critérios e provas

| Critério | Prova |
| --- | --- |
| Todos os exemplos de progressão, e progredir, manter e sem histórico em cada regra | `LoadSuggestionTest` (22 casos); pela API, `theSuggestionComesBesideTheSetsAndNeverChangesThem` e `theLinearRuleGoesUpFromTheBottomOfTheRange` |
| Sem RIR, só as repetições decidem; falha vale 0 | `LoadSuggestionTest` |
| A sugestão não entra nas séries nem muda durante o treino; aquecimento e séries além do plano ficam fora | `theSuggestionComesBesideTheSetsAndNeverChangesThem` |
| Configuração copiada no início | `theSessionKeepsTheProgressionItStartedWith`, `anExerciseChosenDuringTheWorkoutHasNoSuggestion` |
| Drop set: 1.170 kg e 1 série em sessão, histórico, Resumo, fadiga e Evolução | `itIsOneSetWithTheVolumeOfEveryStage` |
| 1RM de 101,3 kg, só da primeira etapa | `onlyTheFirstStageMakesARecord` |
| Preenchimento 60 → 47,5 → 37,5 e pela última vez | `SetDropTest`, `theRoutinePlansThemFromTheLastTimeOrWithTwentyPercentLess` |
| Uma gravação por série, com versão e reenvio | `theStagesAreSavedWithTheirSet`, `anInvalidDropSetIsRefused` |
| Superset de vizinhos, 2 ou mais, na ficha e na sessão; 935 kg e 1 série para cada | `SupersetTest`, `aRoutineOnlyTakesNeighboursAndASessionStartsWithThem`, `eachSetCountsForItsOwnExercise` |
| Reordenar, adicionar, trocar com séries feitas, remover e encerrar | `theSessionChangesItsOrderAndItsSupersetsAndNotTheRoutine`, `swappingStaysInTheSupersetAndRemovingEndsTheOneThatIsLeftWithOne`, `theSupersetsFollowWhatLeavesTheHistoryAndTheLibrary` |
| Mudar os supersets enquanto 6 séries são gravadas | `changingTheSupersetsWhileSetsAreSavedLosesNothing` |
| 404 entre contas, `If-Match` e `Idempotency-Key` | `theMethodsAreGuardedLikeTheRestOfTheRoutine`, `anIncompleteOrInvalidArrangementIsRefused`, `theStagesAreSavedWithTheirSet` |
| Chave de criação enviada antes da atualização continua valendo | `aBodyWithoutTheMethodsIsReadAsBeforeThem` |
| Nenhum número muda sem os recursos | `theMethodsChangeNoNumberOfTheWorkouts`: linhas gravadas só com as colunas da V34 dão os mesmos números das gravadas agora, em histórico, recorde, fadiga, Resumo e Evolução. Nenhum teste anterior foi alterado |
| Consultas com 1 e 30 exercícios | `oneExerciseOrThirtyReadInTheSameNumberOfQueries`: sessão 11, ficha 10 e histórico 5, nos dois casos |
| Volta para a versão anterior | Os testes `Health*PostgresTest` e `AccountDeletionPostgresTest` da `main` em `06a0db06`, com a `V35` aplicada: 331 testes, 0 falhas. O que ela deixa fora das regras: `whatThePreviousVersionLeavesIsNeverReadAsASuperset`, `whatThePreviousVersionWritesCanStillBeRead` |

### Comandos

| Comando | Resultado |
| --- | --- |
| `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest'` com `-DforkCount=3` | 1.260 testes, 0 falhas, 5 pulados, que dependem de variável de ambiente |
| `scripts/postgres-tests.sh` | 143 testes, 0 falhas, 9 pulados pelo mesmo motivo |
| `bun run lint`, `bun run test` e `bun run build`, com Node 22 | lint sem erros, com 26 avisos; arquivos de teste: 101 passed (101); testes: 1007 passed (1007); build concluído |
| `python3 -B scripts/check-docs-links.py` e o teste dele | 0 erros |

### Lacunas

- A ordem da volta e o descanso não têm prova aqui: são da tela.
- Corrigir uma sessão anterior durante um treino muda a sugestão dele, porque ela é calculada na leitura.
- A volta foi ensaiada com os testes da versão anterior sobre o banco migrado, não com um deploy.
