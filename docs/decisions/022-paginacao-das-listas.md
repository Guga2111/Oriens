# ADR 022 · Paginação das listas da API

- **Status:** aceito (merge do [PR #224](https://github.com/Guga2111/Oriens/pull/224) pelo dono, 2026-12-25)
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-25
- **Tarefa:** [Oriens #178](https://oriens.luisgosampaio.com/tasks?task=178), etapa G4
- **Decisores:** dono do produto (contrato público)

## Contexto

As listas grandes já devolviam `PageResponse`, menos duas de administração:
`GET /support/admin/tickets` e `GET /user/admin/all-users` traziam tudo. O
navegador filtrava os chamados e contava os papéis a partir da lista completa.
Outras cinco rotas de lista, sem limite, não tinham consumidor no cliente, no
MCP nem nos E2E. Nada impedia que uma lista nova saísse sem paginação.

## Decisão

- As duas listas devolvem `PageResponse`, com `page` 0 e `size` 20 por padrão e
  no máximo 100. Fora disso, 400 `INVALID_REQUEST`.
- Chamados vêm do mais recente ao mais antigo, com `id` como desempate, e aceitam
  `status`, aplicado na consulta. Usuários vêm por `id`.
- `GET /user/admin/stats` devolve o total de contas e quantas há por papel,
  contadas no banco. Os totais de chamados seguem em `/support/admin/stats`.
- Respondem `410 CLIENT_UPGRADE_REQUIRED`, com a regra de acesso que tinham, e
  saem do OpenAPI: `GET /notifications/user/{userId}`,
  `GET /support/user/{userId}/tickets`, a variante `/status/{status}` dela,
  `GET /support/tickets/admin` e `GET /support/admin/tickets/status/{status}`.
- Lista curta ou limitada continua sem paginação, mas declarada com o motivo em
  `UNPAGED`, no `ControllerContractTest`. O teste falha para lista nova fora de
  `UNPAGED` e para exceção que deixou de ser necessária.
- Conexões e eventos do MCP e atividade do projeto mantêm os campos de página
  que já tinham.

## Alternativas consideradas

- **Rotas novas para as páginas.** Preservariam o formato antigo, mas manteriam
  no ar a leitura sem limite, usada só por duas telas de administração.
- **Remover as cinco rotas.** Responderiam 404, que não diz ao cliente que ele
  está desatualizado.
- **Totais por papel dentro da página de usuários.** Mudariam `PageResponse` ou
  criariam um segundo formato de página.

## Consequências

- A mudança vale em `/api/v1` e no caminho antigo, que usam as mesmas rotas.
- O formato das duas listas muda. Uma aba de administração aberta com a SPA
  anterior falha até recarregar, e a SPA nova falha nessas telas se só a API
  voltar à versão anterior.
- O teste confere a resposta que é uma lista, não listas dentro de uma visão.
- `support_tickets` não tem índice em `created_at` nem `status`. O volume atual
  dispensa; se crescer, o índice entra por migração própria.
