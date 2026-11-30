# Inventário de dados pessoais

O Oriens guarda tarefas, finanças pessoais, hábitos e anexos de cada conta. O
inventário lista o que entra, a finalidade, onde fica, quem acessa e por quanto
tempo. Cada linha cita a fonte no repositório. Mantenha o documento em até 150
linhas e atualize-o no mesmo PR que alterar tabelas, uploads ou o acesso do MCP.
Última conferência: 30/11/2026, `dev` em `8fbb45f`. Responsável: Segurança.

**Princípios.** Colete só o necessário. Cada registro tem um dono (`user_id`) e a
API filtra por ele. [Autorização](conventions/backend/security.md#autorização-e-idor) ·
[Posse](decisions/002-posse.md)

## 1. Categorias de dados e onde ficam

Todas as tabelas ficam no PostgreSQL, com schema em
[`db/migration/postgresql`](../apps/api/src/main/resources/db/migration/postgresql).
Não há campo com documento (CPF), cartão ou conta bancária. Os valores financeiros
são lançamentos digitados pelo usuário.

| Categoria | Dados | Tabelas (migration) | Sensibilidade |
| --- | --- | --- | --- |
| Conta | nome, e-mail, telefone, senha (hash), papel, preferências, URL do avatar | `users` (V1) | alta |
| Finanças | valor, data, descrição, categoria, recorrência | `financial_entry`, `financial_occurrences`, `tags` (V1, V3) | alta |
| Investimentos | nome do ativo, classe, avaliações e movimentos | `investments`, `investment_valuations`, `investment_movements` (V15) | alta |
| Tarefas | título, descrição, datas, endereço, latitude e longitude | `tasks`, `task_labels`, `task_label_assignments` (V1, V2) | média; a localização é dado pessoal |
| Projetos | título, descrição, capa, objetivos, atividade | `project`, `project_objectives`, `project_columns`, `project_activity` (V1, V10, V16) | média |
| Hábitos | nome, agenda, pausas e execuções | `habits`, `habit_schedules`, `habit_pauses`, `habit_executions` (V3, V7) | média |
| Anexos | imagem ou vídeo de tarefa (metadados no banco, arquivo em disco) | `task_attachments` (V14), disco | alta |
| Uso do app | visitas recentes, links rápidos, notificações, estatísticas | `work_recent_visits`, `work_quick_links`, `notifications` (V11, V1) | baixa |
| Suporte | assunto, mensagem e e-mail do chamado | `support_tickets` (V1) | média |
| Idempotência | resposta guardada de criações, com chave e `expires_at` | `creation_receipts` (V1) | média; `response_body` repete o dado criado |
| MCP | conexões, escopos, projetos autorizados, tokens e auditoria | `mcp_connections`, `mcp_connection_scopes`, `mcp_connection_projects`, `mcp_oauth_authorizations`, `mcp_oauth_token_lookup`, `mcp_authorization_flows`, `mcp_audit_events`, `mcp_rate_windows` (V4) | alta |
| Redefinição de senha | token e validade | `password_reset_token` (V1) | alta; sem uso no código (ver riscos) |

Fonte: migrations V1 a V16 e [entidades JPA](../apps/api/src/main/java/com/oriens/oriens_api/entity). `statistics_coverage` (V3) fica fora: guarda só uma data global, sem dado pessoal.

## 2. Armazenamento

| Local | Conteúdo | Observações |
| --- | --- | --- |
| PostgreSQL | todas as tabelas da seção 1 | versão e agenda de dumps ainda não conferidas na VPS (ver pendências) |
| `/opt/oriens-uploads/profile-pictures` | avatares | leitura pública por URL (`permitAll` em `/profile-pictures/**`) |
| `/opt/oriens-uploads/projects-pictures` | capas de projeto | leitura pública por URL (`/projects-pictures/**`) |
| `/opt/oriens-uploads/task-attachments` | anexos privados | fora do diretório estático; download só com link assinado de 5 minutos |
| Tokens e fluxos OAuth do MCP | valor cifrado em `encrypted_value` e `encrypted_request` | `mcp_oauth_token_lookup` guarda só o hash do token |
| Navegador do usuário | JWT em `localStorage` (`authToken`) | expira em 16 horas |
| Logs do Nginx | IP, data, método, caminho (`$uri`) e user-agent | sem query string nem `Referer` |
| Backups | dump do PostgreSQL e cópia de `/opt/oriens-uploads` | processo manual documentado; agenda e retenção não estão no repositório |

Fontes: [deploy](guides/deploy.md#anexos-privados-de-tarefas) ·
[uploads](guides/security-uploads.md) · [compose de produção](../ops/compose/docker-compose-prod.yml) ·
[`SecurityConstants`](../apps/api/src/main/java/com/oriens/oriens_api/security/SecurityConstants.java) ·
[`AuthContext.tsx`](../apps/client/src/context/AuthContext.tsx) ·
[vhost](../ops/nginx/oriens.conf) · [segredos e logs](guides/security-secrets-and-logs.md) ·
[backup do banco](guides/database-operations.md)

## 3. Quem acessa

| Quem | Acesso | Controle | Fonte |
| --- | --- | --- | --- |
| Usuário (SPA) | os próprios dados | JWT de 16 horas; consultas filtradas pelo dono; 404 para recurso de outra conta | [segurança](conventions/backend/security.md) |
| Administrador (`ADMIN`) | lista de todos os usuários, troca de papéis e status ou prioridade de chamados | `@PreAuthorize("hasRole('ADMIN')")` em `/user/admin/**` e `/support/ticket/**` | [`UserController`](../apps/api/src/main/java/com/oriens/oriens_api/controller/UserController.java), [`SupportController`](../apps/api/src/main/java/com/oriens/oriens_api/controller/SupportController.java) |
| Cliente MCP (Codex, Claude Code, OpenBot) | só o que o usuário autorizou na conexão | OAuth com PKCE, escopos por ação e projetos nomeados | [`docs/mcp.md`](mcp.md) · [ADR 004](decisions/004-mcp-oauth.md) |
| Agentes de IA da software house | pelo MCP, como qualquer cliente; sem acesso direto ao banco | conexão do dono da conta, revogável; sem chave estática | [contrato MCP](conventions/backend/mcp.md) |
| Operador (VPS) | banco, uploads, backups e logs | acesso ao host (SSH) | [deploy](guides/deploy.md) |
| Prometheus | métricas da aplicação | porta de gestão, nunca publicada | `SecurityConfig` |

**MCP e agentes.** Tudo começa negado. O usuário escolhe ações (leitura, criação,
edição, exclusão) e projetos. Finanças usam escopos próprios e cobrem a conta
inteira, sem filtro por projeto. A leitura de tarefas inclui descrição e
localização. O access token dura 15 minutos, e a renovação é opcional, com
limite de 30 dias. O Oriens não executa modelo de IA: **os dados autorizados são
entregues ao cliente e podem ser processados pelo provedor dele**, fora do
controle do Oriens, e revogar não apaga o que já foi entregue. O histórico de
auditoria registra ação, resultado, identificadores e nomes de campos, sem o
conteúdo. Fonte: [`docs/mcp.md`](mcp.md#escolher-acesso).

**Finalidade.** Os dados existem para a gestão pessoal do próprio usuário
(tarefas, finanças, hábitos). Não há venda nem compartilhamento com terceiros
pelo Oriens, exceto pelo MCP quando o usuário autoriza.

## 4. Retenção

| Dado | Retenção | Fonte |
| --- | --- | --- |
| Conta e dados de uso | enquanto a conta existir; exclusão em `DELETE /user/{id}` | `UserServiceImpl.deleteUser` |
| Auditoria do MCP | 90 dias, apagada a cada 5 minutos em lotes de 1.000; a exclusão da conta apaga a auditoria na hora (`ON DELETE CASCADE`, V4), antes dos 90 dias, junto com conexões e fluxos | `McpMaintenance` · V4 |
| Fluxo de consentimento MCP | 10 minutos | `McpFlows` |
| Autorização e tokens MCP | até `expires_at`; apagados depois | `McpMaintenance` |
| Contadores de limite de uso | cerca de 1 minuto | `McpMaintenance` |
| Anexo removido ou envio pendente | 24 horas; também recolhe anexos de tarefas excluídas | [deploy](guides/deploy.md#anexos-privados-de-tarefas) |
| Link assinado de anexo | 5 minutos | [uploads](guides/security-uploads.md) |
| Backups | **não definida no repositório**; os dumps devem ter retenção aprovada | [backup](guides/database-operations.md) |
| Chamados, notificações, recibos de idempotência, logs do Nginx | **sem rotina de expiração encontrada** no código ou na configuração | [`entity`](../apps/api/src/main/java/com/oriens/oriens_api/entity) · [vhost](../ops/nginx/oriens.conf) |

Os backups expiram pela retenção que o operador definir. Até a definição, um dado
excluído pode continuar nos dumps por tempo indeterminado.

## 5. Riscos e lacunas

| # | Risco | Gravidade | Ação sugerida |
| --- | --- | --- | --- |
| 1 | Sem exportação de dados da conta, e a exclusão tende a falhar para toda conta (análise estática, **não testada em execução**). O cadastro cria tags padrão (`UserCreatedListener`) e `tags.user_id` é `ON DELETE RESTRICT`. `deleteUser` só chama `userRepository.delete`, e o JPA só cascateia `tasks`. Tabelas com `RESTRICT` para `users`: `password_reset_token`, `tags`, `financial_entry`, `notifications`, `support_tickets`, `project`, `tasks`, `creation_receipts` (V1), `task_labels` (V2), `habits` (V3) e `investments` (V15). Também não há rotina que apague os arquivos de `/opt/oriens-uploads`. LGPD, art. 18 (acesso e eliminação) | alta | teste de exclusão ponta a ponta, migration de cascata ou rotina de exclusão que apague também os arquivos; criar a exportação |
| 2 | Cadastro público sem verificação de e-mail (`/user/register`) | importante | decisão D17; limite de taxa no login e no cadastro (fase 2) |
| 3 | Backups sem retenção ou agenda documentadas | importante | OPS define RPO, RTO e retenção no `docs/runbook.md` (item 1.6) |
| 4 | Avatares e capas têm leitura pública por URL | menor | manter só imagens; avaliar link assinado se a capa tiver dado sensível |
| 5 | JWT em `localStorage` sofre exfiltração por XSS | importante | cookie `HttpOnly` com CSRF (fase 3) |
| 6 | Dados financeiros e de localização podem ir a provedores de IA pelo MCP | importante | manter o consentimento por escopo; informar o usuário (`docs/mcp.md`) |
| 7 | `password_reset_token` existe no schema e não aparece no código Java | menor | confirmar que não há fluxo ativo e planejar a remoção por migration |
| 8 | Tabelas sem expiração (chamados, notificações, recibos) crescem sem limite | menor | definir prazo de retenção por tabela |
| 9 | Termos de uso e política de privacidade não constam no repositório | importante | encaminhar à revisão jurídica |
| 10 | Logs do Nginx guardam IP e user-agent sem prazo de rotação documentado | menor | definir a rotação (logrotate) e registrá-la |

Classificação: gravidade é julgamento de Segurança, sem fonte oficial. A base
legal é a Lei 13.709/2018 (LGPD).

## 6. Pendências fora do repositório

1. Regis confere na VPS a versão do PostgreSQL, o agendamento dos dumps, a
   retenção e o backup de `/opt/oriens-uploads` (D7, D25).
2. Confirmar a retenção real dos logs do Nginx e do journal do host.
3. Revisão jurídica da política de privacidade e dos termos (D54).

[Segurança do Oriens](../SECURITY.md) · [Dívida conhecida](conventions/backend/security.md)
