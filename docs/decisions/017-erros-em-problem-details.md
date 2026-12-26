# ADR 017 · Erros da API em Problem Details

- **Status:** aceito (merge do [PR #212](https://github.com/Guga2111/Oriens/pull/212) pelo dono, 2026-12-24)
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-24
- **Tarefa:** [Oriens #178](https://oriens.luisgosampaio.com/tasks?task=178), etapa G2
- **Decisores:** dono do produto (contrato público)

## Contexto

A API respondia erros em três formatos: o envelope `{code, message, fieldErrors, requestId}`,
para uma lista fechada de controllers; `ErrorResponse`, para o resto; e JSON
escrito à mão nos 401 e 403 do filtro. O contrato OpenAPI não descrevia erro algum.

As falhas do próprio Spring (rota inexistente, método, tipo de mídia, upload
grande) saíam do MVC, passavam por `/error` e batiam na cadeia de segurança sem
sessão. Quem estava logado recebia 401 `UNAUTHENTICATED` no lugar de 404, 405,
406, 413 ou 415.

## Decisão

- Todo erro da API responde `application/problem+json` (RFC 9457) com `type`,
  `title`, `status`, `detail`, `code`, `traceId` e `errors`. O record é `ApiProblem`.
- `type` é sempre `about:blank` e `title` é o nome do status. `code` identifica o
  erro, e os códigos existentes não mudam. `errors` é sempre uma lista.
- `traceId` é gerado por erro, vai também em `X-Request-Id` e no log dos 5xx.
- `WorkExceptionHandler` é o único caminho: vale para todos os controllers, para
  requisições sem controller e para os 401 e 403, que o `SecurityConfig` entrega a
  ele pelo `HandlerExceptionResolver`.
- As falhas do Spring mantêm o status e os cabeçalhos que ele define, como `Allow`.
- O 500 não traz detalhe técnico. O log guarda os tipos e a pilha da falha e de
  suas causas, sem as mensagens, que podem citar valores de linhas ou caminhos.
- O corpo vai com `Content-Length`. Em chunks, o Tomcat o cortava ao fechar a
  conexão de um upload grande recusado.
- No OpenAPI, toda operação aponta `4XX` e `5XX` para a resposta `Problem`.

Ficam fora os erros que o protocolo define em `/oauth2` e `/mcp` e o envelope das
ferramentas MCP.

## Alternativas consideradas

- **`ProblemDetail` do Spring.** `code`, `traceId` e `errors` seriam propriedades
  soltas, sem tipo no OpenAPI nem no cliente.
- **Responder os dois formatos juntos.** Manteria os nomes antigos no contrato. O
  cliente lê os dois formatos desde antes da `v1.5.0`, então a transição não precisa disso.
- **Um `type` com URL por erro.** Exigiria publicar e manter páginas; `code` já basta.

## Consequências

- `message`, `fieldErrors` e `requestId` deixam de existir nas respostas de erro.
- Controllers novos entram no formato sem cadastro.
- O cliente continua lendo o formato anterior, o que permite voltar a API sozinha.
- URL recusada pelo firewall do Spring Security ainda responde 401, como antes, já
  no formato novo.
