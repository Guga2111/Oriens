# ADR 019 · Pacote `entertainment/` por funcionalidade

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-08
- **Tarefa:** [Oriens #223](https://oriens.luisgosampaio.com/tasks?task=223)
- **Decisores:** dono do produto (aprovação da [spec do Lazer](../plans/2026-12-07-entertainment-design.md) em 2026-12-08)

## Contexto

O [guia de estrutura](../conventions/backend/structure.md) organiza a API em
camadas globais (`controller/`, `service/`, `repository/`, `entity/`). O módulo
Lazer consome quatro fontes externas (TMDB, anime-lists, IGDB e Google Books),
cada uma com DTOs, autenticação e limites próprios, e a fonte de cada tipo de
mídia precisa ser trocável sem tocar no resto do módulo. Nas camadas globais, o
código de cada fonte ficaria espalhado e misturado ao do resto da API.

## Decisão

O módulo fica em `com.oriens.oriens_api.entertainment`, organizado por
funcionalidade, em ports e adapters:

- **`domain`**: tipos do Oriens que as portas trocam (`MediaType`,
  `CatalogItem`, `ExternalRef`, `ImageSet`, `EpisodeInfo`, `ReleaseInfo`) e as
  entidades JPA do módulo.
- **`application`**: as portas (`CatalogProvider`, `AnimeSliceSource`), os
  serviços (busca unificada, resolver item, sanitização), os repositórios
  Spring Data e as propriedades.
- **`adapter/<fonte>`**: um pacote por fonte. Nenhum DTO de provedor sai dele.
  O adapter só existe como bean quando as credenciais da fonte estão configuradas.
- **`web`**: controllers e comandos de entrada.

A propriedade `oriens.entertainment.providers.<tipo>=<id do adapter>` escolhe a
fonte de cada tipo. Um tipo sem propriedade, ou cujo adapter não é bean, fica
indisponível (503), e a API sobe mesmo assim. Trocar de fonte significa escrever
um adapter e mudar a propriedade.

As regras transversais continuam valendo dentro do pacote: posse com
`WorkOwner`, erros por `WorkDomainException` com o envelope do
`WorkExceptionHandler`, JSON estrito pelo `WorkRequestBodyAdvice`, DTOs e records
na API, migrações Flyway aditivas e `ddl-auto=validate`.

## Alternativas consideradas

- **Camadas globais.** Misturariam o código de cada fonte com o resto da API e
  tornariam a troca de provedor uma mudança espalhada.
- **Um módulo Maven separado.** Isola mais, mas exige mudar o build e o deploy
  sem ganho para um único time.

## Consequências

- O pacote `entertainment/` é o único da API organizado por funcionalidade.
  Um módulo novo só segue o mesmo desenho com outro ADR.
- Os controllers do pacote entram nas listas `assignableTypes` do
  `WorkExceptionHandler` e do `WorkRequestBodyAdvice`, como os demais.
- Os testes usam um adapter falso registrado como bean, sem rede.
