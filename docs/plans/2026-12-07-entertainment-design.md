# Lazer: módulo unificado de filmes, séries, animes, jogos e livros

Spec de 07/12/2026 para o objetivo #20 do projeto Oriens, “Entretenimento: módulo unificado de filmes, séries, animes, livros e jogos”.
Estado: aprovada pelo dono em 08/12/2026, com o protótipo visual aprovado. A aprovação encerra a tarefa #148.

O módulo aparece no app como **Lazer**. Ele reúne em um só lugar o catálogo de cinco tipos de mídia, vindo de APIs externas, e o tracking pessoal: progresso, ciclos de consumo, histórico, estatísticas, lançamentos e um sorteio do que consumir. As decisões abaixo saíram da sabatina com o dono. Cada uma traz o motivo.

## O que já funciona

O Oriens ainda não tem nada de entretenimento. A tela, a API e os dados são todos novos. O módulo reaproveita os padrões que já existem:

- **Posse.** [`WorkOwner`](../../apps/api/src/main/java/com/oriens/oriens_api/security/WorkOwner.java) resolve o dono no controller. As consultas filtram por dono, e recurso alheio responde 404 ([segurança](../conventions/backend/security.md)).
- **Concorrência e idempotência.** `@Version` com `If-Match`, lock pessimista ordenado para operações que leem e decidem sobre vários registros, e `Idempotency-Key` nas criações, como em [`WorkCreationService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/WorkCreationService.java) ([persistência](../conventions/backend/persistence.md)).
- **Jobs agendados.** `@Scheduled` com `@SchedulerLock` (ShedLock, D104), provado por [`SchedulerLockPostgresTest`](../../apps/api/src/test/java/com/oriens/oriens_api/work/SchedulerLockPostgresTest.java).
- **Shell.** Os contextos do rail ficam em [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts). O breadcrumb e o nome da seção vêm de [`AppHeader.tsx`](../../apps/client/src/components/common/AppHeader.tsx). Filtros e ações vão para [`HeaderActions`](../../apps/client/src/components/common/HeaderActions.tsx). Subpáginas são itens da sidebar, nunca abas. O rail usa ícones Phosphor com `weight: 'fill'` ([`AppContextRail.tsx`](../../apps/client/src/components/layout/AppContextRail.tsx)).
- **UI.** shadcn em [`components/ui`](../../apps/client/src/components/ui/) (`chart`, `slider`, `toggle-group`, `sheet`, `dialog`, `empty`, `skeleton`, `progress`, `calendar`), Recharts, TanStack Query, react-hook-form e zod ([componentes](../conventions/frontend/components.md), [dados](../conventions/frontend/data.md)).
- **Banco.** A última migração na `main` é a `V20__goals_and_milestones.sql`. Hibernate roda com `ddl-auto=validate`.
- **HTTP externo.** A API ainda não chama nenhum serviço externo e não tem biblioteca de cache.
- **CSP.** [`ops/nginx/oriens.conf`](../../ops/nginx/oriens.conf) define só `frame-ancestors 'none'`. Não existe restrição de `img-src`, então as capas carregadas direto das CDNs funcionam sem mudar o Nginx.

O **zugaming** (projeto separado, só de jogos) serve apenas de **referência de experiência**: estados `WANT_TO_PLAY/PLAYING/COMPLETED/DROPPED`, nota de 1 a 10, review, data de conclusão e horas jogadas. **Os dados dele não serão migrados.** O objetivo 19 foi absorvido por este módulo.

## Escopo

As funcionalidades entram em quatro objetivos sequenciais no Oriens, cada um com a sua branch de integração.

**MVP: objetivo #20, “Lazer — MVP: catálogo, tracking, Resumo, Escolher e Lançamentos”**

1. Contexto **Lazer** no rail, com o ícone `Popcorn` (Phosphor, peso `fill` do rail) e as rotas em `/entertainment`. Itens da sidebar no MVP: **Resumo**, **Minha lista**, **Buscar** e **Lançamentos**. O detalhe do item tem rota própria. Um rodapé de atribuição às fontes aparece em todas as telas do Lazer.
2. **Catálogo** de filmes e séries (TMDB), animes (TMDB, recortado em temporadas japonesas pelo anime-lists), jogos (IGDB) e livros (Google Books), com **busca unificada**.
3. **Tracking**: biblioteca pessoal com quatro estados, ciclos de consumo e registros de consumo, com o progresso recalculado a partir dos registros. Inclui o checklist de episódios (próximo, individual, “até aqui”, temporada inteira, desmarcar), sessões de jogo e de leitura, conclusão de filme, nota, anotações, **favoritar**, **fixar** e o indicador **Aguardando lançamento**.
4. **Ações rápidas** em cards, listas e detalhe.
5. **Resumo** como tela inicial: Continue de onde parou, indicadores pessoais e os gráficos do MVP, com filtro de período.
6. **Minha lista** com filtros e ordenação pessoais.
7. **Escolher o que consumir**: um sorteio filtrado sobre a biblioteca.
8. **Lançamentos** (#149): calendário com as visões **Em alta** e **Minha lista**, incluindo o próximo episódio das séries e dos animes em andamento.

**Fatia 2: objetivo #29, “Lazer — Fatia 2: Histórico e reconsumo”**

- Página **Histórico** (diário) com filtros por período, tipo e título, e com edição de data e exclusão de registros.
- **Reconsumo**: iniciar um novo ciclo (Reassistir, Rejogar ou Reler) e comparar ciclos no detalhe.
- Gráficos do Resumo que dependem de histórico ou de normalização: gêneros mais consumidos, evolução do backlog e mídias mais revisitadas.

**Fatia 3: objetivo #30, “Lazer — Fatia 3: Coleções e descoberta”**

- **Coleções** personalizadas, com vários tipos de mídia, ordem manual e mosaico de capas. O Escolher ganha o filtro por coleção.
- **Painel de filtros de descoberta** no Buscar, contextual por fonte.

**Fatia 4: objetivo #31, “Lazer — Fatia 4: Onde consumir e enriquecimento”**

- **Onde consumir**: streaming via TMDB/JustWatch (BR), lojas e plataformas do IGDB e links de compra do Google Books.
- Franquia, obras relacionadas e trailers de filmes, séries e animes; time-to-beat e lojas de jogos; citações e trechos de livros.

**Fora de escopo**

- **MCP** do módulo.
- Migração de dados do zugaming.
- **Audiolivros**: exigiriam outra unidade de progresso, e o Google Books não informa a duração.
- Estado `ON_HOLD` (“Pausado”).
- Ordem manual dos itens fixados.
- Editor rico nas anotações.
- Índice próprio do catálogo externo.
- O botão “Comparar” da referência de filtros.
- As fontes **AniList**, **MyAnimeList** e **Kitsu**: os motivos estão em [Alternativas e decisão](#alternativas-e-decisão).

## Alternativas e decisão

| Tema | Decisão | Alternativas descartadas e motivo |
| --- | --- | --- |
| Arquitetura | **Ports e adapters** no pacote `entertainment/`, organizado por funcionalidade (`domain`, `application`, `adapter/<fonte>`, `web`). Cada fonte fica isolada no próprio pacote, e uma propriedade escolhe o adapter de cada tipo. Trocar um provedor significa escrever um adapter novo e mudar a configuração. | Camadas globais (`controller/`, `service/`…): misturariam o código de cada fonte com o resto da API. O desvio do [guia de estrutura](../conventions/backend/structure.md) vai num ADR (#223). |
| Fonte de animes | **TMDB recortado em “temporadas japonesas”** pelo [anime-lists](https://github.com/Fribb/anime-lists): cada entrada do anime-lists vira um item com série, temporada e offset no TMDB. | **AniList**: os termos proíbem uso em “anime and manga list or tracker services”. **MyAnimeList**: proíbe traduzir ou alterar o conteúdo e proíbe combinar com serviços não autorizados, e não tem data por episódio. **Kitsu**: termos ilegíveis por automação, o próprio serviço é um tracker, e a documentação está parada desde 2024. **TMDB puro**: perde a granularidade por temporada, como Frieren T2 dentro da temporada 1. |
| Livros | **Google Books**: melhor cobertura de edições brasileiras. | Open Library: não pede chave, mas cobre mal os livros nacionais. |
| Identidade | **Item canônico** do Oriens (`media_item`) com ids externos `(provider, external_id)` únicos. O tracking aponta só para o id canônico. | Tracking com o id do provedor: quebraria na troca de provedor. Matching por título ou similaridade: não é necessário com uma fonte por tipo. |
| Recorte de anime | **Job semanal** (`@Scheduled` + ShedLock) baixa o `anime-list-mini.json` com GET condicional (`ETag`) e grava os recortes. Se falhar, a última versão boa continua valendo. | Baixar na subida da API (mais 6 MB num boot de cerca de 3,5 min), versionar o arquivo no repositório (desatualiza e não tem licença declarada) ou consulta sob demanda (não existe API). |
| Snapshot e cache | **`media_item` compartilhado** como snapshot e **Caffeine** em memória (busca 1 h, detalhe e episódios 24 h). | Mapa com expiração feita à mão: reinventa TTL e limite de tamanho. Snapshot por usuário: duplica dados públicos. |
| Modelo de tracking | **Entrada, ciclo e registros** relacionais. O progresso é recalculado a partir dos registros na mesma transação. | Só o estado atual com log de auditoria: corrigir o histórico não corrigiria o progresso. Event Sourcing: complexo demais para a necessidade. |
| Identidade do episódio | **(temporada, número)** relativos ao item. | Id do episódio no provedor: quebraria na troca de provedor e no recorte de anime. |
| Imagens | Direto das CDNs, nos formatos **capa 2:3** e **banner 16:9**. O adapter escolhe o tamanho. | Proxy pela API (como no zugaming): gasta banda da VPS sem ganho. |
| Busca | **Unificada**, com os adapters em paralelo e resultados parciais quando uma fonte cai. | Escolher o tipo antes de buscar: exige um passo a mais. |
| Escolher | Filtros determinísticos e sorteio uniforme, sem IA. | Ranking de recomendação: é especulativo. |

## Regras e exemplos

### Catálogo e fontes

- **Tipos.** `MOVIE`, `SERIES`, `ANIME`, `GAME` e `BOOK`. Uma série do TMDB é `ANIME` quando o id dela está no recorte do anime-lists. Filmes de anime ficam como `MOVIE`, com a marca `anime` para filtro.
- **Porta `CatalogProvider`.** Operações: `search(query, types)`, `details(ref)`, `episodes(ref, season)` (séries e animes) e `releases(period, types)`. A porta só usa tipos do Oriens: `MediaType`, `CatalogItem`, `ExternalRef`, `ImageSet`, `EpisodeInfo` e `ReleaseInfo`. Nenhum DTO de provedor sai do pacote do adapter.
- **Porta `AnimeSliceSource`.** Fornece os recortes `(tmdb_tv_id, tmdb_season, episode_offset, japanese_season)` vindos do anime-lists.
- **Seleção por configuração.** As propriedades `oriens.entertainment.providers.<tipo>=<adapter>` definem a fonte de cada tipo. Sem a chave de uma fonte, a API sobe e o tipo correspondente fica indisponível: a busca responde 503 para ele, com mensagem amigável, e o tracking já salvo continua legível pelo snapshot.
- **Idioma.** O TMDB é consultado com `language=pt-BR`. Sinopse ou título vazio caem para `en-US`.
- **Snapshot.** O `media_item` guarda título, título original, tipo, ano e data de lançamento, `ImageSet`, gêneros, nota externa, duração (filme e média de episódio), estrutura de temporadas (número, episódios, já lançados e próxima data), plataformas (jogo), número de páginas, ISBN, edição (a editora), autores e o link para a página na fonte (livro, #228), além de `fetched_at`.
  - O detalhe é renovado quando você abre o item e o snapshot tem mais de 7 dias.
  - O **job semanal** renova os itens do TMDB com mais de 150 dias, para respeitar o limite de cache de 6 meses dos termos do TMDB.
  - O cliente nunca envia campos de snapshot. O servidor sempre busca na fonte a partir da referência externa.

**Recorte de anime (exemplo real conferido em 07/12/2026).**

| Item no Oriens | Entrada do anime-lists | No TMDB | Episódios no Oriens |
| --- | --- | --- | --- |
| Frieren — 1ª temporada | MAL 52991 | série 209867, T1, offset 0 | 1–28 → TMDB T1E1–E28 |
| Frieren — 2ª temporada | MAL 59978 | série 209867, T1, offset 28 | 1–10 → TMDB T1E29–E38 |
| Jujutsu Kaisen — 2ª temporada | MAL 51009 | série 95479, T2 | 1–23 → TMDB T2E1–E23 |
| One Piece | MAL 21 | série 37854, sem temporada | Usa as temporadas do TMDB como estão |

- O tamanho de um recorte é o offset do próximo recorte da mesma temporada do TMDB menos o offset dele. No último recorte, é o total de episódios da temporada do TMDB menos o offset. Para Frieren T2: 38 − 28 = 10.
- O título do recorte é o nome da série no TMDB, em pt-BR, seguido de “— Nª temporada”, onde N é a temporada japonesa. Ela vem do `season.tvdb` do anime-lists.
- No arquivo de 07/12/2026, 7.152 animes de TV estão mapeados para o TMDB, 7.031 com temporada e 526 com offset.
- Um anime sem recorte aparece como `SERIES` do TMDB, com as temporadas como elas são.

**Imagens (`ImageSet`).** A UI só lê `cover`, `coverLarge` e `banner`. Nunca monta URL de provedor.

| Fonte | `cover` (cards, 2:3) | `coverLarge` (detalhe) | `banner` (16:9) |
| --- | --- | --- | --- |
| TMDB | pôster `w342` | pôster `w780` | backdrop `w1280` |
| TMDB (anime) | pôster da temporada, ou o da série se a temporada não tiver | o mesmo em `w780` | backdrop da série |
| IGDB | `t_cover_big` (264×374) | `t_cover_big_2x` | `t_screenshot_big` (889×500) |
| Google Books | `thumbnail`/`small` | `medium` | — |

- No cartão, o enquadramento é `aspect-ratio: 2/3` com `object-fit: cover`. Nas capas de proporção ≈ 0,71 o corte é imperceptível.
- Sem capa, o cartão mostra um placeholder 2:3 em tokens semânticos, com o ícone do tipo e o título.
- Sem banner, o detalhe mostra só a capa.
- O adapter só aceita URLs `https` dos hosts permitidos (`image.tmdb.org`, `images.igdb.com`, `books.google.com`, `books.googleusercontent.com`). Qualquer outra vira ausência de imagem.

**Busca unificada.**
- Debounce de 400 ms e mínimo de 2 caracteres.
- Os adapters são chamados em paralelo, com timeout de leitura de 3 s cada.
- Os resultados são agrupados por tipo, mantendo a ordem de cada fonte. A ordem do Google Books não pode ser alterada pelos [termos de branding](https://developers.google.com/books/branding).
- Uma fonte que falhou ou está sem chave aparece como aviso no grupo dela (“Jogos indisponíveis no momento”). Os outros grupos aparecem normalmente.
- O grupo de livros mostra o selo “powered by Google”, e cada livro tem link para a página dele no Google Books.
- A chave do cache é o termo normalizado: minúsculas, sem acento e espaços colapsados. Uma busca repetida dentro de 1 h não chama a fonte.

### Tracking

- **Entrada da biblioteca** (`library_entry`): uma por usuário e item. Guarda o estado atual, `favorite`, `pinned_at` e `@Version`. Uma entrada nova começa em `PLANNED`, sem ciclo.
- **Ciclo de consumo** (`consumption_cycle`): cada vez que você consome a obra. Guarda o número (1, 2, …), o estado, as datas de início e de conclusão, a nota (inteiro de 1 a 10, opcional), as anotações em texto simples, a plataforma ou o formato, o tipo de conclusão do jogo (`MAIN` ou `FULL`), o total de páginas da edição (livro, editável) e o progresso derivado.
- **Registro de consumo** (`consumption_record`): um evento datado de um ciclo. Os tipos são `EPISODE` (temporada, episódio), `GAME_SESSION` (minutos, plataforma), `READING_SESSION` (página inicial e final), `WATCH` (filme), `STATUS` (de → para) e `RATING`.
- **Estados.** `PLANNED`, `IN_PROGRESS`, `COMPLETED` e `DROPPED`, com rótulos por tipo:

| Estado | Filme e série | Anime | Jogo | Livro |
| --- | --- | --- | --- | --- |
| `PLANNED` | Quero assistir | Quero assistir | Quero jogar | Quero ler |
| `IN_PROGRESS` | Assistindo | Assistindo | Jogando | Lendo |
| `COMPLETED` | Assistido | Assistido | Zerado | Lido |
| `DROPPED` | Abandonado | Abandonado | Abandonado | Abandonado |

- **Estado da entrada.** É o estado do ciclo mais recente. Sem ciclo, a entrada é `PLANNED`.
- **Quando um ciclo nasce.** O primeiro registro de progresso ou a mudança para `IN_PROGRESS` cria o ciclo 1, que começa na data do registro. No MVP só existe o ciclo 1. A Fatia 2 permite um ciclo novo quando o anterior está `COMPLETED` ou `DROPPED`.
- **Recálculo.** Toda escrita ou correção de registro trava a entrada (`PESSIMISTIC_WRITE`, ordem usuário → entrada → ciclo) e, **na mesma transação**, recalcula o progresso do ciclo a partir dos registros. Resumo, detalhe e histórico leem os mesmos dados, então nunca divergem.
- **Progresso por tipo.**
  - Série e anime: episódios distintos vistos sobre o total de episódios lançados e o total geral. A temporada 0 (especiais) aparece no checklist, mas **não conta** no progresso geral.
  - Jogo: soma dos minutos das sessões. **As horas nunca viram percentual.**
  - Livro: maior página final das sessões, sobre o total de páginas do ciclo.
  - Filme: assistido ou não.
- **Conclusão automática.** Marcar o último episódio de uma obra **encerrada** (sem episódio futuro) leva o ciclo a `COMPLETED`. Chegar à última página do livro também. Filme marcado como assistido também. Jogo só conclui manualmente, escolhendo `MAIN` ou `FULL`. Em todos os casos dá para voltar o estado.
- **Checklist de episódios.**
  - *Marcar próximo*: marca o menor episódio lançado e ainda não visto.
  - *Até aqui*: marca todos os lançados até o escolhido.
  - *Temporada inteira*: marca todos os lançados da temporada.
  - *Desmarcar*: remove o registro.
  - Todas as operações enviam os episódios exatos. A unicidade `(ciclo, temporada, episódio)` torna repetir a chamada inofensivo.
  - Episódios assistidos fora de ordem funcionam naturalmente.
  - Episódios ainda não lançados (data futura ou sem data) não podem ser marcados.
- **Aguardando lançamento** (derivado, sem estado novo). Vale para uma série ou anime `IN_PROGRESS` com todos os episódios lançados vistos e pelo menos um episódio futuro conhecido (data maior que a data de hoje do produto, pelo `Clock` em `America/Recife`) ou a obra marcada como em produção na fonte.
- **Ações rápidas.** Marcar o próximo episódio, registrar uma sessão de jogo (minutos), atualizar a página atual (gera uma sessão de leitura da última página até a nova), concluir, mudar o estado, dar nota, favoritar e fixar.
- **Favoritar** é uma preferência e não muda o estado. **Fixar** grava `pinned_at`: os fixados aparecem primeiro, do fixado mais recente para o mais antigo.

**Exemplos com totais conferíveis.**

| Situação | Registros | Resultado |
| --- | --- | --- |
| Frieren — 2ª temporada; hoje 20/03/2026; 10 episódios lançados de 10 | “até aqui” no ep. 4 (4 registros), depois “marcar próximo” | 5/10. Ao marcar o 10º, a obra está encerrada e o ciclo conclui |
| Série em exibição: 8 lançados de 12, ep. 9 em 27/03/2026 | ep. 1–8 vistos | 8/12 e **Aguardando lançamento** |
| Série: ep. 3 desmarcado por engano | ep. 1, 2, 4, 5 | 4 vistos; “marcar próximo” marca o ep. 3 |
| Jogo | sessões de 90 e 45 min | 2 h 15 min jogadas, sem percentual |
| Livro de 320 páginas (edição com 336 informada pelo usuário) | sessões 0→24 e 24→80 | página 80/336, 24%, 80 páginas lidas |
| Correção | a sessão 24→80 é excluída | página 24/336, 7%, 24 páginas lidas |

### Resumo

- **Continue de onde parou.** Até 8 entradas `IN_PROGRESS`, primeiro as fixadas e depois a atividade mais recente (o último registro).
  - Série e anime: mostram o próximo episódio (temporada e episódio), o progresso e o botão **marcar próximo**.
  - Jogo: horas e a última sessão, com **registrar sessão**.
  - Livro: página atual, total e percentual, com **atualizar página**.
  - Filme: **marcar como assistido**.
  - Item **Aguardando lançamento**: mostra a data do próximo episódio no lugar da ação.
- **Período.** Mês, ano ou todo o histórico, na data do produto. Os indicadores de fluxo (horas, páginas, episódios, concluídas) contam os registros dentro do período. Os de estoque (em andamento, backlog) valem para o momento atual.
- **Indicadores.**

| Indicador | Definição |
| --- | --- |
| Concluídas | ciclos concluídos no período |
| Em andamento | entradas `IN_PROGRESS` |
| Backlog | entradas `PLANNED` |
| Horas assistidas | soma da duração de cada `WATCH` (filme) e de cada `EPISODE` (série e anime) com duração conhecida na fonte, no período; registro sem duração não soma |
| Horas jogadas | soma dos minutos das sessões de jogo no período |
| Páginas lidas | soma de (página final − página inicial) das sessões de leitura no período |
| Episódios assistidos | registros `EPISODE` no período |
| Nota média | média das notas dos ciclos concluídos no período que têm nota |
| Taxa de conclusão | concluídos ÷ (concluídos + abandonados), entre os ciclos encerrados no período |

Por decisão do dono, as horas assistidas **não** levam rótulo de “estimado”.

**Exemplo de período (dezembro de 2026):** um filme de 120 min assistido, 6 episódios de 24 min, duas sessões de jogo de 90 e 45 min, uma sessão de leitura 0→24, um ciclo concluído com nota 8 e um abandonado. Resultado: horas assistidas = 120 + 144 = 264 min (4 h 24 min), horas jogadas = 2 h 15 min, páginas = 24, episódios = 6, nota média = 8, taxa de conclusão = 1 ÷ 2 = 50%.

- **Gráficos do MVP.** Concluídas ao longo do tempo (barras por semana ou mês), distribuição por tipo de mídia, distribuição das notas pessoais (1–10), próximos lançamentos da biblioteca e atividade recente (os últimos registros). Nada de gráfico decorativo: cada um tem título, rótulos e estado vazio.

### Minha lista

- **Filtros.** Tipo, estado, favoritos, fixados, nota pessoal (intervalo), data de início, data de conclusão e atividade recente. Os filtros que não se aplicam ao tipo escolhido somem.
- **Ordenação.** Última atividade (padrão), data de adição, alfabética, data de lançamento, nota pessoal, nota externa e progresso (só entre itens do mesmo tipo). Ascendente ou descendente.
- **Implementação.** Tudo roda no Postgres sobre a biblioteca do dono. Na escala de centenas de itens, o filtro por título usa `ILIKE` sem índice especial.
- **Visual dos filtros.** Segue a referência do dono: busca, dropdown de ordenação com ↑/↓, botão **Filtros** expansível com seções, chips, sliders de intervalo, **Limpar tudo**, **Aplicar filtros** e indicação de filtros ativos. A paleta e a tipografia continuam as do Oriens.

### Escolher o que consumir

- **Onde fica.** É uma ação em **HeaderActions** no Resumo e na Minha lista, que abre um painel. Não é item da sidebar.
- **Filtros.** Tipo, estados (padrão `PLANNED` + `IN_PROGRESS`), gêneros, duração máxima, nota externa mínima, ano de lançamento e plataforma (jogos). A Fatia 3 acrescenta coleção.
- **Duração.**
  - Filme: usa a duração dele.
  - Série ou anime em andamento: usa a duração do **próximo episódio lançado e não visto**.
  - Série ou anime não iniciado: usa a duração do primeiro episódio.
  - Jogo e livro: **só entram com o filtro de duração desligado**, e aparecem com a marca “sem duração estimada”.
- **Sorteio.** Uniforme entre os elegíveis. O cliente envia os últimos sorteados da sessão como `exclude`, até 20.
  - Se o `exclude` esvaziar a lista mas houver elegíveis, o sorteio repete um item e avisa.
  - Sem elegíveis, aparece o estado vazio com a sugestão de afrouxar os filtros.
- **Ações sobre o sorteado.** Aceitar (vai para o detalhe ou faz a ação rápida), ver o detalhe ou sortear de novo.
- **Exemplo.** Filtros: filmes e animes, até 60 min e o gênero Fantasia.
  - Um filme de 140 min sai.
  - Frieren T2 em andamento, com o próximo episódio de 24 min, entra.
  - Um jogo não aparece, porque o filtro de duração está ligado.

### Lançamentos (#149)

- **Mês e lista.** Calendário mensal mais uma lista por data, com o mês navegável e o filtro de tipo. Alternar entre as visões preserva o mês navegado.
- **Em alta.** Lançamentos populares do período, de cada adapter:
  - TMDB: estreias de filmes e de séries por popularidade.
  - Animes: séries do TMDB que estão no recorte.
  - IGDB: datas de lançamento com popularidade.
  - Livros não aparecem: o Google Books não tem endpoint de lançamentos nem de populares.
- **Minha lista.** Lançamentos dos itens `PLANNED` ou `IN_PROGRESS` da biblioteca, mais o **próximo episódio** de cada série ou anime em andamento, a partir das datas por episódio do TMDB. Livros entram pela data de publicação, quando ela for futura.
- **Cartão.** Capa 2:3, título, tipo e data. Ele permite adicionar ou remover o item da biblioteca.

### Estados de tela (para o protótipo e as tarefas de UI)

Toda tela cobre: carregando (skeleton), vazio (com uma ação que leva a Buscar), erro de fonte externa (parcial ou total, com nova tentativa), item sem capa, texto longo, desktop e celular, tema claro e escuro, foco visível e navegação por teclado.

### Mudanças no design system

O protótipo usa peças que o design system do app ainda não tem. Elas entram na #229, a primeira tarefa de UI, antes de qualquer tela do Lazer. As que mudam componentes existentes valem para o app inteiro: a regressão visual cobre também as telas atuais que usam esses componentes.

| Peça | Onde | O que muda |
| --- | --- | --- |
| Button ghost | `ui/button.tsx`, variante `ghost` | O hover não tem fundo. Com texto, o rótulo fica na cor do texto e ganha sublinhado de 1 px, 4 px abaixo. Só com ícone, o ícone passa de `muted-foreground` para `foreground`. O estado aberto (`aria-expanded`) segue o hover. |
| Button sobre imagem | `ui/button.tsx`, variante nova | Botão de ícone de 32 px sobre capas: fundo preto a 50% com desfoque de 8 px, ícone branco, ativo (`aria-pressed`) na cor primária e hover a 70%. Usado em Favoritar e Fixar no card de pôster. |
| Marca de vídeo | `ui/badge.tsx`, variante `play` | Círculo de 40 px sobre a imagem de um trailer: fundo preto a 60% e ícone branco de 16 px (#242). |
| Chip de propriedade editável | `ui/badge.tsx` e `ui/dropdown-menu.tsx` | Chip compacto (h-6) que abre um menu: ícone, rótulo e chevron, hover em `accent` e anel de foco. Substitui o seletor de estado no cabeçalho do item. |
| Toast com Desfazer | `ui/sonner.tsx` e `ui/kbd.tsx` (novo, do shadcn) | Largura de 26rem. O botão Desfazer mostra o atalho ⌘Z ou Ctrl+Z num `Kbd`. Avisos com Desfazer ficam 10 segundos e pausam com ponteiro ou foco. |
| Tabela | `ui/table.tsx` e as tabelas do Explorar | Cabeçalho com cantos arredondados sem cortar menus e dicas que saem da tabela. Tabelas dentro de cards rolam na horizontal, com largura mínima de 32rem. |
| Ícone de anime | `components/icons/` | SVG do `bowl-chopsticks` do Lucide (ISC) copiado num componente local, sem atualizar o `lucide-react`. |
| Logos dos serviços | `components/icons/` | SVGs do Simple Icons (CC0) copiados num componente local, sem o pacote `simple-icons`: Netflix, Crunchyroll, Max, Prime Video, Apple TV, Apple TV+, Steam, Epic Games Store, GOG, Google Play, PlayStation Store e Nintendo eShop, na cor da marca. Marcas escuras usam a cor do texto. Prime Video usa só o recorte do nome, e Nintendo eShop usa o símbolo do Switch. |

As demais peças do protótipo são do módulo e ficam com a tela que as usa: card de pôster, agenda de Lançamentos, diálogo do sorteio, chip da nota externa, indicador de salvamento das anotações e linhas de obras relacionadas.

## Dados, segurança e consistência

- **Posse.**
  - `library_entry`, `consumption_cycle`, `consumption_record` e, na Fatia 3, `collection` e `collection_item` têm dono.
  - Toda consulta filtra pelo dono resolvido com `WorkOwner`.
  - Uma entrada, ciclo, registro ou coleção de outro usuário responde **404**.
  - Ids de vínculo enviados pelo cliente (item do catálogo, ciclo, coleção) são validados na consulta.
  - Os testes cobrem 404 entre dois usuários em cada rota.
- **Catálogo compartilhado.** `media_item`, `media_external_ref`, `anime_season_slice` e `anime_series_movie` não têm dono: são dados públicos.
  - Qualquer usuário autenticado pode **resolver** um item pela referência externa. O servidor busca na fonte e cria ou atualiza o snapshot.
  - O cliente nunca grava campos do catálogo.
- **Consultas em lote.** A biblioteca, o Resumo e o calendário carregam itens, ciclos e agregados em consultas por tipo de vínculo, sem N+1. As agregações do Resumo são SQL com `GROUP BY` por período.
- **Concorrência.**
  - `@Version` com `If-Match` em `library_entry` e `consumption_cycle`. Uma versão divergente responde `409 VERSION_CONFLICT`.
  - Escritas de registro travam a entrada, em ordem fixa, antes do recálculo.
- **Idempotência.**
  - Episódios: a unicidade `(ciclo, temporada, episódio)` faz a operação idempotente pelo próprio conteúdo.
  - Sessões de jogo e de leitura: são criações com `Idempotency-Key`, no padrão existente.
  - Resolver um item é idempotente pela unicidade `(provider, external_id)`.
- **Migrações Flyway aditivas.** Usam a próxima versão livre na branch de integração no momento da tarefa, hoje V21.
  - #223: `media_item`, `media_external_ref` e `anime_season_slice`.
  - #224: `library_entry`, `consumption_cycle` e `consumption_record`, com `CHECK` por tipo de registro e índice único parcial para episódios.
  - #228: `authors` (`jsonb`, lista vazia nas outras fontes) e `source_url` em `media_item`.
  - Fatia 3: `collection` e `collection_item`.
  - #240 (`V26`): `main_story_minutes`, `completion_minutes` (anuláveis) e `stores` (`jsonb`, lista vazia por padrão) em `media_item`.
  - #241 (`V27`): `saleability`, `buy_url`, `viewability`, `reader_url` (anuláveis) e `ebook_formats` (`jsonb`, lista vazia por padrão) em `media_item`, e a tabela `cycle_quote`, de citações por ciclo, com `ON DELETE CASCADE` para `users` e para o ciclo.
  - #242 (`V28`): `anime_series_movie`, o vínculo entre a série do TMDB e os filmes do anime, sem dono e gravado pelo mesmo job semanal de `anime_season_slice`. O anime-lists só liga os dois pelo `tvdb_id`, que o banco não guardava.
  - As FKs para `users` usam `ON DELETE CASCADE`, para não piorar a exclusão de conta (#206).
  - Rollback: as tabelas são novas e nada existente depende delas. Voltar para a tag anterior basta, e as tabelas ficam órfãs até uma migração de limpeza aprovada.
- **Segredos.**
  - Variáveis novas em `.env.example`: `TMDB_API_READ_TOKEN`, `IGDB_CLIENT_ID`, `IGDB_CLIENT_SECRET` e `GOOGLE_BOOKS_API_KEY`.
  - Nunca entram em log. A chave do Google Books vai no cabeçalho `X-Goog-Api-Key`, nunca na query string, então nenhuma URL a carrega (#228).
  - O token da Twitch fica só em memória, dentro do adapter do IGDB, renovado antes de expirar.
- **Chamadas externas.**
  - Só para as URLs base fixas de cada adapter.
  - Timeout de conexão de 2 s e de leitura de 3 s.
  - IGDB: limite de 4 requisições por segundo e 8 abertas, garantido por um semáforo no adapter.
  - Um `429` da fonte vira 503 para o cliente, sem repetir a chamada em laço.
- **Imagens.** Só os hosts permitidos são gravados (veja [Imagens](#catálogo-e-fontes)). Os textos HTML das fontes, como a descrição do Google Books, são reduzidos a texto simples antes de gravar.
- **Atribuição** (rodapé do Lazer).
  - TMDB: o aviso “Este produto usa a API do TMDB, mas não é endossado nem certificado pelo TMDB” e o logo, menos proeminente que a marca do Oriens.
  - Crédito ao IGDB e ao anime-lists.
  - “powered by Google” junto dos resultados de livros.
  - JustWatch na Fatia 4.
- **Inventário de dados pessoais.** Anotações, histórico de consumo e notas são dados pessoais. A #224 atualiza o [`data-inventory.md`](../data-inventory.md).
- **Riscos aceitos.**
  - O anime-lists não declara licença. O uso é pessoal, só de leitura, e o arquivo não é versionado.
  - O recorte depende da qualidade do anime-lists.

## Decisões que exigem aprovação

| Decisão | Proposta | Estado |
| --- | --- | --- |
| Estrutura da API | Pacote `entertainment/` por funcionalidade (ports e adapters), registrado em ADR na #223 | aprovada pelo dono em 08/12/2026 |
| Schema | Tabelas novas em migrações aditivas na #223, #224 e #237, com FKs `ON DELETE CASCADE` para `users` | aprovada pelo dono em 08/12/2026 |
| Schema da #240 | Migração aditiva, a partir da V26, com as colunas de tempo para zerar (anuláveis) e as lojas do IGDB (`jsonb`, lista vazia por padrão) em `media_item` | aprovada pelo dono em 22/12/2026 |
| Schema da #241 | Colunas de venda e de acesso digital em `media_item` e a tabela de citações por ciclo, com `ON DELETE CASCADE` para `users` e para o ciclo. Condição: a confirmação de descarte do ciclo avisa que as citações dele também serão apagadas | aprovada pelo dono em 22/12/2026 |
| Schema da #242 | Vínculo entre a série e os filmes de anime, somente se for necessário, com a justificativa no PR | aprovada pelo dono em 22/12/2026 |
| Nova dependência | `com.github.ben-manes.caffeine:caffeine`, versão gerenciada pelo Spring Boot | aprovada pelo dono em 08/12/2026 |
| Auth das fontes | TMDB Read Access Token, um app novo “Oriens” na Twitch para o IGDB e uma chave do Google Books; a API sobe sem elas | aceita na sabatina em 07/12/2026 |
| Contrato público | Rotas novas `/entertainment/**`, no prefixo vigente da API quando a #223 começar (a #178 pode introduzir `/api/v1`) | aprovada pelo dono em 08/12/2026 |
| Navegação | Contexto “Lazer” no rail, com o ícone `Popcorn` | aceita na sabatina em 07/12/2026 |
| Fontes de anime | TMDB + recorte do anime-lists; AniList, MAL e Kitsu fora | aceita na sabatina em 07/12/2026 |
| Identidade visual | Telas pixel perfect com o protótipo aprovado, proposta Prateleira, sem fonte nem token novo. A referência é a [cópia versionada de 08/12/2026](prototypes/lazer.html); o [link publicado](https://share.orca.dev/a/H3VvqjyG06uu) é a mesma página | aprovada pelo dono em 07/12/2026, com os ajustes até 08/12/2026 |
| Design system | Ajustes no `Button` ghost, que valem para o app inteiro, e as peças novas listadas em [Mudanças no design system](#mudanças-no-design-system), feitas na #229 antes das telas | aprovada pelo dono em 08/12/2026 |
| Ícone de anime | `bowl-chopsticks` do Lucide, que só existe a partir da versão 1.x (o app usa a 0.462): o SVG é copiado para `components/icons/`, sem atualizar o `lucide-react` | aprovada pelo dono em 08/12/2026 |
| Logos dos serviços | SVGs do Simple Icons (CC0) só dos serviços usados, num componente local, sem dependência nova. Os logos são marcas dos serviços e servem só para identificar onde consumir, ao lado da atribuição TMDB/JustWatch | aprovada pelo dono em 08/12/2026 |
| Fluxo de merge | Uma branch de integração por objetivo, sem CI nos PRs de tarefa, com validação local completa e revisão do pai; PR final para a `main` com os nove checks (veja [Fluxo de entrega](#fluxo-de-entrega)) | escolhido pelo dono em 07/12/2026; desvio da [política de merge](../guides/merge-policy.md) |

## Referências

Leituras feitas em 07/12/2026:

- **TMDB**
  - [Rate limiting](https://developer.themoviedb.org/docs/rate-limiting): cerca de 40 requisições por segundo, respeitando o `429`.
  - [Autenticação](https://developer.themoviedb.org/docs/authentication-application): Bearer com o API Read Access Token.
  - [Image basics](https://developer.themoviedb.org/docs/image-basics) e [configuration](https://developer.themoviedb.org/reference/configuration-details): tamanhos de pôster e de backdrop.
  - [Watch providers](https://developer.themoviedb.org/reference/movie-watch-providers): dados da JustWatch, atribuição obrigatória, sem deep link.
  - [Termos](https://www.themoviedb.org/api-terms-of-use): uso não comercial, aviso obrigatório, cache de no máximo 6 meses.
  - [Logos e atribuição](https://www.themoviedb.org/about/logos-attribution).
  - [Season details](https://developer.themoviedb.org/reference/tv-season-details): `air_date` e `runtime` por episódio.
  - [Discover movie](https://developer.themoviedb.org/reference/discover-movie): filtros e `sort_by` para a Fatia 3.
- **IGDB** ([documentação](https://api-docs.igdb.com/))
  - Seções lidas: Account Creation e Authentication (app Twitch confidencial, client credentials), Rate Limits (4/s, 8 abertas), Images (tamanhos), Game Time To Beat (segundos), Release Date, Popularity Primitive, External Game.
  - FAQ: permite guardar os dados e é gratuito.
  - O texto do Twitch Developer Services Agreement não carregou.
- **Google Books**
  - [Using the API](https://developers.google.com/books/docs/v1/using): chave obrigatória, operadores, `maxResults` de no máximo 40.
  - [Volumes](https://developers.google.com/books/docs/v1/reference/volumes): `pageCount`, `industryIdentifiers`, `imageLinks`, `saleInfo`.
  - [Branding](https://developers.google.com/books/branding): “powered by Google”, link por resultado, sem reordenar.
  - [Termos](https://developers.google.com/books/terms): sem cobrança de usuários.
  - A cota diária não aparece nessas páginas. A #228 confere no Google Cloud Console.
- **anime-lists** ([repositório](https://github.com/Fribb/anime-lists))
  - README: campos `themoviedb_id.tv`, `season.tmdb` e `episode_offset.tmdb`.
  - Pela API do GitHub: arquivos de cerca de 5,9 MB (mini), atualização semanal pelo commit “automated list update”, licença não declarada.
- **AniList**
  - [Terms of use](https://docs.anilist.co/guide/terms-of-use): proíbe trackers.
  - [Rate limiting](https://docs.anilist.co/guide/rate-limiting): 90 por minuto, degradado para 30.
  - Leitura via `curl`, porque o WebFetch recebeu 403.
- **MyAnimeList**
  - [API v2 (beta)](https://myanimelist.net/apiconfig/references/api/v2): `X-MAL-CLIENT-ID`, campos de anime, sem data por episódio.
  - [API License and Developer Agreement](https://myanimelist.net/static/apiagreement.html), seção 3(a) (vii), (ix) e (xii): proíbe integrar, imitar e traduzir.
- **Kitsu**
  - API `/api/edge/anime` e `/episodes`, testada: temporadas separadas e `airdate` por episódio.
  - [OpenAPI](https://github.com/hummingbird-me/api-docs/blob/HEAD/api/kitsu.yml): aponta os termos em `kitsu.io/terms`.
  - A página de termos **falhou** (403 em kitsu.app, conteúdo renderizado só no navegador em kitsu.io).
- **anime-offline-database** ([repositório](https://github.com/manami-project/anime-offline-database))
  - Considerado para os títulos das temporadas. Descartado: a última release é de 04/07/2026, fora da cadência semanal.

## Entregas no Oriens

Cada objetivo tem uma branch de integração própria e **uma tarefa por PR**. Toda tarefa com tela exige **paridade pixel perfect com o [protótipo aprovado](prototypes/lazer.html)** em desktop e celular, tema claro e escuro. A paridade vale para layout, componentes, espaçamentos, estados e movimento; os textos, números e capas do protótipo são exemplos. As tarefas e os objetivos foram criados no Oriens em 07/12/2026.

**Objetivo #20 — Lazer — MVP: catálogo, tracking, Resumo, Escolher e Lançamentos** (`Guga2111/entertainment-mvp-main`)

| Tarefa | Resultado | Dependências |
| --- | --- | --- |
| #148 | Spec aprovada e protótipo navegável de todas as fatias: [cópia versionada](prototypes/lazer.html) e [link publicado](https://share.orca.dev/a/H3VvqjyG06uu) (proposta Prateleira) | Etapa inicial |
| #223 | Fundação do catálogo: ADR, migrações do catálogo, portas, busca unificada orquestrada, cache Caffeine, resolver item, propriedades, `.env.example` e um adapter falso nos testes | #148 |
| #224 | Tracking: migrações da biblioteca, ciclos e registros, regras de estado, recálculo, checklist, sessões, favoritar e fixar, 404 entre usuários, concorrência e idempotência, inventário de dados | #223 |
| #225 | Adapter TMDB de filmes e séries, com episódios, lançamentos, `ImageSet` e a renovação de 150 dias | #223 |
| #226 | Animes: job do anime-lists, `anime_season_slice` e o recorte em temporadas japonesas sobre o TMDB, com Frieren e Jujutsu como casos de teste | #225 |
| #227 | Adapter IGDB: token Twitch, limite 4/s, jogos, lançamentos e `ImageSet` | #223 |
| #228 | Adapter Google Books: busca, detalhe, `ImageSet`, branding e conferência da cota | #223 |
| #229 | UI: [mudanças no design system](#mudanças-no-design-system), contexto Lazer, sidebar, rodapé de atribuição e Minha lista com filtros, ordenação, favoritar, fixar e ações rápidas | #224, #225 |
| #230 | UI: detalhe com banner, checklist de episódios, sessões, conclusão, nota, anotações e Aguardando lançamento | #229, #226, #227, #228 |
| #231 | UI: Buscar, com a busca unificada e os resultados parciais | #229 |
| #232 | Resumo: API de agregação por período e UI (Continue, indicadores e gráficos do MVP) | #230 |
| #233 | Escolher o que consumir: API de sorteio e painel | #230 |
| #149 | Lançamentos: porta de lançamentos por período, próximo episódio e a tela Em alta / Minha lista | #230 |

**Objetivo #29 — Lazer — Fatia 2: Histórico e reconsumo** (`Guga2111/entertainment-history-main`)

| Tarefa | Resultado | Dependências |
| --- | --- | --- |
| #234 | Histórico: API (listar, filtrar, editar data, excluir) e a página, com o progresso recalculado | MVP na `main` |
| #235 | Reconsumo: iniciar um ciclo novo e comparar ciclos no detalhe | #234 |
| #236 | Resumo avançado: gêneros normalizados entre as fontes, evolução do backlog e mais revisitadas | #235 |

**Objetivo #30 — Lazer — Fatia 3: Coleções e descoberta** (`Guga2111/entertainment-collections-main`)

| Tarefa | Resultado | Dependências |
| --- | --- | --- |
| #237 | Coleções: migração, API e UI (mosaico, ordem manual, tipos mistos) e o filtro de coleção no Escolher | Fatia 2 na `main` |
| #238 | Painel de filtros de descoberta no Buscar (décadas, gêneros, nota externa, duração, classificação indicativa), contextual por fonte | #237 |

**Objetivo #31 — Lazer — Fatia 4: Onde consumir e enriquecimento** (`Guga2111/entertainment-enrichment-main`)

| Tarefa | Resultado | Dependências |
| --- | --- | --- |
| #239 | Onde assistir: TMDB/JustWatch na região BR, com atribuição e link para a página do TMDB | Fatia 3 na `main` |
| #240 | Jogos: time-to-beat e lojas e plataformas do IGDB | #239 |
| #241 | Livros: links de compra e de acesso do Google Books, e citações e trechos | #240 |
| #242 | Filmes, séries e animes: franquia, obras relacionadas e trailers | #241 |

Os critérios de aceite ficam na descrição de cada tarefa, que começa com o bloco “Leitura obrigatória”.

## Fluxo de entrega

- **Branch base e alvo dos PRs.** A `main` é o tronco ([política de merge](../guides/merge-policy.md)). Cada objetivo tem uma branch de integração criada da `main` (`Guga2111/entertainment-mvp-main`, `Guga2111/entertainment-history-main`, `Guga2111/entertainment-collections-main`, `Guga2111/entertainment-enrichment-main`), seguindo o fluxo que o dono usou em Metas e Hábitos (`Guga2111/goals-habits-spec-main`). Cada tarefa parte da integração do seu objetivo e abre o PR contra ela.
- **Desvio da política de merge e mitigação.** A política atual prevê PRs pequenos direto na `main`, e o CI (`checks.yml`) só roda em PRs para a `main`. Nos PRs para a integração, o agente filho roda a validação local completa da área e o agente pai revisa o diff inteiro antes de cada merge. O PR final de cada objetivo para a `main` passa pelos nove checks.
- **Branch da tarefa.** `<tipo>/entertainment-<tarefa>-<resumo>`.
- **Revisão.** Antes de abrir o PR, rode `code-review` e `security-review` sobre o diff contra a base e registre o resultado na descrição, conforme o [fluxo de revisão](../guides/pull-request-review.md).
- **Execução.** Um agente pai por objetivo dispara um agente filho por tarefa, **em sequência**, nunca com dois PRs de tarefa abertos ao mesmo tempo. O pai revisa, faz o merge na integração por squash e só então dispara a próxima tarefa. O prompt de orquestração de cada objetivo está na descrição do próprio objetivo no Oriens (#20, #29, #30 e #31).
- **Portões de aprovação.** Nenhuma fatia começa antes da aprovação visual do protótipo pelo dono (#148). O objetivo N+1 começa depois do merge do objetivo N na `main`.
- **Encerramento.** Por objetivo, um PR leva a branch de integração para a `main`, com revisão de todo o intervalo e os checks verdes. O merge é do dono.

## Validação e evidência

- **API.**
  - Testes de unidade das regras: recorte de anime, recálculo, Aguardando lançamento, sorteio e agregações com os exemplos desta spec.
  - Testes PostgreSQL: posse com 404 entre dois usuários, consultas em lote, `409` de versão, unicidade dos episódios, `Idempotency-Key`, ShedLock do job e migrações.
  - Adapters testados contra respostas gravadas, sem rede no CI.
  - Comandos em [setup e testes](../guides/setup.md#api).
- **Cliente.**
  - Lint, testes e build ([setup](../guides/setup.md#cliente)).
  - Fluxos com teclado e leitor de tela.
  - Regressão visual de cada tela nova ([guia visual](../guides/visual-regression.md)), com capturas comparadas à [cópia versionada do protótipo](prototypes/lazer.html) em desktop e celular, claro e escuro. As telas atuais que usam o `Button` ghost, o toast e a tabela também entram na comparação da #229.
- **Documentação.** `python3 -B scripts/check-docs-links.py` e os testes do checker.
- **Evidência.** `docs/plans/2026-12-07-entertainment-evidence.md`, criada pela primeira tarefa de implementação e atualizada a cada PR com comandos, resultados e lacunas.
