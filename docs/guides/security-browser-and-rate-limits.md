# CORS e limites de taxa

## CORS

`CorsConfig` mantém uma lista explícita de origens, incluindo o Vite em
`http://localhost:5173`. Com MCP habilitado, acrescenta a origem do frontend
configurada para a integração. A política permite credenciais, aceita os
cabeçalhos da requisição e expõe `Authorization`, `ETag` e `X-Request-Id`.
Consulte o código para as origens e os métodos vigentes. CORS controla o
acesso pelo navegador. A API continua validando autenticação e posse.
[Configuração CORS](../../apps/api/src/main/java/com/oriens/oriens_api/CorsConfig.java) ·
[Autenticação e posse](../conventions/backend/security.md)

Ao mudar uma origem, confira o preflight da interface autorizada e a recusa
de uma origem fora da lista. `McpDisabledSecurityTest` cobre ambos os casos
com a integração desligada, e `McpTokenPreflightTest` cobre `/oauth2/token` com
ela ligada: o filtro do indicador de recurso deixa o preflight seguir para o
CORS. A ponte OAuth também valida a origem do frontend
na API e tem teste com navegador real, habilitado por `MCP_BROWSER_PROOF=1`.
[Teste de preflight](../../apps/api/src/test/java/com/oriens/oriens_api/security/McpDisabledSecurityTest.java) ·
[Preflight do token](../../apps/api/src/test/java/com/oriens/oriens_api/security/McpTokenPreflightTest.java) ·
[Teste de navegador](../../apps/api/src/test/java/com/oriens/oriens_api/work/McpPostgresTest.java) ·
[Operação da ponte OAuth](mcp-operations.md#configuração)

## Proteção contra frames

Nenhuma origem pode embutir a API. `FrameProtection` envia
`X-Frame-Options: DENY` e `Content-Security-Policy: frame-ancestors 'none'` na
chain REST e nas três chains do MCP. A chain do actuator fica fora, porque a
porta de gestão não é publicada. Não abra exceção por rota ou cliente: o OAuth
do MCP roda em janela de topo. Uma resposta com CSP própria substitui a do
Spring e precisa repetir `FrameProtection.POLICY`, como o download de anexos
(`default-src 'none'; sandbox; frame-ancestors 'none'`). A SPA não passa pela
API: os cabeçalhos dela ficam no vhost do Nginx.
[Cabeçalhos](../../apps/api/src/main/java/com/oriens/oriens_api/security/FrameProtection.java) ·
[Teste REST e MCP desligado](../../apps/api/src/test/java/com/oriens/oriens_api/security/McpDisabledSecurityTest.java) ·
[Teste das chains MCP](../../apps/api/src/test/java/com/oriens/oriens_api/work/McpPostgresTest.java) ·
[Teste do download](../../apps/api/src/test/java/com/oriens/oriens_api/security/TaskAttachmentFramingTest.java)

## Limites de taxa

`McpRateLimiter` mantém contadores no PostgreSQL. O início da autorização OAuth,
o transporte MCP e as ferramentas de domínio têm cotas próprias. Confira os
valores e pontos de aplicação no contrato. O caso `strictManagementAndSharedLimits`
exercita a recusa de nova aquisição após esgotar o orçamento de um contador.
[Contrato MCP](../conventions/backend/mcp.md#ferramenta-e-segurança) ·
[Limitador](../../apps/api/src/main/java/com/oriens/oriens_api/mcp/McpRateLimiter.java) ·
[Teste do limitador](../../apps/api/src/test/java/com/oriens/oriens_api/work/McpPostgresTest.java)
