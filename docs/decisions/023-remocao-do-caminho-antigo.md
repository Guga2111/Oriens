# ADR 023 · Remoção do caminho antigo da API

- **Status:** aceito (merge do [PR #225](https://github.com/Guga2111/Oriens/pull/225) pelo dono, 2026-12-25)
- **Substitui:** [ADR 021](021-prefixo-api-v1.md), só na parte que mantinha o caminho antigo | **Substituído por:** —
- **Data:** 2026-12-25
- **Tarefa:** [Oriens #178](https://oriens.luisgosampaio.com/tasks?task=178), etapa G5
- **Decisores:** dono do produto (contrato público)

## Contexto

O ADR 021 pôs a API em `/api/v1` e manteve o caminho antigo, `/api/...` no público
e a raiz na API, para os clientes anteriores. O cliente, os E2E e o MCP já usam só
`/api/v1`. O dono é o único usuário e decidiu remover sem período de espera.

## Decisão

- A API REST só existe em `/api/v1`. Saem o filtro que renomeava a requisição e o
  segundo cookie de consentimento MCP.
- No Nginx, `/api/` responde 404 sem consultar a API. Só `/api/v1/`,
  `/api/profile-pictures/` e `/api/projects-pictures/` são encaminhados.
- As imagens continuam em `/api/...`, porque essas URLs estão gravadas no banco
  (`file.picture-public-prefix`).
- `/oauth2`, `/mcp`, `/.well-known` e o Actuator interno não mudam.

## Alternativas consideradas

- **Responder 410 ou redirecionar.** Ajudaria um cliente antigo a se atualizar, mas
  não há outro cliente, e um redirecionamento manteria o caminho em uso.
- **Mover as imagens para fora de `/api`.** Exigiria reescrever URLs no banco.

## Consequências

- Uma aba aberta com a SPA anterior ao ADR 021 falha até recarregar.
- Um link de anexo emitido no caminho antigo responde 404. Ele já valia só 5 minutos.
- A versão anterior a esta precisa atender em `/api/v1`. O vhost novo deixa a v1.8.0
  sem API, inclusive depois de um rollback automático.
  [Recuperação](../../ops/nginx/README.md#versão-anterior-sem-apiv1)
- `AccessMatrixPostgresTest` prova que nenhum caminho antigo chega a um controller, e
  `prove_nginx.py`, que nenhum chega à API.
