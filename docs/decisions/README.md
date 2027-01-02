# Decisões de arquitetura

Estes registros descrevem as escolhas vigentes e seus custos. Consulte os
guias vinculados para procedimentos e contratos atuais.

A partir do ADR 008, cada registro traz status, data, tarefa e decisores, conforme
a decisão 81 do padrão SaaS. Os ADRs 008 a 013 registram desvios do padrão
aprovados pelo CEO. O ADR 018 substitui o 013 e registra o desvio das decisões 13
e 15. Os ADRs 014 e 015 registram desvios aprovados pelo CTO: o
caminho desta pasta e o limite de linhas dos registros datados. Um ADR aceito
não é editado: um novo ADR o substitui.

| ADR | Decisão |
|---|---|
| [001](001-flyway.md) | Flyway e validação de schema |
| [002](002-posse.md) | Posse na consulta e resposta 404 |
| [003](003-concorrencia.md) | Versões, locks e `If-Match` |
| [004](004-mcp-oauth.md) | OAuth delegado para MCP |
| [005](005-cliente.md) | shadcn/ui e TanStack Query |
| [006](006-monorepo.md) | Layout do monorepo |
| [007](007-deploy.md) | Topologia do deploy |
| [008](008-posse-por-usuario.md) | Posse por usuário em vez de organização (desvio da D40) |
| [009](009-uploads-em-disco.md) | Uploads no disco do host (desvio da D45) |
| [010](010-react-router.md) | React Router no cliente (desvio da D56) |
| [011](011-fuso-do-produto.md) | Fuso `America/Recife` no relógio do produto (desvio da D104) |
| [012](012-mcp-no-lugar-de-api-publica.md) | MCP no lugar de API pública (desvio da D106) |
| [013](013-login-proprio-temporario.md) | Login próprio, temporário até a fase 3 (substituído pelo 018) |
| [014](014-caminho-dos-adrs.md) | Caminho e numeração dos ADRs (desvio da D81) |
| [015](015-registros-datados-fora-do-limite.md) | Specs e planos datados fora do limite de linhas (desvio da D82) |
| [016](016-release-por-tag.md) | Release por tag e deploy pelo digest |
| [017](017-erros-em-problem-details.md) | Erros da API em Problem Details |
| [018](018-sessao-cookie-idp-proprio.md) | Sessão em cookie com IdP próprio (desvio da D13 e D15; substitui o 013) |
| [019](019-pacote-entertainment-por-funcionalidade.md) | Pacote `entertainment/` por funcionalidade, em ports e adapters (desvio do guia de estrutura) |
| [020](020-bun-no-cliente.md) | Bun no cliente, no lugar do npm (D34) |
| [021](021-prefixo-api-v1.md) | Prefixo `/api/v1` da API (o 023 substitui a parte do caminho antigo) |
| [022](022-paginacao-das-listas.md) | Paginação das listas da API e rotas aposentadas |
| [023](023-remocao-do-caminho-antigo.md) | Remoção do caminho antigo da API |
| [024](024-logs-json-e-id-por-requisicao.md) | Logs em JSON, identificador por requisição e OpenTelemetry adiado (desvio da D53) |
| [025](025-cliente-fora-do-compose-de-dev.md) | Cliente fora do Compose de desenvolvimento (desvio da D39) |
| [026](026-maven-na-api.md) | Maven na API (desvio da D35) |
| [027](027-eslint-no-cliente.md) | ESLint no cliente (desvio da D37) |
| [028](028-pacote-health-por-funcionalidade.md) | Pacote `health/` por funcionalidade, no desenho do 019 (desvio do guia de estrutura) |
