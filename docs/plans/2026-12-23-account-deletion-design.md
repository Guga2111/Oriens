# Exclusão de conta (tarefa Oriens #206)

Situação: **aprovada pelo dono em 23/12/2026** e implementada, com a tabela nova.
Política: **excluir a conta apaga tudo, sem anonimizar**, inclusive chamados de
suporte, sessões, conexões MCP e arquivos enviados.

Ajustes feitos na implementação, sem mudar o resultado:

- Além de `users`, a transação bloqueia `project`, `goals`, `habits` e `financial_entry`.
  Os filhos dessas tabelas não têm FK para `users`, e um filho em criação faria a
  exclusão falhar.
- As sessões são revogadas logo depois do commit, para incluir um login simultâneo.
- A pendência de imagens some 10 minutos depois do pedido, no job de 5 minutos.

## Causa confirmada

Reproduzida em teste descartável com PostgreSQL 17 e as migrações V1 a V28:

- `POST /user/register` responde 201 e cria 5 linhas em `tags`.
- `DELETE /user/{id}` da conta recém-criada responde `409 VERSION_CONFLICT`. O banco
  recusa por `tags_user_id_fkey`.
- Sem as 5 etiquetas, a mesma chamada responde 204.
- `UserServiceImpl.deleteUser` só chama `userRepository.delete`. O handler converte
  toda `DataIntegrityViolationException` em 409, o que esconde a causa.

Só `tags` bloqueia uma conta nova. Com uso, bloqueiam também as outras tabelas
marcadas com `RESTRICT` abaixo.

## Dados do usuário e FKs atuais

| Dado | Tabelas | FK atual |
|---|---|---|
| Etiquetas financeiras | `tags` | `RESTRICT` para `users` |
| Finanças | `financial_entry` | `RESTRICT` para `users`, `tags` e o lançamento pai |
| Recorrências | `financial_occurrences` | `RESTRICT` para o pai; `SET NULL` para o lançamento gerado |
| Investimentos | `investments` | `RESTRICT` para `users` |
| Avaliações e movimentos | `investment_valuations`, `investment_movements` | `CASCADE` de `investments`; o movimento tem `RESTRICT` para `financial_entry` |
| Projetos | `project` | `RESTRICT` para `users` e para as colunas padrão (ciclo com `project_columns`) |
| Objetivos e colunas | `project_objectives`, `project_columns` | `RESTRICT` para `project`; sem `user_id` |
| Atividade do projeto | `project_activity` | `CASCADE` de `project` |
| Tarefas | `tasks` | `RESTRICT` para `users`, projeto, objetivo, coluna e marco |
| Etiquetas de tarefa | `task_labels`, `task_label_assignments` | `RESTRICT` para `users`; o vínculo cascateia da tarefa e tem `RESTRICT` para a etiqueta |
| Anexos | `task_attachments` | sem FK; a linha existe até o arquivo ser apagado |
| Metas | `goals`, `goal_milestones` | `RESTRICT` para `users` e `goals` |
| Hábitos | `habits`, `habit_schedules`, `habit_pauses`, `habit_executions` | `RESTRICT` para `users`, meta, marco e `habits` |
| Notificações, suporte e recibos | `notifications`, `support_tickets`, `creation_receipts` | `RESTRICT` para `users` |
| Início | `work_quick_links`, `work_recent_visits` | `CASCADE` |
| Lazer | `library_entry`, `consumption_cycle`, `consumption_record`, `cycle_quote`, `collection`, `collection_item` | `CASCADE` |
| MCP | `mcp_connections`, `mcp_connection_scopes`, `mcp_connection_projects`, `mcp_oauth_authorizations`, `mcp_oauth_token_lookup`, `mcp_authorization_flows`, `mcp_audit_events` | `CASCADE` |
| Limites de uso | `mcp_rate_windows` | sem FK; expira em cerca de 1 minuto |
| Sessões | `spring_session`, `spring_session_attributes` | sem FK para `users`; `WebSessions.revokeAll` apaga pelo `principal_name` (ID da conta) |

Ficam, por não serem dados da conta: `media_item`, `media_external_ref`,
`anime_season_slice`, `anime_series_movie`, `statistics_coverage` e `shedlock`.

Arquivos em `/opt/oriens-uploads`:

| Diretório | Nome | Hoje |
|---|---|---|
| `task-attachments` | UUID | O job de 5 minutos já apaga arquivo e linha quando a tarefa não existe, 50 por vez |
| `profile-pictures` | `<userId>_<uuid>` | Nunca é apagado, nem ao trocar a foto. **Leitura pública por URL** |
| `projects-pictures` | `<projectId>_<uuid>` | Nunca é apagado ao trocar a capa ou excluir o projeto. **Leitura pública por URL** |

## Recomendação

**Exclusão ordenada no serviço, em uma transação**, e fila durável para as imagens.

Alternativa descartada: trocar as FKs para `ON DELETE CASCADE`. O PostgreSQL aplica
`RESTRICT` na hora, então seria preciso alterar também as FKs internas (cerca de 25
restrições). A troca enfraquece a proteção nas exclusões comuns, altera constraints em
produção e não resolve os arquivos.

### 1. Serviço `AccountDeletion`

`deleteUser` delega a ele. Na mesma transação:

1. Bloquear a linha de `users` com `FOR UPDATE`. As criações concorrentes já usam essa
   linha, e as inserções com FK para `users` esperam.
2. Registrar as imagens a apagar (item 2).
3. Executar com `JdbcTemplate`, sempre filtrando pelo dono:
   1. anular as colunas padrão de `project`;
   2. `tasks`, `task_labels`;
   3. `habit_executions`, `habit_pauses`, `habit_schedules`, `habits`;
   4. `goal_milestones`, `goals`;
   5. `project_objectives`, `project_columns`, `project`;
   6. `investments`, `financial_occurrences`, `financial_entry` filhos, `financial_entry` pais;
   7. `tags`, `notifications`, `support_tickets`, `creation_receipts`;
   8. `users`, que cascateia Início, Lazer e MCP.
4. Publicar `UserAccessChangedEvent`, que já revoga as sessões. O controller já expira o
   cookie.

Essa ordem foi executada no teste descartável, com linhas em todas as tabelas com
`RESTRICT` e nas de MCP, exceto `mcp_authorization_flows`. Sobrou só `task_attachments`,
que o job recolhe. A outra conta ficou intacta. `AccountDeletionPostgresTest` cobre também
o Lazer, os fluxos OAuth e as sessões.

### 2. Migração V29 (aditiva) e limpeza das imagens

Usar o próximo número livre no momento da implementação.

```sql
CREATE TABLE picture_deletions (
    id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
    directory varchar(20) NOT NULL CHECK (directory IN ('PROFILE', 'PROJECT')),
    owner_id bigint NOT NULL,
    requested_at timestamptz NOT NULL,
    UNIQUE (directory, owner_id)
);
```

- Uma linha `PROFILE` com o ID da conta e uma `PROJECT` por projeto, sem FK, porque o dono
  deixa de existir. A linha some quando os arquivos somem.
- Depois do commit, tentar na hora. Um job com `@SchedulerLock` repete as pendências.
- Apagar só arquivos regulares cujo nome comece exatamente com `<id>_`, sem seguir links.
- Sem a tabela, uma queda entre o commit e a limpeza deixaria fotos públicas sem registro.
- Incluir os projetos já excluídos que ainda aparecem em `creation_receipts`, porque as
  capas deles continuam no disco. Capas órfãs sem recibo pedem um inventário operacional único.

### 3. Fora do banco

- **Backups:** o dado excluído segue neles até a retenção vencer (30 dias no banco e 14 nos
  uploads, segundo o [inventário](../data-inventory.md)). Restaurar um backup traz a conta de
  volta; o procedimento de restore precisa refazer as exclusões posteriores ao ponto restaurado.
- **Logs do Nginx:** guardam IP e caminhos com o ID da conta, sem prazo documentado.
- **Clientes MCP:** o que já foi entregue a eles não pode ser recolhido.

A decisão "apagar tudo" elimina a escolha entre apagar e anonimizar, que existia em
`support_tickets` (tem `user_email` e texto livre) e `mcp_audit_events` (trilha de segurança).
Os dois são apagados e deixam de servir como histórico.

## Riscos

| Risco | Tratamento |
|---|---|
| Tabela futura com `RESTRICT` volta a causar 409 | Teste que lê o catálogo do PostgreSQL e falha se uma tabela com `user_id` ou FK para dado do dono não for coberta |
| Exclusão irreversível | A API não pede senha de novo. Avaliar com o dono; mudaria o contrato, fica fora desta proposta |
| Transação longa em conta grande | Medir com volume realista; as FKs filhas sem índice podem exigir índice na mesma migração |
| Envio de imagem simultâneo | O arquivo é gravado antes da atualização da conta; o job precisa olhar de novo após alguns minutos antes de remover a pendência |
| 409 enganoso | Depois da correção, 409 nessa rota passa a ser defeito e deve gerar log |

## Rollback

A V29 só acrescenta uma tabela, que a versão anterior ignora. Voltar a API restaura o 409 e
suspende a limpeza pendente, que continua ao avançar de novo. Contas excluídas não voltam sem
restaurar backup.

## Testes

- PostgreSQL: conta recém-criada responde 204; conta com linha em **todas** as tabelas acima,
  incluindo Lazer, fluxo OAuth e anexos, não deixa nada.
- Segunda conta com os mesmos dados fica intacta; `DELETE` de outra conta responde 404 e não apaga nada.
- Sessões em dois dispositivos param de valer, o cookie expira e o token MCP é recusado.
- Falha no meio da transação não apaga nada, nem arquivos.
- Arquivos: foto e capas antigas somem; prefixo `1_` não atinge `11_…`; falha de disco mantém a
  pendência e o job conclui.
- Criação concorrente com a exclusão não deixa linha órfã nem deadlock.

Atualizar no mesmo PR o [inventário de dados](../data-inventory.md) e o
[guia de uploads](../guides/security-uploads.md).

## Observação do mesmo QA

Rota inexistente com sessão válida responde 401 em vez de 404: não investigada aqui; sugiro
tarefa separada.
