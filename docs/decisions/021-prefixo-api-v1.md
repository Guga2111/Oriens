# ADR 021 · Prefixo `/api/v1` da API

- **Status:** aceito (merge do [PR #223](https://github.com/Guga2111/Oriens/pull/223) pelo dono, 2026-12-25)
- **Substitui:** — | **Substituído por:** [ADR 023](023-remocao-do-caminho-antigo.md), só na parte do caminho antigo
- **Data:** 2026-12-24
- **Tarefa:** [Oriens #178](https://oriens.luisgosampaio.com/tasks?task=178), etapa G3
- **Decisores:** dono do produto (contrato público)

## Contexto

A API atendia na raiz, e o Nginx removia o `/api` público. O contrato não tinha
versão, e o caminho que o cliente chamava não era o que a API conhecia. As regras
de acesso do Spring e os limites do Nginx são por caminho: atender em dois
caminhos com regras repetidas deixaria uma rota aberta quando alguém esquecesse
um dos lados.

## Decisão

- Os controllers só existem em `/api/v1`. Eles declaram o caminho sem o prefixo,
  e `ApiPrefix` o acrescenta a todos.
- O caminho antigo continua valendo. Um filtro de `ApiPrefix`, anterior à sessão e
  ao Spring Security, renomeia a requisição para `/api/v1`. Assim há um só conjunto
  de regras de acesso, escrito com o prefixo.
- Ficam na raiz `/oauth2`, `/mcp`, `/.well-known`, as imagens públicas e o Actuator.
  As URLs de imagem gravadas no banco não mudam.
- No Nginx, `/api/v1/` passa sem reescrita e `/api/` segue removendo o prefixo. Os
  dois têm as mesmas regras e a mesma zona de limite.
- O link assinado que a API devolve ao cliente é relativo ao prefixo que ele usa. O
  do MCP é absoluto, em `/api/v1`. A assinatura não inclui o caminho, então os links
  já emitidos continuam válidos.
- O consentimento MCP recebe um cookie para cada caminho, com o mesmo valor.
- `access-matrix.tsv` declara quem chama cada rota. O teste a confere nos dois
  prefixos e falha para rota sem linha.

## Alternativas consideradas

- **Remover `/api/v1` no Nginx e manter a API na raiz.** Não mudaria a API, mas o
  contrato continuaria diferente do caminho público.
- **Mapear cada rota nos dois caminhos.** Exigiria duplicar as regras de acesso e
  o contrato OpenAPI.
- **`server.servlet.context-path`.** Levaria junto OAuth, MCP e imagens.

## Consequências

- O vhost precisa ser aplicado antes da SPA nova (`ORIENS_NGINX_APPLY=true`). Com o
  vhost antigo, `/api/v1` responde 401 ou 404.
- Depois de voltar a API, uma aba aberta com a SPA nova recebe 401 ou 404 até recarregar.
- O rótulo `uri` das métricas HTTP passa a trazer `/api/v1`.
- Remover o caminho antigo é apagar o filtro, o cookie extra e o bloco do Nginx.
