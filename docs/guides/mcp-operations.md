# Configuração e operação do MCP

Guia do operador. Consulte também o [contrato e os limites do MCP](../conventions/backend/mcp.md).

## Habilitar no Docker local

O Compose de desenvolvimento lê `.env` na raiz e repassa as opções MCP para
o Spring. O recurso continua desligado quando `ORIENS_MCP_ENABLED` não é definido.
A porta da API de desenvolvimento fica restrita a `127.0.0.1`.

No arquivo `.env`, preserve o `JWT_SECRET` existente e configure:

```dotenv
ORIENS_MCP_ENABLED=true
ORIENS_MCP_ISSUER=http://127.0.0.1:5173
ORIENS_MCP_FRONTEND=http://127.0.0.1:5173
ORIENS_MCP_ENCRYPTION_PASSWORD=<segredo aleatório estável com pelo menos 32 caracteres>
ORIENS_MCP_ENCRYPTION_SALT=<32 caracteres hexadecimais aleatórios>
ORIENS_MCP_CODEX_REDIRECTS=http://127.0.0.1/callback
ORIENS_MCP_CLAUDE_REDIRECTS=http://localhost:8765/callback
```

Guarde esse arquivo fora do Git, com permissão `600`. Gere os dois valores de
proteção uma vez e preserve-os entre reinícios; substituí-los exige o procedimento
de rotação do runbook. O schema MCP é criado pelo Flyway quando a API sobe.

Na raiz do repositório, recrie somente a API:

```sh
docker compose --env-file .env -f ops/compose/docker-compose.dev.yml up -d --no-deps oriens-api-dev
```

Se a imagem ainda não contém a implementação MCP, acrescente `--build` ao
comando. O banco e seu volume não precisam ser recriados.

O Vite repassa `/api`, `/oauth2`, `/.well-known` e `/mcp` para a API, como o nginx em
produção, e reescreve o caminho do cookie de consentimento para
`/api/integrations/mcp/`. Por isso o issuer local é a origem do Vite: o cliente MCP
abre `/oauth2/authorize` por ela, e o cookie de correlação fica na mesma origem da tela. Reinicie o Vite se necessário e abra
**http://127.0.0.1:5173/config**. `ORIENS_MCP_FRONTEND` deve ser essa mesma origem,
porque a decisão exige o `Origin` da interface; não troque por `localhost`. Em seguida, siga os passos de
conexão abaixo. Habilitar o servidor não concede permissões a nenhum cliente.

Para desligar, defina `ORIENS_MCP_ENABLED=false` e execute novamente o comando
Compose. As conexões/histórico persistidos são preservados.

## Instalação e rollback

O schema MCP são as migrações Flyway `V4__mcp_account`, `V5__mcp_work` e `V6__mcp_finance`,
aplicadas pela API no startup, em transação e com lock do Flyway. Um banco instalado pelos
antigos runners é adotado por `LegacySchemaSeal`: a revisão em `oriens_schema_baseline` vira o
baseline do Flyway e só as migrações seguintes rodam. Revisão desconhecida impede o startup.

Antes de publicar em banco real, identificar ambiente, host, banco e operador e fazer backup
com [backup e restore ensaiado em banco isolado](database-operations.md).

Rollback de aplicação preserva o schema aditivo. Desabilitar MCP e autorizações
antes de publicar código anterior. Não apagar conexões/histórico para reverter
código. Recuperação de banco ocorre em alvo novo/isolado, com troca coordenada;
nunca sobrescrever automaticamente o banco atual.

## Configuração

`ORIENS_MCP_ENABLED` é falso na ausência de configuração. Quando falso, as rotas
reservadas MCP/OAuth não caem na autenticação JWT genérica. API normal e login
continuam funcionando. Quando verdadeiro, issuer, frontend, chave/salt externos
e callbacks dos dois clientes são obrigatórios. Consulte `.env.example`.

- `ORIENS_MCP_ISSUER`: origem HTTPS pública da API, sem caminho/query/fragmento.
- `ORIENS_MCP_FRONTEND`: origem HTTPS confiável da interface. Os testes permitem
  explicitamente HTTP em `127.0.0.1`, com origens/portas distintas.
- `ORIENS_MCP_ENCRYPTION_PASSWORD`: segredo gerido externamente, mínimo 32 caracteres.
- `ORIENS_MCP_ENCRYPTION_SALT`: salt hexadecimal externo, mínimo 16 bytes.
- `ORIENS_MCP_CODEX_REDIRECTS`: callbacks exatos do registro `oriens-codex`.
- `ORIENS_MCP_CLAUDE_REDIRECTS`: callbacks exatos do registro `oriens-claude-code`.
- `ORIENS_MCP_OPENBOT_ENABLED`: opcional, falso por padrão. Com MCP habilitado,
  `true` registra o cliente público `oriens-openbot` com o callback exato
  `http://127.0.0.1:28417/mcp-auth`, incluindo porta e caminho. Para configuração
  do Spring sem Compose, use `ORIENS_MCP_OPENBOTENABLED`.

Os registros públicos são configuração determinística, com IDs estáveis entre
instâncias, sem DCR, secrets ou autoaprovação. Novos clientes exigem registro e
callbacks próprios. O Codex mantém a porta variável em IP loopback pela validação
nativa do Spring. O Claude Code mantém o callback `localhost` exato. Configure
o OpenBot pela seção de login do próprio cliente. [Conectar o OpenBot](../mcp.md#conectar-o-openbot)

Ative a opção do OpenBot no `.env` do Compose ou na variável
`ORIENS_MCP_OPENBOT_ENABLED` do ambiente de publicação do GitHub Actions.
Use o mesmo valor em todas as instâncias da API. Com a opção desligada, novas
autorizações e o uso de tokens do OpenBot ficam indisponíveis. Conexões e
histórico são preservados. Revogue as conexões em **Integrações** para que
continuem encerradas após uma eventual reativação.

O issuer/recurso não dependem de `Host` ou forwarded headers. No proxy real,
conferir os metadados por HTTPS e não registrar Authorization, corpos OAuth,
códigos, cookies ou query strings de callbacks. Diagnósticos do SDK que podem
incluir dados de entrada estão desligados; auditoria explícita registra metadados.

A ponte redireciona para `/config?mcpFlow=<id opaco>`. Ela não inclui credencial e não
aprova nada automaticamente. A tela consulta e decide o fluxo com a sessão da SPA
(cookie de sessão e `X-XSRF-TOKEN`, ou o JWT legado com a flag desligada) e o cookie
de correlação.

## Continuação

- [Operação e publicação](mcp-operations-publication.md)
