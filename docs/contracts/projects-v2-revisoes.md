Parte de [Contratos P0 de Projetos](projects-v2.md).

## Erros

Todas as respostas de erro seguem ErrorResponse, sem stack trace nem dados alheios.
`requestId` é gerado no servidor e correlacionado com logs; conflito só inclui currentVersion após
autorizar o recurso. `fieldErrors` sempre é array, inclusive vazio.

| Status | code |
| --- | --- |
| 400 | INVALID_REQUEST |
| 401 | UNAUTHENTICATED |
| 404 | NOT_FOUND |
| 422 | DOMAIN_VIOLATION |
| 409 | VERSION_CONFLICT ou IDEMPOTENCY_CONFLICT |
| 428 | PRECONDITION_REQUIRED |
| 410 | CLIENT_UPGRADE_REQUIRED ou RESOURCE_GONE |
| 500 | INTERNAL_ERROR |

Backend é dono de estado, completedAt e invariantes. Concluir novamente não muda completedAt;
editar título/prazo nunca conclui. Planejamento após prazo é aviso salvável. Hoje segue a partição
exclusiva da SPEC §5; outros dias têm previousPlans/deadlineAttention vazios. Semana usa domingo–sábado,
sempre com intervalo explícito. Nenhuma leitura altera planejamento, nem materializa tarefa duplicada.

## Precisões aditivas P3

Board mantém o envelope P0 (columns, tasks, total, visible); acrescenta filtered,
e o filtro open=true permite a ação aprovada de escolher entre tarefas abertas
sem planejamento. Objective no detalhe acrescenta nonCancelledTasks,
completedTasks e cancelledTasks; null em simples/retorno de mutação sem agregado.
Nenhuma contagem conclui objetivo automaticamente.

GET /project/user/{userId}/summary devolve totalProjects, activeProjects,
favoriteProjects (ativos) e archivedProjects, fora da paginação. Resumo semanal
retorna startDate/endDate/timezone, completedTasks e totalTasks do mesmo conjunto
planejado, sem canceladas; aceita intervalo explícito e default domingo–sábado.


## Etiquetas por conta — revisão aditiva de 2026-11-15

Catálogo separado das tags financeiras. Cada etiqueta contém `id`, `name`, `color`,
`version`; todas as rotas exigem autenticação e dono derivado do principal.

| Operação | Rota | Precondição / corpo |
| --- | --- | --- |
| Listar | GET /task-labels/user/{userId} | Dono do path igual ao principal |
| Criar | POST /task-labels/user/{userId} | Idempotency-Key UUID; `{name,color}` |
| Editar | PUT /task-labels/{id} | If-Match forte da versão; `{name,color}` |
| Excluir | DELETE /task-labels/{id} | If-Match forte da versão; 204 |

`name`: texto não vazio, normalizado, até 50 caracteres, único na conta sem distinguir
maiúsculas. `color`: RED, ORANGE, YELLOW, GREEN, BLUE ou GRAY. Cores são chaves da
paleta acessível, não CSS fornecido pelo cliente. Escritas retornam ETag; versões
conflitantes retornam 409 e acesso cruzado retorna 404 sem divulgar a etiqueta.

CreateTask e PatchTask aceitam `labelIds`, até 20 IDs positivos distintos e da mesma
conta da tarefa. Na criação, ausente/null significa []; no PATCH, ausente preserva,
[] limpa e null é inválido. As projeções TaskView, inclusive agenda, semana, quadro,
tabela e retorno de mutação, incluem `labels: LabelView[]`, sempre lista (vazia se
não houver etiquetas). A projeção usa uma consulta em lote para todos os IDs.

Vínculos sobrevivem à movimentação entre projetos, ao virar avulsa e à exclusão do
projeto. Excluir uma tarefa remove somente seus vínculos, preservando o catálogo.
Editar a definição atualiza a apresentação em todas as tarefas, sem mudar status,
datas ou vínculos. Excluir a definição remove seus vínculos globalmente e avança a
versão de cada tarefa afetada. Não exclui nem replaneja tarefas.

Alterar apenas os vínculos avança a versão da tarefa. Se a mesma escrita também
altera campos escalares, não há incremento duplicado. PATCH normal preserva as
precondições de projeto existentes; não muda a versão estrutural do projeto ao
editar somente etiquetas. Criação preserva recibos legados quando não há etiquetas.

[Procedimento aditivo, rollback e compatibilidade](../../ops/projects-refactor/TASK_LABELS.md).

## Descrição de tarefa — revisão aditiva de 2026-11-25

POST e PATCH de tarefa aceitam `descriptionDoc` no formato
`{ schemaVersion: 1, content: { type: "doc", content: [...] } }`.
O serviço valida os blocos e deriva a string `description` em Markdown com
até 10.000 caracteres. Escritas pelo campo legado `description` aplicam texto
simples. Em PATCH, omitir ambos preserva e enviar `null` em um limpa.
Enviar os dois campos em PATCH ou duas descrições não nulas em POST é inválido.

GET individual e mutações incluem `descriptionDoc` quando presente. As visões
de lista trazem `descriptionText` para leitura sem marcação quando há um documento.
A descrição legada permanece no campo `description`.
Se uma versão anterior da API alterar só a string durante rollback, o banco
descarta o documento então desatualizado e marca seus anexos para limpeza.

| Operação | Corpo / parâmetros | Sucesso |
| --- | --- | --- |
| POST `/task/{id}/attachments?kind=image\|video` | Arquivo como `application/octet-stream`, dono autenticado | 201 com ID, tipo e MIME |
| GET `/task/{id}/attachments/{attachmentId}` | Dono autenticado | 200 com URL assinada e expiração |
| GET `/task/attachments/content/{id}/{attachmentId}` | Assinatura, ID do dono e expiração emitidos pelo Oriens | 200 conteúdo ou 206 para Range |

Consulte as [convenções Markdown do MCP](../mcp.md#descrição-de-tarefas-em-markdown).

## Descrição e atividade de projeto

O PATCH de projeto aceita `descriptionDoc` no mesmo envelope de blocos
versionado da descrição de tarefa. A API valida o documento e deriva
`description` em Markdown com até 10.000 caracteres. O detalhe e as mutações
incluem `descriptionDoc` quando presente. Listas conservam a string de
descrição. O PATCH aceita um campo de descrição por vez. A ausência preserva,
e `null` limpa. Uma alteração via texto legado substitui o documento por
texto simples. Referências a anexos privados vinculados a tarefas são inválidas.

`imageUrl` é incluído nas referências compactas de projeto usadas pela UI.
O upload de capa continua em `PUT /project/{id}/picture` com controle de
versão. Cards, navegação e tarefas associadas exibem a imagem cadastrada.

`GET /project/{id}/activity` devolve `{ page, hasNext, actor, items }` para
o dono autenticado. Cada evento inclui `id`, `kind`, `occurredAt` e, quando
aplicável, `subjectId` e `subjectTitle`. As páginas começam em zero e têm
20 entradas por padrão, com máximo de 100. A ordem é decrescente por
instante e ID. A API grava atividade com a mutação confirmada a partir da
implantação da migração `V16`.
