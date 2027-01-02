# Setup e verificação local

Use Make, Java 25, Docker com Compose, Bun, Node 22 (22.13 ou mais novo) e Python 3 para as rotinas
documentais e operacionais. As aplicações mantêm seus manifests e lockfiles.

O Bun instala os pacotes e executa os scripts do cliente. Vite, Vitest, ESLint e
Playwright continuam rodando em Node ([ADR 020](../decisions/020-bun-no-cliente.md)).
A versão exata do Bun fica só em `packageManager` do
[`package.json`](../../apps/client/package.json), que o CI também lê. Confira com
`bun --version` e instale essa versão, se preciso, na raiz:

```sh
curl -fsSL https://bun.com/install | bash -s "bun-v$(sed -n 's/.*"packageManager": "bun@\(.*\)".*/\1/p' apps/client/package.json)"
```

Na raiz, `make help` lista os atalhos. `make test` combina a suíte Maven
(PostgreSQL 17 pelo Testcontainers) e a suíte Vitest. Use `make test-postgres` para a suíte isolada,
`make lint` para ESLint, `make build` para gerar o JAR e a SPA, e `make e2e`
com Chromium instalado e a API de teste iniciada. Os comandos abaixo descrevem
cada aplicação. Consulte o [pre-commit local](pre-commit.md) para verificações
rápidas por commit e o [ADR de layout](../decisions/006-monorepo.md) para a
organização do repositório.

## Ambiente local

Na raiz do repositório, use [.env.example](../../.env.example) como modelo para
`.env` e configure `ORIENS_ATTACHMENT_SIGNING_SECRET` com pelo menos 32 bytes; sem
ela a API não sobe. O Compose local
publica a API em `127.0.0.1:8080` e o PostgreSQL 17 em `127.0.0.1:5432`, e a API espera o
banco ficar pronto. O cliente roda fora do Compose ([ADR 025](../decisions/025-cliente-fora-do-compose-de-dev.md)).
Avatares e capas enviados nesse ambiente ficam em `/opt/oriens-uploads`
dentro do contêiner da API e são descartados quando o contêiner é removido.

```sh
docker compose -f ops/compose/docker-compose.dev.yml config -q
docker compose -f ops/compose/docker-compose.dev.yml up -d
```

Para habilitar a integração, siga a [configuração local do MCP](mcp-operations.md#habilitar-no-docker-local).

Ao criar a conta de demonstração, o perfil `dev` sem `prod` prepara a tarefa
**Explorar o editor de descrição** em **Hoje** e no projeto **Lançamento do
portfólio**. A descrição inclui um diagrama Mermaid e uma tabela. A criação
das amostras ocorre só na inicialização da conta de demonstração.

### Dados do PostgreSQL 15

O banco local começa vazio, só com a conta de demonstração, em `oriens-api_postgres17_data_dev`.
O 17 não lê os arquivos do 15: o volume antigo, `oriens-api_postgres_data_dev`, fica intacto e
sem uso. Para copiar os dados dele, se `docker volume inspect oriens-api_postgres_data_dev` o
encontrar, exporte com o Compose parado (dois servidores no mesmo volume o corrompem):

```sh
docker compose -f ops/compose/docker-compose.dev.yml stop
docker run -d --rm --name oriens_pg15 --network none -v oriens-api_postgres_data_dev:/var/lib/postgresql/data postgres:15-alpine
docker exec oriens_pg15 sh -c 'until pg_isready -h 127.0.0.1; do sleep 1; done'
docker exec oriens_pg15 pg_dump -U oriensuser -Fc oriensdb > ~/oriens-pg15.dump
docker stop oriens_pg15
```

Se o `pg_dump` terminou sem erro, restaure. O `dropdb` **apaga o banco novo**, não o volume antigo:

```sh
docker compose -f ops/compose/docker-compose.dev.yml up -d --wait oriens-postgres-dev
docker exec oriens_postgres_dev dropdb -U oriensuser --if-exists oriensdb
docker exec oriens_postgres_dev createdb -U oriensuser oriensdb
docker exec -i oriens_postgres_dev pg_restore -U oriensuser -d oriensdb --single-transaction < ~/oriens-pg15.dump
docker compose -f ops/compose/docker-compose.dev.yml up -d
```

Confira os dados no app. Só então, se quiser, remova a cópia e o volume antigo, sem volta:
`rm ~/oriens-pg15.dump` e `docker volume rm oriens-api_postgres_data_dev`.

## API

Em `apps/api/`, use o Maven Wrapper.

```sh
./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false
```

Os testes com banco rodam em PostgreSQL 17 pelo Testcontainers, que precisa
de Docker: um contêiner por execução, e cada classe com `@PostgresTest` ganha
um banco vazio com o schema do Flyway. Não há H2. As três classes MCP excluídas
rodam pelo script, que é o que o job `test-postgres` do CI chama. Passe classes
como argumentos para escolher outras.

```sh
scripts/postgres-tests.sh
scripts/postgres-tests.sh WorkApiPostgresTest
```

Sem Docker, suba um PostgreSQL 17 em loopback e aponte
`ORIENS_TEST_POSTGRES_URL=jdbc:postgresql://127.0.0.1:PORTA/postgres` (usuário
`postgres`; `ORIENS_TEST_POSTGRES_USER` e `ORIENS_TEST_POSTGRES_PASSWORD`
mudam isso). Os testes criam e usam bancos `oriens_*_proof` nesse servidor.

Se a suíte Maven regravar `docs/contracts/openapi.json`, o contrato HTTP mudou.
Confira o diff e faça commit dele junto com a mudança
([contrato HTTP](../conventions/backend/http.md#contrato-http-dtos-e-validação)).
Depois rode `bun run api:types` em `apps/client` para regerar os tipos do cliente.

Leia os [padrões de testes da API](../conventions/backend/tests.md).

## Cliente

Execute os comandos em `apps/client/`.

```sh
bun ci
bun run dev
bun run lint
bun run test
bun run build
```

Use `bun run test`, que chama o Vitest. `bun test` é o runner do próprio Bun e não
serve para esta suíte. `bun ci` instala exatamente o `bun.lock` e falha se ele divergir
do `package.json`; depois de mudar uma dependência, rode `bun install` e faça commit dos
dois. Nenhum pacote executa script de instalação (`trustedDependencies` vazio): só libere
um nome ali quando a ferramenta não funcionar sem ele.

Abra o Vite em `http://localhost:5173`. Como o nginx em produção, o Vite repassa `/api/v1`,
as imagens em `/api`, `/oauth2`, `/.well-known` e `/mcp` para a API (`ORIENS_API_PROXY_TARGET`, padrão
`http://localhost:8080`), e o cliente usa `VITE_API_BASE_URL=/api/v1`. Assim o cookie de
sessão é da mesma origem da SPA, e o cookie de consentimento
MCP vale em `/api/v1/integrations/mcp/`.

O cliente entra só pela sessão em cookie `HttpOnly` com CSRF
([ADR 018](../decisions/018-sessao-cookie-idp-proprio.md)) e não guarda token. Ao abrir,
ele chama `GET /auth/csrf` e `GET /auth/me`.

Mantenha a API local em execução durante os testes E2E.

```sh
bun run playwright install chromium
bun run test:e2e
```

O Playwright cria uma conta sintética. A API padrão é `http://localhost:8080`.
Ao usar outra API de teste, defina `E2E_API_BASE_URL` e `ORIENS_API_PROXY_TARGET` com a
mesma URL e reinicie o Vite se já estiver em execução. `e2e/session.spec.ts` cobre o
modo da flag em uso: rode a suíte com a flag ligada e desligada. O fluxo MCP exige
`ORIENS_MCP_ENABLED=true`, `ORIENS_MCP_ISSUER` e `ORIENS_MCP_FRONTEND` iguais a
`http://127.0.0.1:5173` (a API só aceita HTTP nesse host) e o callback
`http://127.0.0.1/callback` em `ORIENS_MCP_CODEX_REDIRECTS`.
Leia os [padrões de testes do cliente](../conventions/frontend/tests.md).

Para rodar contra uma cópia descartável da produção, como no CI, use o
[ambiente efêmero](e2e-environment.md).
