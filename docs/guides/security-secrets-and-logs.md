# Segredos e logs

## Segredos

- Use variáveis de ambiente provisionadas pelo workflow ou pelo operador.
  Registre nomes e placeholders em `.env.example`. O deploy usa os segredos
  do ambiente `production` e o script gera a configuração remota com `umask 077`.
  [Variáveis](../../.env.example) · [Workflow](../../.github/workflows/deploy.yml) ·
  [Script de deploy](../../scripts/deploy.sh)
- O login não usa segredo de assinatura: a sessão fica no PostgreSQL
  ([ADR 018](../decisions/018-sessao-cookie-idp-proprio.md)). Links de anexos
  são assinados e verificados só com `ORIENS_ATTACHMENT_SIGNING_SECRET`, de pelo
  menos 32 bytes; sem ela a API não sobe. A API e o Compose não leem mais
  `JWT_SECRET` (tarefa #196, PR6): um link assinado com ele é recusado, e reabrir
  o anexo pela aplicação gera um link novo. Para a chave do MCP, siga o
  procedimento de rotação da integração.
  [Assinatura dos anexos](../../apps/api/src/main/java/com/oriens/oriens_api/service/TaskAttachmentService.java) ·
  [Rotação da chave MCP](mcp-operations-publication.md#rotação-da-chave-de-proteção)
- Se um segredo real for exposto, reporte pelo canal privado, revogue ou
  rotacione o valor e remova a ocorrência do código. O CI verifica o histórico
  alcançável com Gitleaks, com valores ocultos no resultado.
  [Canal privado](../../SECURITY.md#reporte-privado) ·
  [Política de segredos no CI](../ci-security.md#relatórios-cache-e-credenciais)

## Logs e auditoria

- Em produção, cada evento é uma linha JSON com o `traceId` da requisição
  ([ADR 024](../decisions/024-logs-json-e-id-por-requisicao.md)). O MDC guarda só esse
  identificador: não acrescente e-mail, ID de conta, caminho ou query string.
- Registre códigos, contagens e IDs de correlação. Mantenha senhas, tokens,
  cookies, cabeçalhos de autorização, corpos e URLs assinadas fora dos logs.
- Quando o PostgreSQL recusa uma linha, o detalhe do erro repete os valores dela. A propriedade
  `logServerErrorDetail=false` do driver mantém esse detalhe fora da exceção e do log.
  `WorkExceptionHandler` registra `traceId`, código, tipos e pilha no erro 5xx, sem as
  mensagens das exceções. A configuração
  da API desliga a categoria de logs do SDK MCP. Os eventos de auditoria da
  integração têm contrato próprio.
  [Handler](../../apps/api/src/main/java/com/oriens/oriens_api/controller/WorkExceptionHandler.java) ·
  [Configuração da API](../../apps/api/src/main/resources/application.properties) ·
  [Auditoria MCP](../conventions/backend/mcp.md#ferramenta-e-segurança)
- No vhost versionado, o log de acesso usa `$uri`, sem query string ou
  `Referer`. As rotas sensíveis descritas no guia do Nginx descartam o log de
  erro da requisição. Valide no ambiente de destino a configuração do Nginx e
  de outros coletores. A prova isolada verifica que marcadores sintéticos das
  queries OAuth e dos links assinados ficam fora dos logs do proxy.
  [Vhost](../../ops/nginx/oriens.conf) · [Guia do Nginx](../../ops/nginx/README.md) ·
  [Prova isolada](../../scripts/tests/prove_nginx.py)
