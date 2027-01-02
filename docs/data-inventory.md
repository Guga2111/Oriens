# Inventário de dados pessoais

O Oriens guarda tarefas, finanças pessoais, hábitos, dados de saúde e anexos de cada conta. O
inventário lista o que entra, a finalidade, onde fica, quem acessa e por quanto
tempo. Cada linha cita a fonte no repositório. Mantenha o documento em até 150
linhas e atualize-o no mesmo PR que alterar tabelas, uploads ou o acesso do MCP.
Última conferência completa: 30/11/2026, `dev` em `8fbb45f`. Saúde acrescentada em 31/12/2026 (#322 a #326). Responsável: Segurança.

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
| Lazer | itens da biblioteca com estado, favorito e fixação; ciclos de consumo com datas, nota, anotações, plataforma e total de páginas; histórico de consumo (episódios, sessões de jogo e de leitura, filmes assistidos, mudanças de estado e de nota); coleções com nome, descrição e a ordem dos itens; citações e trechos de livros por ciclo, com página e data | `library_entry`, `consumption_cycle`, `consumption_record` (V22), `collection`, `collection_item` (V25), `cycle_quote` (V27) | média; as anotações, as citações e a descrição das coleções são texto livre e o histórico revela hábitos |
| Saúde | perfil físico (sexo, data de nascimento, altura, atividade, objetivo, peso desejado, ritmo e calorias manuais), peso e dia usados no plano, momento em que o convite foi respondido; pesagens com data e observação; exercícios customizados com nome, músculos, equipamento, nota, link e até duas fotos (referência no banco, arquivo em disco); fichas de treino, com progressão, supersets e drop sets, sessões com horários, séries com carga, repetições, RIR e reduções, e nota fixa por exercício do catálogo; alimentos cadastrados com nome, porção, calorias e macros; refeições salvas com nome, alimentos, quantidades e uma foto; cardápios, com alimentos e dias da semana; refeições de cada dia, com a resposta, os alimentos, as quantidades e a foto que a refeição salva tinha; água de cada dia; metas diárias calculadas e o dia em que passaram a valer | `health_profile`, `health_weight_log` (V30), `health_custom_exercise`, `health_exercise_photo` (V31; só o ID da foto e o horário do envio, sem dono), `health_workout_routine`, `health_routine_workout`, `health_routine_exercise`, `health_workout_session`, `health_session_exercise`, `health_workout_set`, `health_exercise_note` (V32, com colunas da V35), `health_food_custom`, `health_saved_meal`, `health_saved_meal_item`, `health_meal_photo` (V33; esta só com o ID da foto e o horário do envio, sem dono), `health_meal_plan`, `health_meal_plan_item`, `health_meal_day`, `health_nutrition_entry`, `health_water_log`, `health_daily_goal` (V34), disco | alta; dado de saúde é sensível na LGPD (art. 5º, II), a observação, as notas e os nomes são texto livre e a foto pode mostrar a pessoa |
| Uso do app | visitas recentes, links rápidos, notificações, estatísticas | `work_recent_visits`, `work_quick_links`, `notifications` (V11, V1) | baixa |
| Suporte | assunto, mensagem e e-mail do chamado | `support_tickets` (V1) | média |
| Idempotência | resposta guardada de criações, com chave e `expires_at` | `creation_receipts` (V1) | média; `response_body` repete o dado criado, inclusive o texto de uma citação, uma pesagem, um exercício customizado, uma ficha, um treino, um alimento ou uma refeição, por 24 h |
| MCP | conexões, escopos, projetos autorizados, tokens e auditoria | `mcp_connections`, `mcp_connection_scopes`, `mcp_connection_projects`, `mcp_oauth_authorizations`, `mcp_oauth_token_lookup`, `mcp_authorization_flows`, `mcp_audit_events`, `mcp_rate_windows` (V4) | alta |

Fonte: migrations V1 a V34, as [entidades JPA](../apps/api/src/main/java/com/oriens/oriens_api/entity), as do [Lazer](../apps/api/src/main/java/com/oriens/oriens_api/entertainment/domain) e as da [Saúde](../apps/api/src/main/java/com/oriens/oriens_api/health/domain). `statistics_coverage` (V3), `shedlock` (V17) e o catálogo compartilhado do Lazer (`media_item`, `media_external_ref` e `anime_season_slice`, V21, e `anime_series_movie`, V28) e os catálogos da Saúde (`health_exercise_catalog`, V31; `health_food_catalog`, com a TACO, e `health_food_open_food_facts`, V33) ficam fora: guardam uma data global, as travas dos agendamentos e dados públicos das fontes, sem dono nem dado pessoal.

## 2. Armazenamento

| Local | Conteúdo | Observações |
| --- | --- | --- |
| PostgreSQL | todas as tabelas da seção 1 | Supabase, plano Free, PostgreSQL 17.6 (informação de OPS, fora do repositório); operador terceirizado, região e contrato não verificados |
| `/opt/oriens-uploads/profile-pictures` | avatares | leitura pública por URL (`permitAll` em `/profile-pictures/**`) |
| `/opt/oriens-uploads/projects-pictures` | capas de projeto | leitura pública por URL (`/projects-pictures/**`) |
| `/opt/oriens-uploads/task-attachments` | anexos privados | fora do diretório estático; download só com link assinado de 5 minutos |
| `/opt/oriens-uploads/exercise-photos` | fotos dos exercícios customizados | fora do diretório estático; abre só com link assinado de 5 minutos |
| `/opt/oriens-uploads/meal-photos` | fotos das refeições salvas | fora do diretório estático; abre só com link assinado de 5 minutos |
| Tokens e fluxos OAuth do MCP | valor cifrado em `encrypted_value` e `encrypted_request` | `mcp_oauth_token_lookup` guarda só o hash do token |
| Navegador do usuário | cookie `HttpOnly` `__Host-ORIENS_SESSION` com o id da sessão, e o token CSRF | a sessão fica no PostgreSQL (`spring_session*`, fora do backup) e vence após 16 horas sem uso ou 7 dias |
| Logs do Nginx | IP, data, método, caminho (`$uri`) e user-agent | sem query string nem `Referer` |
| Backups | `/var/backups/oriens` na VPS (root 0700): dump do banco e `tar` dos uploads, cifrados com `age`, uma vez por dia; **ainda não instalado** (PR #95). O plano Free do Supabase não tem backup automático | a única cópia fora da VPS é o snapshot semanal da Hostinger (2 retidos), que copia também esses arquivos cifrados. Decisão do CEO, sem R2 |

Fontes: [deploy](guides/deploy.md#anexos-privados-de-tarefas) ·
[uploads](guides/security-uploads.md) · [compose de produção](../ops/compose/docker-compose-prod.yml) ·
[`SecurityConstants`](../apps/api/src/main/java/com/oriens/oriens_api/security/SecurityConstants.java) ·
[`AuthContext.tsx`](../apps/client/src/context/AuthContext.tsx) ·
[vhost](../ops/nginx/oriens.conf) · [segredos e logs](guides/security-secrets-and-logs.md) ·
[backup do banco](guides/database-operations.md)

## 3. Quem acessa

| Quem | Acesso | Controle | Fonte |
| --- | --- | --- | --- |
| Usuário (SPA) | os próprios dados | sessão em cookie com CSRF; consultas filtradas pelo dono; 404 para recurso de outra conta | [segurança](conventions/backend/security.md) |
| Administrador (`ADMIN`) | lista paginada de todos os usuários e chamados, totais, troca de papéis e status ou prioridade de chamados | `@PreAuthorize("hasRole('ADMIN')")` em `/user/admin/**`, `/support/admin/**` e na mudança de status ou prioridade em `/support/ticket/**` | [`UserController`](../apps/api/src/main/java/com/oriens/oriens_api/controller/UserController.java), [`SupportController`](../apps/api/src/main/java/com/oriens/oriens_api/controller/SupportController.java) |
| Cliente MCP (Codex, Claude Code, OpenBot) | só o que o usuário autorizou na conexão | OAuth com PKCE, escopos por ação e projetos nomeados | [`docs/mcp.md`](mcp.md) · [ADR 004](decisions/004-mcp-oauth.md) |
| Agentes de IA da software house | pelo MCP, como qualquer cliente; sem acesso direto ao banco | conexão do dono da conta, revogável; sem chave estática | [contrato MCP](conventions/backend/mcp.md) |
| Operador (VPS) | banco, uploads, backups e logs | acesso ao host (SSH) | [deploy](guides/deploy.md) |
| Operador de backup (agente de OPS) | leitura de todo o banco (papel `oriens_backup_reader`) e, nos ensaios, a chave `age` | usuário `oriens-backup-op`, sem sudo geral e sem leitura de uploads nem de `/var/backups/oriens`; segredos no cofre do OpenBot | `ops/backup/README.md` (PR #95) |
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
(tarefas, finanças, hábitos, saúde). O MCP não tem ferramenta de Saúde. Não há venda nem compartilhamento com terceiros
pelo Oriens, exceto pelo MCP quando o usuário autoriza. A busca de alimentos envia ao Open Food Facts só as palavras
ou o código digitado, sem conta, IP nem outro dado da pessoa ([guia](guides/food-catalog.md#open-food-facts-como-a-api-consulta)).

## 4. Retenção

| Dado | Retenção | Fonte |
| --- | --- | --- |
| Conta e dados de uso | enquanto a conta existir; `DELETE /user/{id}` apaga tudo, sem anonimizar: tabelas, sessões, conexões MCP e chamados na hora, e anexos e fotos da Saúde nos ciclos de limpeza de 5 minutos | `AccountDeletion` · `AccountDeletionPostgresTest` |
| Avatares e capas | enquanto a conta existir; trocar a imagem ou excluir só o projeto mantém o arquivo. A exclusão da conta apaga todos, com nova tentativa a cada 5 minutos. A pendência em `picture_deletions` (V29) guarda só o ID da conta ou do projeto | `PictureDeletions` |
| Lazer | enquanto a entrada existir; remover a entrada apaga os ciclos, o histórico, as citações e a presença dela nas coleções; descartar um ciclo apaga os registros e as citações dele; excluir uma coleção ou tirar um item dela não toca na entrada; a exclusão da conta apaga tudo (`ON DELETE CASCADE` para `users`, V22, V25 e V27) | `LibraryTracking.deleteEntry` e `discardCycle`, `LibraryCollections`, `LibraryQuotes` · V22, V25, V27 |
| Saúde | enquanto a conta existir; excluir uma pesagem a apaga na hora, e a exclusão da conta apaga o perfil, as pesagens, os exercícios customizados, as fichas, os treinos, as notas, os alimentos cadastrados, as refeições salvas, os cardápios, o diário, a água e as metas (`ON DELETE CASCADE` para `users`, V30 a V34). Editar ou excluir um cardápio guarda como ele era, para os dias passados; excluir um alimento ou uma refeição salva mantém a cópia dos cardápios e dos dias. Excluir um registro de água o apaga na hora. Excluir uma ficha mantém os treinos feitos; excluir um treino apaga as séries. O exercício customizado que algum treino usou perde nota, link e fotos, e o nome e os músculos ficam enquanto a conta existir, para o histórico. A foto existe enquanto o exercício existir: trocar, remover ou excluir o exercício apaga o arquivo na hora, e a limpeza a cada 5 minutos recolhe o que sobrar, inclusive de conta excluída, a partir de 10 minutos de idade. O registro em `health_exercise_photo` sai junto com o arquivo. A foto de refeição segue as mesmas regras, com `health_meal_photo`, e fica enquanto alguma linha a usar. Um arquivo sem registro, como os enviados depois do ponto de um restore, não é apagado sozinho. Nada disso vai para os logs | `WeightLogs.delete` · `ExercisePhotoFiles` · `MealPhotoFiles` · `AccountDeletionPostgresTest` · `HealthProfilePostgresTest` · `HealthWeightsPostgresTest` · `HealthCustomExercisesPostgresTest` · `HealthSavedMealsPostgresTest` · `HealthDiaryPostgresTest` · `HealthMealPlansPostgresTest` · `HealthWorkoutHistoryPostgresTest` |
| Auditoria do MCP | 90 dias, apagada a cada 5 minutos em lotes de 1.000; a exclusão da conta apaga a auditoria na hora (`ON DELETE CASCADE`, V4), antes dos 90 dias, junto com conexões e fluxos | `McpMaintenance` · V4 |
| Fluxo de consentimento MCP | 10 minutos | `McpFlows` |
| Autorização e tokens MCP | até `expires_at`; apagados depois | `McpMaintenance` |
| Contadores de limite de uso | cerca de 1 minuto | `McpMaintenance` |
| Anexo removido ou envio pendente | 24 horas; também recolhe anexos de tarefas excluídas | [deploy](guides/deploy.md#anexos-privados-de-tarefas) |
| Link assinado de anexo e de foto de exercício | 5 minutos | [uploads](guides/security-uploads.md) |
| Backups | banco 30 dias e uploads 14, sem apagar o ponto mais novo; tabelas de tokens ficam fora do dump. O snapshot semanal da Hostinger (2 retidos) estende a retenção | `ops/backup/README.md` (em `dev` com o PR #95); hoje nenhuma, até a instalação |
| Chamados, notificações, recibos de idempotência, logs do Nginx | **sem rotina de expiração encontrada** no código ou na configuração | [`entity`](../apps/api/src/main/java/com/oriens/oriens_api/entity) · [vhost](../ops/nginx/oriens.conf) |

Os backups expiram pela retenção definida. Um dado excluído segue nos backups por até
30 dias (banco) e 14 (uploads), e nos snapshots da Hostinger enquanto existirem. Restaurar
um backup traz a conta de volta: [refaça as exclusões](guides/database-operations.md#exclusões-de-conta-depois-do-backup).

## 5. Riscos e lacunas

| # | Risco | Gravidade | Ação sugerida |
| --- | --- | --- | --- |
| 1 | Sem exportação de dados da conta (LGPD, art. 18). A exclusão, que respondia 409 para toda conta, foi corrigida na tarefa #206. Capas de projetos excluídos sem recibo de criação não têm dono identificável e ficam no disco | importante | criar a exportação; inventário operacional único das capas órfãs |
| 2 | Cadastro público sem verificação de e-mail (`/user/register`) | importante | decisão D17; limite de taxa no login e no cadastro (fase 2) |
| 3 | Backup só na VPS (decisão do CEO): origem e cópia dividem o disco, quem tem root apaga os backups, e a única cópia externa é o snapshot semanal (RPO de até 7 dias). Até a instalação não há backup algum | alta | instalar e ensaiar (#157); cópia periódica dos arquivos cifrados fora da VPS, sem custo; `docs/runbook.md` |
| 4 | Avatares e capas têm leitura pública por URL | menor | manter só imagens; avaliar link assinado se a capa tiver dado sensível |
| 5 | ~~JWT em `localStorage` sofre exfiltração por XSS~~ resolvido pela sessão em cookie `HttpOnly` com CSRF (ADR 018, tarefa #196) | — | — |
| 6 | Dados financeiros e de localização podem ir a provedores de IA pelo MCP | importante | manter o consentimento por escopo; informar o usuário (`docs/mcp.md`) |
| 7 | ~~`password_reset_token` existe no schema e não aparece no código Java~~ resolvido: a V18 apagou a tabela (tarefa #196) | — | — |
| 8 | Tabelas sem expiração (chamados, notificações, recibos) crescem sem limite | menor | definir prazo de retenção por tabela |
| 9 | Termos de uso e política de privacidade não constam no repositório | importante | encaminhar à revisão jurídica, com a base legal dos dados de saúde (LGPD, art. 11) |
| 10 | Logs do Nginx guardam IP e user-agent sem prazo de rotação documentado | menor | definir a rotação (logrotate) e registrá-la |
| 11 | Supabase opera o banco com dados financeiros. A região do projeto e o contrato (LGPD, arts. 33 e 39) não foram conferidos | importante | confirmar a região e as condições do plano Free; registrar o fornecedor como operador |

Classificação: gravidade é julgamento de Segurança, sem fonte oficial. A base
legal é a Lei 13.709/2018 (LGPD).

## 6. Pendências fora do repositório

1. Instalar o backup e registrar o primeiro ensaio (#157); Regis confere a
   região do projeto Supabase (D7, D25).
2. Confirmar a retenção real dos logs do Nginx e do journal do host.
3. Revisão jurídica da política de privacidade e dos termos (D54).

[Segurança do Oriens](../SECURITY.md) · [Dívida conhecida](conventions/debt.md)
