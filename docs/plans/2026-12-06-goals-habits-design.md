# Metas, marcos e hábitos integrados à tela Hoje

Spec de 06/12/2026 para o módulo de Trabalho do projeto Oriens. O objetivo e as tarefas do
backlog serão registrados após a aprovação (nenhum item foi criado no Oriens por esta spec).
Estado: **pronto para aprovação final; decisões D1 a D16 e direção visual (Design Discovery) aprovadas em 06/12/2026**.
A aprovação final autoriza apenas a criação das tarefas da seção [Entregas no Oriens](#entregas-no-oriens);
nenhuma linha de código de produção, migração ou dependência foi escrita nesta etapa.

Base do discovery: código de `origin/dev` em `3b3d9ec` (a `dev` foi congelada depois; a spec e os PRs seguem a `main`). Tudo abaixo foi confirmado no código versionado; os
pontos que são inferência estão marcados como **a verificar**. Não existe grafo do `graphify` no
repositório, então a leitura foi direta no código e nos guias.

## O que já funciona

### Hábitos (backend)

- **Persistência por SQL puro, sem entidade JPA.** `HabitService` usa `JdbcTemplate` sobre as tabelas
  `habits`, `habit_schedules`, `habit_pauses` e `habit_executions`
  ([V3](../../apps/api/src/main/resources/db/migration/postgresql/V3__statistics.sql),
  [V7](../../apps/api/src/main/resources/db/migration/postgresql/V7__flexible_habits.sql)). Todas têm FK
  composta `(habit_id, user_id)`, o que impede um vínculo entre usuários.
- **Recorrência por revisões de programação.** Cada linha de `habit_schedules` vale de `start_date` a
  `end_date` e traz `weekdays` (máscara de bits, 1–127) e `weekly_target` (nulo = dias fixos; 1–7 =
  meta semanal, com `weekdays = 127` garantido por `CHECK`). Um índice único parcial permite uma única
  revisão aberta por hábito. `HabitService.update` nunca reescreve o passado: apaga só revisões ainda
  não vigentes e fecha a atual no dia anterior ao primeiro dia efetivo (**amanhã**).
- **Estados por dia, calculados na leitura.** [`HabitCalendar`](../../apps/api/src/main/java/com/oriens/oriens_api/service/HabitCalendar.java)
  é puro e em memória e devolve `DONE`, `PENDING`, `MISSED`, `OPTIONAL`, `PAUSED`, `OFF` ou `OUTSIDE`.
  A regra da meta semanal (falta atribuída a hoje e depois aos dias mais recentes, meta proporcional
  em semanas encurtadas) está em [Hábitos flexíveis](2026-11-19-flexible-habits-design.md).
  `HabitService.summary` faz quatro leituras em lote por dono e agrega; não há consulta por dia ou hábito.
- **Execução é uma linha com chave natural** `(habit_id, execution_date)`. `execute` insere com
  `on conflict do nothing` ou apaga; só aceita datas entre o cadastro e hoje cujo estado seja executável.
  Isso já é idempotente por construção.
- **Concorrência.** Escritas tomam `select … for update` na linha do usuário e comparam `version` do
  hábito enviada no corpo (`VERSION_CONFLICT` em divergência). A criação passa por
  [`WorkCreationService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/WorkCreationService.java)
  com `Idempotency-Key`.
- **API** em [`HabitController`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/HabitController.java)
  (`/habits/user/{userId}`): `GET` resumo por período, `POST`, `PUT /{id}`, `PUT /{id}/executions/{date}`,
  `POST /{id}/pauses`, `POST /{id}/archive`. Dono resolvido por `WorkOwner.matching` (404 se o id do caminho
  não é do autenticado). DTOs em [`HabitViews`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/dto/statistics/HabitViews.java).
- **O MCP não expõe hábitos** (V7 e `McpWorkCatalog` só tratam projetos, objetivos, tarefas e finanças).

### Hábitos (cliente)

Os hábitos existem apenas dentro de Métricas: a matriz e o gerenciador em
[`HabitAnalysis.tsx`](../../apps/client/src/components/statistics/HabitAnalysis.tsx) (`HabitMatrix`,
`HabitManager`, abertos por [`StatisticsPage`](../../apps/client/src/pages/StatisticsPage.tsx)), os hooks de
[`useStatistics`](../../apps/client/src/hooks/useStatistics.ts) e o calendário de atividade
[`ActivityCalendar`](../../apps/client/src/components/statistics/ActivityCalendar.tsx), que também aparece em
Início. A sequência atual ([`StatisticsReadService.streak`](../../apps/api/src/main/java/com/oriens/oriens_api/service/StatisticsReadService.java))
é a de **dias com qualquer atividade** (tarefa concluída ou execução de hábito); não existe streak por hábito.

### Tarefas e tela Hoje

- [`Task`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/Task.java) tem `plannedDate`, `dueDate`,
  `startTime` (opcional), `status` ([`Status`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/enums/Status.java):
  `BACKLOG`, `PENDING`, `ON_DOING`, `CANCELLED`, `CONCLUDED`), `completedAt`, `@Version` e os ids escalares
  `projectId`/`objectiveId`/`columnId`, com FK composta no [baseline](../../apps/api/src/main/resources/db/migration/postgresql/V1__projects_baseline.sql).
- `/tasks` (Hoje) é [`DashboardPage`](../../apps/client/src/pages/DashboardPage.tsx). Em modo dia usa
  `useTaskDay` → `WorkReadService.day`, que devolve `planned` (planejadas para a data), `previousPlans` e
  `deadlineAttention` (só quando a data é hoje) e `completed`. O cliente agrupa por faixa do dia com
  `groupTasksByPeriod` ([`lib/tasks.ts`](../../apps/client/src/lib/tasks.ts)), renderiza
  [`TaskSection`](../../apps/client/src/components/dashboard/TaskSection.tsx) e
  [`TaskRow`](../../apps/client/src/components/dashboard/TaskRow.tsx) (checkbox, título, chips de propriedades).
  O modo semana usa `useTaskWeek`. A data vem da URL (`?date=`), então a tela navega para dias passados e futuros.
- Tarefas de projeto têm colunas de quadro e atualização com `If-Match`; tarefas sem projeto são a norma em Hoje.

### Objetivos de projeto (colisão de nomes)

[`Objective`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/Objective.java) vive em
`project_objectives` com `project_id NOT NULL`, seis estados em
[`ObjectiveStatus`](../../apps/api/src/main/java/com/oriens/oriens_api/entity/enums/ObjectiveStatus.java)
(`BACKLOG`, `PENDING`, `ON_DOING`, `PAUSED`, `CONCLUDED`, `CANCELLED`), `startDate`, `dueDate`, `description`,
`favorite`, `position` e `@Version`. A tarefa se vincula por `(objective_id, project_id)` com FK composta
`ON DELETE RESTRICT`. O progresso (`completedTasks`/`nonCancelledTasks`) exclui canceladas do denominador e
**não muda o status sozinho** ([lista e detalhes](2026-11-24-objectives-modules-design.md);
[galeria e timeline](2026-11-24-objectives-views-design.md)). Há CRUD em
[`ProjectController`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/ProjectController.java)
(`/project/{id}/objectives`) e as tools `create_/update_/delete_objective` no
[`McpWorkCatalog`](../../apps/api/src/main/java/com/oriens/oriens_api/mcp/McpWorkCatalog.java), com saída de
esquema fechado (`additionalProperties: false`).

### Timeline (cliente)

Há dois componentes prontos, sem biblioteca externa: [`ObjectiveTimeline`](../../apps/client/src/components/projects/ObjectiveTimeline.tsx)
(uma barra por objetivo, escalas semana/mês/trimestre em `?scale`, faixa de hoje, título fixo, tela cheia,
foco acessível) e [`ProjectTimeline`](../../apps/client/src/components/projects/ProjectTimeline.tsx) (Gantt agrupado
com `TimelineGroup`, `TimelineHeader` e `TimelineBar` em
[`timeline/`](../../apps/client/src/components/projects/timeline/TimelineBar.tsx)). A lógica pura está em
[`lib/timeline.ts`](../../apps/client/src/lib/timeline.ts) e
[`lib/objective-timeline.ts`](../../apps/client/src/lib/objective-timeline.ts); decisões em
[Timeline de projetos](2026-11-18-project-timeline-design.md).

### Infraestrutura transversal

- **Fuso:** [`ProductClockConfiguration.ZONE`](../../apps/api/src/main/java/com/oriens/oriens_api/configuration/ProductClockConfiguration.java)
  é `America/Recife` para todos, sem fuso por usuário ([ADR 011](../decisions/011-fuso-do-produto.md)). O cliente usa
  `useProductToday`/`productDate`. O `DayResponse` devolve o id do fuso.
- **Agendadores:** `NotificationScheduler` (lembretes a cada 5 min e 8h) e `RecurringFinancialScheduler` (a cada
  minuto), ambos com ShedLock ([`SchedulerLockConfiguration`](../../apps/api/src/main/java/com/oriens/oriens_api/configuration/SchedulerLockConfiguration.java),
  tabela `shedlock` da V17) e métricas de [`ScheduledJobMetrics`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/scheduler/ScheduledJobMetrics.java).
  Os lembretes olham só `tasks`.
- **Navegação de Trabalho:** [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts) lista
  Início (`/home`), Hoje (`/tasks`), Projetos (`/projects`) e Explorar (`/all-data`). Métricas é outro contexto (`/stats`).
  O padrão de página (título como breadcrumb, `HeaderActions`, seletor de visão por `?layout=`) está em
  [`ViewSwitcher`](../../apps/client/src/components/common/ViewSwitcher.tsx).

### Limitações e débitos que afetam a feature

1. Hábito **não tem horário, descrição, vínculo com meta, nem exclusão**. A pausa só cria; não há como encerrá-la.
2. `HabitCalendar.state` devolve `MISSED` para um dia **futuro** programado (a ramificação é `hoje ? PENDING : MISSED`).
   Hoje isso é inofensivo porque o cliente consulta até hoje, mas a tela Hoje navega para datas futuras.
3. `HabitService.execute` chama `summary` por auto-invocação, então `@Transactional(readOnly, REPEATABLE_READ)`
   do `summary` não se aplica nessa chamada (**a verificar** com teste). Cada marcação monta o resumo duas vezes (`execute` e `current`).
4. `HabitService.lock` usa `FOR UPDATE` na linha do usuário, enquanto `WorkCreationService` e `WorkHomeService`
   usam `FOR NO KEY UPDATE` e documentam que `FOR UPDATE` inverte a ordem de bloqueio com o agendador financeiro
   (FK de `financial_entry`). Com a marcação passando a ser frequente na Hoje, vale **verificar** a inversão em teste
   de concorrência e alinhar para `FOR NO KEY UPDATE`.
5. O contrato de hábitos usa `version` no corpo; Tarefas e Objetivos usam `If-Match`. A feature nova segue `If-Match`.
6. O fuso único Recife é decisão vigente; a feature a herda (ver Escopo).

## Escopo

**Inclui (MVP, fatias S1–S7):**

- Hábitos aparecem e são concluídos na tela Hoje, com horário opcional, indicador visual e contexto de meta/marco.
- Metas (Goals) e Marcos (Milestones) como domínio novo, com vínculo de hábitos (N:1) e de tarefas a marcos.
- Páginas Metas (Resumo, Checklist, Roadmap) e Hábitos (gestão, histórico, consistência, streak por hábito).
- Métricas com definição única e verificável, sem fórmula arbitrária.

**Fica fora e por quê:**

- Editor de fluxograma/canvas de nós: descartado pelo pedido.
- **Materializar uma linha de `tasks` por ocorrência**: rejeitado nesta spec (ver Alternativas); reavaliar se surgirem
  lembretes por ocorrência ou comentários em ocorrências.
- Lembretes de horário do hábito: `TaskReminderService` só lê `tasks`. Exigiria um job ShedLock novo (futuro F2).
- Fuso por usuário: mudaria o relógio inteiro do produto (ADR 011), fora do recorte.
- Exclusão definitiva de hábito, critérios de conclusão como checklist, tarefas direto na meta, MCP de metas,
  arrastar barras na timeline e hábitos na visão semana de Hoje: futuros F1–F6.
- Refatoração do `Objective` de projeto, do `HabitCalendar` ou do `TaskRow` além do necessário.

## Alternativas e decisão

### A1. Metas e marcos × `Objective` de projeto

| Opção | Como ficaria | Prós | Contras |
| --- | --- | --- | --- |
| (a) **Domínio novo `Goal`/`Milestone`, coexistindo** (recomendada) | Tabelas próprias, sem `project_id`. Reuso de `ObjectiveStatus`, ícones/pickers e primitivas de timeline | Não toca contrato público, MCP nem FKs compostas de tarefas; meta atravessa projetos e vida pessoal; sem migração de dados | Dois conceitos "com datas, status e tarefas"; exige nome de UI distinto e disciplina para não duplicar regras |
| (b) Evoluir `Objective` (`project_id` anulável + marcos) | Um só conceito | Menos tabelas | Quebra `project_id NOT NULL`, a FK `(objective_id, project_id)` das tarefas, `McpWorkCatalog` (esquema fechado), o `ProjectController` e as specs aprovadas de objetivos; mistura "entrega de um projeto" com "resultado de vida" |
| (c) Marco = `Objective` de projeto, meta nova só agrupa | Reaproveita progresso e timeline prontos | Marcos passam a depender de ter um projeto; hábito→marco cruza projetos; semântica de "marco com critério próprio" não cabe | Acopla meta pessoal a projeto; `ObjectiveStatus` e tarefas ficam presos ao quadro |

Decisão proposta: **(a)**. A diferença semântica é real: `Objective` agrupa tarefas **dentro de um projeto**; `Goal` é o
resultado que o usuário quer alcançar, com hábitos e marcos próprios. Nomes de código: `Goal`, `Milestone`
(`goals`, `goal_milestones`). **Nome na interface: "Metas" e "Marcos"**, porque "Objetivos" já designa os objetivos
de projeto na UI, no MCP e nas specs. Exige aprovação (D2).

### A2. Hábito → tarefa na tela Hoje

| Opção | Mecanismo | Duplicação / consistência | Custo no código existente |
| --- | --- | --- | --- |
| **(A) Ocorrência virtual projetada na Hoje** (recomendada) | `GET /habits/user/{id}/occurrences` calcula, com o `HabitCalendar`, as ocorrências da data; marcar chama o `PUT …/executions/{date}` já existente | Fonte única: `habit_executions`. Duplicata impossível (PK). Dias sem acesso, pausa, mudança de recorrência e reabertura valem sem código extra, porque o histórico é derivado | Sem job, sem tabela de ocorrências. Linha da Hoje é um item da lista, não uma `Task` (sem etiquetas, anexos, MCP) |
| (B) Materializar `tasks` (lazy no `GET` da Hoje ou agendado) | Uma `Task` com `habit_id` + `habit_date` únicos | Duas fontes (status da tarefa × execução) para manter em sincronia nos dois sentidos, incluindo a matriz de Métricas; tarefa apagada exige tombstone (como `financial_occurrences`) | Habit-task "não feita" viraria `previousPlans` e `deadlineAttention` (rolagem de atrasadas) e entraria em `tasks`-concluídas das Métricas, contando em dobro; mexe em `ProjectWorkService`, lembretes, MCP e estatísticas |
| (C) Materializar sob demanda só ao abrir/concluir | Híbrido | Mesmos dois problemas de (B), mais ramos | Pior dos dois |

Decisão proposta: **(A)**. Atende ao comportamento pedido (aparece nos dias previstos, usa horário quando houver,
conclui pela Hoje, histórico e estatísticas refletem) sem gerar linhas. **Desvio explícito do texto "cada ocorrência
gera uma tarefa"**: gera um *item da Hoje*, não um registro em `tasks`. Estratégias comparadas: sob demanda (A) é a
que não precisa de job, fila nem idempotência extra; materialização antecipada e agendada só se justificariam com
lembretes por ocorrência. Exige aprovação (D1).

### A3. Timeline do Roadmap

Reaproveitar `lib/timeline.ts`, `lib/objective-timeline.ts` e a estrutura de `ObjectiveTimeline` (barras por
período, escalas, hoje, tela cheia, foco), acrescentando linhas de marco como filhos recolhíveis (modelo de
`TimelineGroup`). Biblioteca externa (Gantt/visx/vis-timeline): **não recomendada**, pois duplicaria a acessibilidade
já resolvida (foco fora da coluna fixa, rótulos, `prefers-reduced-motion`), traria dependência nova sem necessidade
demonstrada e quebraria a consistência visual com as duas timelines existentes. Exige aprovação só se divergir (D9).

### A4. Recorrência

Reaproveitar o motor atual. Acrescentar apenas `start_time` à revisão de programação (o horário pertence à
programação, tem a mesma vigência e entra em vigor **amanhã**, como a recorrência). Nenhum segundo motor.

## Regras e exemplos

### Ocorrências na Hoje

| Programação do hábito | Estado do dia (data D) | O que a Hoje mostra |
| --- | --- | --- |
| Dias fixos, D programado, D ≤ hoje | `DONE` / `PENDING` / `MISSED` | Item com checkbox; `MISSED` só em dia passado navegado |
| Dias fixos, D programado, D > hoje | (novo) `UPCOMING` | Item desabilitado, sem checkbox ativo |
| Dias fixos, D não programado | `OFF` | Nada |
| Meta semanal, quota da semana atribui D | `PENDING` (hoje) / `MISSED` (passado inalcançável) | Item com checkbox e "N de M nesta semana" |
| Meta semanal, D aberto sem quota | `OPTIONAL` | Só em "Hábitos livres de hoje", recolhido, com checkbox |
| Pausado / fora da vigência / arquivado | `PAUSED` / `OUTSIDE` | Nada |

Regras:

1. **Sem horário**, o item fica disponível o dia todo e entra na faixa "Sem horário" no topo. **Com horário**, entra na
   faixa do dia correspondente ao `start_time`, reaproveitando as faixas de `groupTasksByPeriod`.
2. **Não há rolagem de atrasadas**: ocorrência `MISSED` de dia anterior não reaparece em Hoje; segue visível na
   matriz de hábitos e pode ser marcada retroativamente ao navegar até o dia (comportamento de `execute` hoje).
3. **Concluir uma ocorrência não conclui o hábito**: grava `habit_executions(habit_id, date)`. **Reabrir** apaga a linha.
   Ambas as operações são idempotentes.
4. **Futuro:** `HabitCalendar` hoje daria `MISSED` a dia futuro programado; a projeção de ocorrências mapeia
   D > hoje para `UPCOMING` (fixos) e omite meta semanal. Teste obrigatório.
5. **Mudou a recorrência/horário:** vale a partir de amanhã; hoje continua com a revisão vigente.
6. **Vários dias sem acessar:** nada a recuperar; o histórico é derivado das execuções e das revisões vigentes.

### Métricas (definições verificáveis)

- **Taxa do hábito** = `completed / expected` no período, com `expected` = dias em `DONE|PENDING|MISSED` e
  `completed` = `DONE` (definição já em uso; dia `OFF`/`PAUSED`/`OPTIONAL` não entra no denominador).
- **Streak atual do hábito**: dias fixos = ocorrências previstas consecutivas `DONE` até a mais recente, sem `MISSED`
  no meio; `OFF`/`PAUSED`/`OPTIONAL` não quebram nem somam; um `PENDING` de hoje não quebra. Meta semanal = **semanas
  consecutivas** que cumpriram a quota (a semana corrente só conta quando já cumprida). Maior streak: mesmo cálculo
  sobre todo o histórico.
- **Progresso do marco** = tarefas `CONCLUDED` ÷ tarefas não canceladas vinculadas; `—` sem tarefas. O **status** do
  marco é manual e não muda sozinho quando chega a 100% (mesma regra dos objetivos de projeto).
- **Progresso da meta** = marcos `CONCLUDED` ÷ marcos não cancelados; `—` sem marcos. Sem percentual manual no MVP.
- **Consistência da meta** = Σ `completed` ÷ Σ `expected` dos hábitos ativos ligados à meta (direto ou por marco), na
  janela escolhida. Cumprir hábito **nunca** altera o progresso da meta.
- **Meta que precisa de atenção** (só fatos): ativa e (prazo vencido **ou** marco ativo com prazo vencido **ou** hábito
  ligado com `MISSED` nos últimos 7 dias). O 7 é parâmetro e entra na decisão D6.

Exemplo sintético: meta "Engenheiro Júnior" com 3 marcos (1 `CONCLUDED`, 1 `ON_DOING`, 1 `PENDING`) → progresso 1/3 = 33%.
No marco `ON_DOING`: 3 tarefas concluídas, 1 em andamento, 1 cancelada → 3/4 = 75%. Hábito "Estudar SQL" (qua e dom),
4 semanas completas: 8 previstas, 6 feitas → 75%; as 2 faltas quebram o streak, e a sequência atual conta os `DONE`
consecutivos desde a última falta. Hábito 3×/semana, quarta 09/12/2026 com 1 execução (segunda): quota 3, faltam 2,
atribuídas a hoje e ao domingo → hoje `PENDING`, terça `OPTIONAL`, sem `MISSED` em dia passado.

### Marcos e metas

- Datas opcionais; com as duas, `início ≤ término`. Marco fora do período da meta é permitido e **sinalizado**, não rejeitado.
- Marco com tarefas abertas ou meta com marcos abertos pode ser concluído, com aviso. Nada é concluído automaticamente.
- Excluir meta ou marco **desvincula** hábitos e tarefas e nunca os apaga; a confirmação mostra as contagens.

## Dados, segurança e consistência

### Modelo de domínio e cardinalidades

```mermaid
erDiagram
    USERS ||--o{ GOALS : possui
    GOALS ||--o{ GOAL_MILESTONES : contem
    USERS ||--o{ HABITS : possui
    GOALS |o--o{ HABITS : "N:1 opcional"
    GOAL_MILESTONES |o--o{ HABITS : "N:1 opcional, mesma meta"
    HABITS ||--o{ HABIT_SCHEDULES : "revisoes (start_time novo)"
    HABITS ||--o{ HABIT_PAUSES : pausas
    HABITS ||--o{ HABIT_EXECUTIONS : "uma por dia"
    GOAL_MILESTONES |o--o{ TASKS : "N:1 opcional"
    USERS ||--o{ TASKS : possui
    PROJECTS ||--o{ PROJECT_OBJECTIVES : "ja existe, distinto"
    PROJECT_OBJECTIVES |o--o{ TASKS : "ja existe"
```

- Hábito → meta: **N:1 opcional**. Hábito → marco: **N:1 opcional**, sempre da mesma meta. Marco → hábitos: 1:N. Sem N:N:
  um hábito que serve a duas metas é um caso não demonstrado; criar dois hábitos preserva histórico separado.
- Tarefa → marco: N:1 opcional, **ortogonal** a projeto/objetivo (uma tarefa pode ter os dois vínculos).
- Os três cenários do pedido: independente (`goal_id` e `milestone_id` nulos), ligado à meta (`goal_id`), ligado ao marco (ambos).

### Esquema (aditivo, apenas proposta; migrações V18 e V19)

```sql
-- V18: horário da programação (nulo = sem horário). Revisões antigas ficam nulas.
ALTER TABLE habit_schedules ADD COLUMN start_time time;

-- V19: metas, marcos e vínculos.
CREATE TABLE goals (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
  title varchar(200) NOT NULL, description text, completion_criteria text,
  category varchar(60), icon varchar(40),
  start_date date, due_date date,
  status varchar(20) NOT NULL CHECK (status IN ('BACKLOG','PENDING','ON_DOING','PAUSED','CONCLUDED','CANCELLED')),
  position integer NOT NULL, version bigint NOT NULL DEFAULT 0,
  UNIQUE (id, user_id), CHECK (start_date IS NULL OR due_date IS NULL OR start_date <= due_date));
CREATE TABLE goal_milestones (
  id bigint GENERATED BY DEFAULT AS IDENTITY PRIMARY KEY,
  goal_id bigint NOT NULL, user_id bigint NOT NULL,
  title varchar(200) NOT NULL, description text, completion_criteria text,
  start_date date, due_date date, status varchar(20) NOT NULL, position integer NOT NULL,
  version bigint NOT NULL DEFAULT 0,
  FOREIGN KEY (goal_id, user_id) REFERENCES goals(id, user_id) ON DELETE RESTRICT,
  UNIQUE (id, goal_id), UNIQUE (id, user_id), CHECK (start_date IS NULL OR due_date IS NULL OR start_date <= due_date));
ALTER TABLE habits ADD COLUMN goal_id bigint, ADD COLUMN milestone_id bigint,
  ADD FOREIGN KEY (goal_id, user_id) REFERENCES goals(id, user_id) ON DELETE RESTRICT,
  ADD FOREIGN KEY (milestone_id, goal_id) REFERENCES goal_milestones(id, goal_id) ON DELETE RESTRICT,
  ADD CHECK (milestone_id IS NULL OR goal_id IS NOT NULL);
ALTER TABLE tasks ADD COLUMN milestone_id bigint,
  ADD FOREIGN KEY (milestone_id, user_id) REFERENCES goal_milestones(id, user_id) ON DELETE RESTRICT;
```

O desenho repete o padrão já usado em `tasks (objective_id, project_id)`: a FK composta `(milestone_id, goal_id)` garante
em banco que o marco do hábito pertence à meta do hábito, sem trigger. A V19 também cria os índices
`(user_id, position, id)` em metas e marcos, `habits(user_id, goal_id)` e `tasks(milestone_id)` parcial.
`ddl-auto=validate` passa a mapear `Goal`/`Milestone` (JPA, como `Objective`); `habits` segue em JDBC.
Rollback: o código antigo ignora colunas nulas; reverter exige antes desvincular (`UPDATE … SET … NULL`) e só
então uma migração nova remove tabelas/colunas, nunca editar V18/V19 já aplicadas. Primeira execução da V19 e V18
apenas em PostgreSQL descartável ([banco](../guides/database-operations.md)).

### Fluxo de ocorrência (sem geração)

```
GET Hoje(D) ─┬─ useTaskDay(D)                      → tarefas (inalterado)
             └─ useHabitOccurrences(D)             → HabitService.occurrences(owner, D, D)
                                                      ├─ 4 leituras em lote por dono (hábitos, programações, pausas, execuções)
                                                      └─ HabitCalendar.state(D) por hábito (memória)
marcar ──► PUT /habits/user/{id}/{habitId}/executions/{D} {version, completed:true}
              └─ lock do dono → confere version → INSERT … ON CONFLICT DO NOTHING → version+1
reabrir ─► mesmo PUT com completed:false → DELETE da linha → version+1
```

Concorrência: dois toques no mesmo item geram `VERSION_CONFLICT` no segundo; o cliente desabilita a linha durante a
mutação e refaz a consulta. Duas abas marcando o mesmo dia convergem por `ON CONFLICT`. Não há geração, então não há
disputa de "quem cria a ocorrência".

### Posse e N+1

- Rotas novas usam `WorkOwner` (`matching`/`id`) e **404** para recurso alheio, inclusive ao vincular `goalId`,
  `milestoneId` ou tarefa: o servidor valida que a meta é do dono e que o marco pertence à meta informada (a FK composta é a
  segunda barreira). Teste de 404 entre usuários para cada rota nova e para cada id de vínculo.
- `GET /goals/user/{id}/tree` carrega metas, marcos, contagens de tarefa por marco e hábitos em **consultas por dono**
  (agregações `GROUP BY milestone_id`), nunca por meta ou marco. Checklist, Roadmap e Resumo consomem esta mesma leitura.
  DTOs/records, nunca entidade; `spring.jpa.open-in-view=false`.
- Versão otimista: `@Version` com `If-Match` em PATCH/DELETE de metas e marcos; criação com `Idempotency-Key` via
  `WorkCreationService` (operação `goal:create`, `milestone:create`, preservando o hash dos recibos existentes).
- Contrato: `docs/contracts/openapi.json` regenerado pela suíte e `npm run api:types` no cliente.

### APIs necessárias

| Método e rota | Função |
| --- | --- |
| `GET /habits/user/{userId}/occurrences?startDate&endDate` | Ocorrências por dia (máx. 31 dias): `habitId, name, date, state, startTime, weeklyTarget, weekDone, version, goal{id,title}, milestone{id,title}` |
| `POST/PUT /habits/user/{userId}…` (existentes) | Passam a aceitar `startTime`, `goalId`, `milestoneId`; respostas trazem os campos e o streak |
| `DELETE /habits/user/{userId}/{id}/pauses/{startDate}` | Encerrar pausa (hoje só existe criar) |
| `GET /goals/user/{userId}/tree` | Metas → marcos → tarefas (enxutas) e hábitos, com progresso e consistência |
| `GET /goals/user/{userId}/summary` | Indicadores do Resumo |
| `POST /goals/user/{userId}`, `PATCH`/`DELETE /goals/{id}` | CRUD da meta (`Idempotency-Key`, `If-Match`) |
| `POST /goals/{id}/milestones`, `PATCH`/`DELETE …/{milestoneId}`, `PUT …/milestones/order` | CRUD e ordem dos marcos |
| `PATCH /task/{id}` (existente) | Campo `milestoneId` (anulável); `TaskView` ganha `milestoneId` |

**MCP:** sem impacto no MVP. Hábitos e metas não entram em `McpWorkCatalog`. A saída das tools de tarefa tem esquema
fechado, então `milestoneId` **não** pode vazar em `McpWorkTools` sem atualizar o catálogo; a fatia S4 inclui teste
de contrato MCP provando que a saída não mudou (**a verificar** como o mapeamento projeta `TaskView`).

### Impacto nas funcionalidades existentes

| Área | Impacto |
| --- | --- |
| Estatísticas e calendário de atividade | Nenhum: as execuções continuam a fonte; sem tarefa duplicada |
| `StatisticsReadService.streak` | Inalterado (sequência de atividade geral); o streak por hábito é novo |
| Hoje (`DashboardPage`) | Segunda consulta em paralelo; descrição e contagem do cabeçalho passam a considerar hábitos (ver UX) |
| Tarefas e projetos | Coluna e campo opcionais; testes de `WorkReadService`, `TaskController` e MCP rodam sem mudança |
| Lembretes | Sem mudança; hábitos não notificam no MVP |
| Objetivos de projeto | Sem mudança de contrato, tabela ou MCP |

## Experiência do usuário

### Arquitetura de informação e navegação

Trabalho passa a ter: **Início, Hoje, Projetos, Metas, Hábitos, Explorar** (`app-contexts.ts`), além de um grupo recolhível **Metas** na sidebar logo abaixo de **Projetos** (com atalho `+` para criar meta e sublinks *Resumo*, *Checklist* e *Roadmap* por meta ativa).

| Rota | Conteúdo |
| --- | --- |
| `/goals?view=summary\|checklist\|roadmap` | Metas; padrão `summary`; seletor de visão no cabeçalho (padrão `ViewSwitcher`); detalhe em painel lateral, como objetivos de projeto |
| `/habits` | Gestão: lista, criar/editar/pausar/retomar/arquivar, histórico, consistência |
| `/tasks` (Hoje) | Hábitos misturados às tarefas; execução diária |

`/stats` mantém a matriz e o calendário; o botão "Gerenciar hábitos" passa a levar para `/habits` na S3.

### Wireframes conceituais

```
Hoje — domingo, 13 de dezembro                                  [Dia | Semana]
─ Sem horário ─────────────────────────────────────────── 2 itens
 [ ] ↻ Ler 10 páginas                        Hábito · Meta Engenheiro Júnior
 [ ] Pagar condomínio                        Hoje
─ Noite ───────────────────────────────────────────────── 1 item
 [ ] ↻ Estudar SQL      19:00     Hábito · Marco Fundamentos · 1 de 2 nesta semana
```

```
Metas · Checklist                       [Resumo|Checklist|Roadmap] [Filtrar] [Nova meta]
▾ Tornar-se Engenheiro de Software Júnior   Em andamento  1/3 marcos   Consistência 75%
   ▾ 01 Fundamentos            Concluído                    2/3 tarefas
        ✓ Concluir curso de SQL
        ↻ Estudar SQL          qua, dom     6 de 8 · streak 3
   ▸ 02 Conceitos avançados     Em andamento
   ▸ 03 Projetos                Planejado
```

```
Metas · Roadmap                  [Semana|Mês|Trimestre] [Hoje] [⤢]
Meta/Marco              │ dez 2026        │ jan 2027
Engenheiro Júnior       │  ████████████████████████░░░
  ▸ 01 Fundamentos      │  ██████▌
Sem prazo (2)           │  ·· lista, sem barra
```

### Telas (direção visual aprovada no Design Discovery + revisão Impeccable)

- **Resumo — B · Editorial** (decisão, não painel genérico): layout bento assimétrico 8/4 no desktop (empilhado no celular). Na **visão geral de Metas** (sem meta selecionada na sidebar), à esquerda ficam os **cards de apresentação da meta** (bloco de ícone escolhível + ponto de status, título em destaque, descrição curta, faixa de metadados com categoria/área, período, tempo restante/atraso e indicador circular de progresso, mais barra linear sutil no rodapé; clique abre o `Sheet` lateral sem redirecionar) e **Consistência · 28 dias** (ícone da meta, barra segmentada de 10 blocos, percentual e tooltip `Info` lembrando que consistência não altera o progresso da meta). À direita ficam **Pulso da semana** (gauge radial de taxa semanal calculada dinamicamente + 3 mini cards icônicos) e **Precisa de atenção** (só fatos: prazo vencido, marco atrasado ou hábito faltando nos últimos 7 dias, em hierarquia uniforme de 2 linhas com título + badge à direita e detalhe abaixo). Ao abrir o **Resumo de uma meta específica** pela sidebar, **Próximos marcos** (grade de mini cards em 2 colunas com barra segmentada por tarefa, clicáveis para abrir o marco no `Sheet`) substitui *Consistência · 28 dias* na coluna esquerda, e *Pulso da meta* e *Precisa de atenção* filtram apenas para aquela meta. Nada de indicador sem a definição da seção de métricas.
- **Checklist — B · Editorial:** cada meta em `Card + Collapsible` com cabeçalho de apresentação (ícone + ponto de status, título, descrição, progresso `X/Y marcos`, período e seletor de status clicável). Internamente usa **trilha vertical de marcos** (*stepper rail*): nó verde com ✓ apenas quando o marco está `CONCLUDED`, ponto laranja em `ON_DOING`, neutro em `PENDING` e vermelho se atrasado. Cada marco expande sua superfície dedicada (`bg-muted/20`) com tarefas usando `Checkbox.task-completion` clicável, `+ Adicionar tarefa` inline e banner contextual **Concluir marco** quando todas as tarefas chegam a 100% (mantendo D6: status manual). Hábitos de apoio do marco e hábitos ligados à meta ficam em faixas separadas, com **taxa e streak** (nunca misturados com checkboxes). Busca expansível (`HeaderSearch`) e filtros de **Status + Meta** (`HeaderFilterButton` + `DropdownMenu`, sincronizados com a sidebar via `?goal=`) ficam no `HeaderActions`.
- **Roadmap — B · Editorial:** barras de meta e marco por período sobre `lib/timeline.ts`, hoje, atrasadas em `negative`, **sem prazo** em lista separada, sobreposição por linhas, busca e filtros por meta e status no `HeaderActions`, navegação por escala e rolagem, marcos recolhíveis e clique na barra abrindo o `Sheet` de detalhe. Mesmos dados da Checklist (`/goals/…/tree`); nenhum estado duplicado.
- **Painel lateral (`Sheet`) e diálogos de Meta/Marco:** o `Sheet` exibe cabeçalho com ícone/categoria, faixa única de propriedades (seletor de status sem duplicidade, período, prazo e ações de editar/excluir), progresso segmentado, lista navegável de marcos (com breadcrumb `← Meta` e checkboxes das tarefas ao inspecionar um marco), lista visual de hábitos ligados e botão `ghost` *Abrir no Checklist* (que fecha o `Sheet` e filtra o Checklist). Os diálogos de **Nova/Editar meta** e **Novo marco** usam `WorkDatePicker` nativo, seletor de 12 ícones e aviso contextual apenas quando a data do marco sai do período da meta.
- **Hábitos — C · Agrupado por propósito:** filtro Ativos/Pausados/Arquivados e botão de ajuda (`?`) para **tour guiado** (padrão *shadcn Tour* com spotlight, exibido uma vez no primeiro acesso e reabrível sob demanda, explicando clique retroativo nos 14 dias, consistência/sequência, agrupamento e filtros) no `HeaderActions`; hábitos agrupados em **Ligados a metas** vs **Hábitos independentes** em grade de 2 colunas no desktop (empilhada no celular), cada card com chips compactos (`h-6 text-xs`), barra de consistência de 4 semanas, faixa histórica de 14 dias com **células clicáveis para registro/correção retroativa** (`PUT …/executions/{date}`, recalculando taxa e sequência), sequência atual e maior; editor com frequência (dias fixos/vezes por semana em grade de 7 colunas), horário com atalhos rápidos, meta/marco e ações de pausar, retomar e arquivar.
- **Card de apresentação e catálogo de ícones:** `goals.category` (texto curto opcional, até 60 chars) e `goals.icon` (chave opcional validada em catálogo fechado de ícones `lucide-react`: `target`, `code`, `cloud`, `database`, `briefcase`, `book`, `heart`, `dumbbell`, `wallet`, `globe`, `rocket`, `award`, com fallback `target`). Sem URL ou SVG livre.

### Componentes

| Reutilizados | Novos (mínimo) |
| --- | --- |
| `TaskRow`/`TaskSection`/`groupTasksByPeriod`, `HabitMatrix`/`HabitManager` (editor), `ActivityCalendar`, `ObjectiveStatusIcon` e pickers, `SegmentedControl`, `ViewSwitcher`, `HeaderSearch`, `HeaderFilterButton`, `WorkDatePicker`, `Collapsible`, `Sheet`, `lib/timeline.ts`, `ObjectiveTimeline` como base | `HabitOccurrenceRow` (variante fina sobre os mesmos primitivos de `TaskRow`, decidida na S1 com a prova visual), `GoalChecklist`, `GoalTimeline`, `GoalSummary`, `GoalEditor`, `SidebarGoals`, `GuidedTour` (sem dependência externa), página `HabitsPage` |

Sem nova dependência. Só tokens semânticos e componentes shadcn existentes ([tokens](../conventions/frontend/design-tokens.md),
[componentes](../conventions/frontend/components.md)); laranja primário, temas claro e escuro, desktop e celular.

### Hábito × tarefa comum

Diferença **sem depender de cor**: ícone de recorrência (`Repeat`, `aria-hidden`) e o texto "Hábito" no rótulo
acessível e visível ("Hábito · Marco Fundamentos"), horário em `tabular-nums`, contexto de meta/marco em chip, e
"N de M nesta semana" para meta semanal. A linha **não** oferece planejar, mover, excluir ou menu de tarefa; oferece
"Abrir hábito". O contador do cabeçalho de Hoje conta tarefas e ocorrências concluídas/total.

### Estados

| Tela | Carregando | Vazio | Erro |
| --- | --- | --- | --- |
| Hoje (hábitos) | `Skeleton` por faixa, independente das tarefas | Nenhum hábito no dia: seção não aparece | Alerta local "Não foi possível carregar os hábitos" com nova tentativa; tarefas seguem usáveis |
| Metas | `Skeleton` de linhas | "Crie sua primeira meta" com ação | `Alert` + nova tentativa; rascunho preservado em erro/conflito |
| Roadmap | Esqueleto da grade | Sem metas datadas: lista "Sem prazo" e dica | Igual |
| Hábitos | `Skeleton` | "Crie um hábito" | Igual; `VERSION_CONFLICT` pede recarregar |

Teclado e rótulos: checkbox com nome "Concluir hábito <nome>", foco visível, leitura de estado ("pendente", "feito",
"atrasado") por texto, nunca só por cor.

## Estratégia de migração

1. **Hábitos existentes não mudam:** as colunas novas são anuláveis; `start_time`, `goal_id` e `milestone_id` nulos
   reproduzem o comportamento de hoje. Execuções, pausas, revisões e estatísticas ficam intactas.
2. **Hoje passa a mostrar hábitos já existentes** assim que a S1 for ao ar. Isso é visível a todos os usuários com hábitos;
   mitigar com anúncio na descrição do PR (sem flag de funcionalidade, pois a API de leitura é aditiva).
3. Sem backfill: nenhuma meta é criada automaticamente. O vínculo é opcional e manual.
4. Ordem de deploy: API (aditiva, compatível com cliente antigo) antes do cliente. O cliente antigo ignora campos novos.
5. Rollback por fatia: S1/S2/S3 revertem por código; S4+ exigem desvincular dados antes de qualquer migração de remoção.
6. Operação com banco: [backup e restore](../guides/database-operations.md) antes da V19 em produção.

## Decisões que exigem aprovação

| Decisão | Proposta | Estado |
| --- | --- | --- |
| D1. Hábito na Hoje: ocorrência virtual × tarefa materializada | Ocorrência virtual (A2-A), sem linha em `tasks` e sem job | aprovada em 06/12/2026 |
| D2. Metas/marcos × `Objective` de projeto, e nomes de UI | Domínio novo, coexistindo; UI "Metas"/"Marcos"; reusa `ObjectiveStatus` | aprovada em 06/12/2026 |
| D3. Schema V18 (`start_time`) e V19 (metas, marcos, FKs, `tasks.milestone_id`) | Aditivo conforme o esboço, FKs compostas, `RESTRICT` | aprovada em 06/12/2026 |
| D4. Cardinalidade hábito→meta/marco | N:1 opcional, marco sempre da meta do hábito; sem N:N | aprovada em 06/12/2026 |
| D5. Tarefa vinculada a marco | `tasks.milestone_id` no MVP; tarefa direto na meta fica para F4 | aprovada em 06/12/2026 |
| D6. Conclusão e progresso | Status manual; progresso calculado (marcos e tarefas); critério como texto; janela de atenção de 7 dias | aprovada em 06/12/2026 |
| D7. Excluir hábito | MVP só arquiva; exclusão definitiva é remoção de dados (F1) | aprovada em 06/12/2026 |
| D8. Excluir meta/marco | Desvincula hábitos e tarefas, não apaga; confirmação com contagens | aprovada em 06/12/2026 |
| D9. Timeline do Roadmap | Primitivas existentes, sem biblioteca | aprovada em 06/12/2026 |
| D10. Navegação e rotas | Itens Metas e Hábitos em Trabalho; `/goals?view=` e `/habits` | aprovada em 06/12/2026 |
| D11. Horário do hábito | Vigência a partir de amanhã; sem lembretes no MVP | aprovada em 06/12/2026 |
| D12. Faltas na Hoje e meta semanal | Sem rolagem de `MISSED`; `OPTIONAL` em "Hábitos livres", recolhido | aprovada em 06/12/2026 |
| D13. Hábitos na visão semana de Hoje | Fora do MVP (F5), Hoje só no modo dia | aprovada em 06/12/2026 |
| D14. MCP | Sem impacto; `milestoneId` fora das tools; teste de contrato | aprovada em 06/12/2026 |
| D15. Fuso | Mantém Recife (ADR 011); fuso por usuário fora do escopo | aprovada em 06/12/2026 |
| D16. Direção visual e metadados de apresentação da meta | Metas (Resumo/Checklist/Roadmap) em **B · Editorial** com `Sheet` lateral e busca/filtros no `HeaderActions`; Hábitos em **C · Agrupado por propósito** (grade 2 col); `goals.category` (`varchar(60)`) e `goals.icon` (`varchar(40)`, catálogo fechado `lucide-react`) na V19; chips compactos `h-6 text-xs` alinhados a `TaskProperties` | aprovada em 06/12/2026 |

## Referências

- Código e guias do repositório lidos: os arquivos linkados acima, [AGENTS.md](../../AGENTS.md), [índice de docs](../README.md),
  [estrutura](../conventions/backend/structure.md), [segurança](../conventions/backend/security.md),
  [HTTP](../conventions/backend/http.md), [persistência](../conventions/backend/persistence.md),
  [testes da API](../conventions/backend/tests.md), [MCP](../conventions/backend/mcp.md),
  [estrutura do cliente](../conventions/frontend/structure.md), [dados e formulários](../conventions/frontend/data.md),
  [testes do cliente](../conventions/frontend/tests.md) e [setup](../guides/setup.md).
- Specs que continuam em vigor: [hábitos flexíveis](2026-11-19-flexible-habits-design.md),
  [timeline de projetos](2026-11-18-project-timeline-design.md), [Início de Trabalho](2026-11-24-work-home-design.md),
  [objetivos](2026-11-24-objectives-modules-design.md) e [visões de objetivos](2026-11-24-objectives-views-design.md).
- **Leituras que não foram feitas:** Griply, Habitify, Everyday, TickTick e Loop Habit Tracker não foram consultados
  nesta etapa (sem acesso a fontes oficiais pelo fluxo desta tarefa). Os conceitos usados vêm do pedido e foram
  adaptados ao que o Oriens já tem. Registre a lacuna e consulte as fontes oficiais antes da prova visual da S5/S7.

## Entregas no Oriens

Os IDs serão atribuídos na criação das tarefas, depois da aprovação. Cada descrição abre com o bloco "Leitura obrigatória".

| Tarefa | Resultado verificável | Dependências |
| --- | --- | --- |
| S1 Hábitos na Hoje | `GET …/occurrences`; hábitos aparecem na Hoje e são concluídos/reabertos; `UPCOMING`; sem schema | Etapa inicial (D1, D12, D15) |
| S2 Horário opcional | V18 `start_time`; editor e faixa horária; vigência amanhã | S1 (D3, D11) |
| S3 Página Hábitos | `/habits`; criar/editar/pausar/**retomar**/arquivar; histórico; streak atual e maior | S1, S2 (D7, D10) |
| S4 Metas e marcos (API) | V19; CRUD com `If-Match` e `Idempotency-Key`; vínculo de hábito e tarefa; progresso e consistência | S3 (D2–D6, D8, D14) |
| S5 Metas: Checklist | `/goals?view=checklist`, expandir/recolher, hábitos com taxa e streak, tarefas do marco | S4 |
| S6 Metas: Resumo | `/goals?view=summary` com os indicadores definidos | S5 |
| S7 Metas: Roadmap | Timeline com marcos recolhíveis, hoje, atrasadas, sem prazo, filtros | S5 (D9) |

Evoluções futuras (fora do MVP): F1 exclusão definitiva de hábito, F2 lembretes de horário (job ShedLock + métrica),
F3 critérios de conclusão em checklist, F4 tarefas direto na meta, F5 hábitos na visão semana, F6 MCP de metas, F7 arrastar
datas no Roadmap, F8 materialização de ocorrências se surgirem lembretes ou comentários por ocorrência.

### Detalhe das fatias

| Fatia | Escopo e arquivos | Critérios de aceite | Testes | Riscos e validação |
| --- | --- | --- | --- | --- |
| S1 | `HabitService.occurrences`; `HabitController`; `useHabitOccurrences`; `HabitOccurrenceRow`; `DashboardPage`; alinhar `lock` a `FOR NO KEY UPDATE` | Fixos nos dias certos; meta semanal só `PENDING/DONE` + "livres"; futuro `UPCOMING`; marcar/reabrir idempotente; pausado/arquivado ausente | `HabitCalendarTest`; PostgreSQL: 404 entre usuários, lote sem N+1, concorrência de dois toques, semana encurtada; UI: marcar, reabrir, erro e vazio, teclado | Dois resumos por marcação (medir); inversão de lock (verificar); validar com Playwright em desktop e celular nos dois temas |
| S2 | V18; `Input`/`Update`/`Schedule` com `startTime`; editor; faixa horária | Sem horário = dia todo; com horário = faixa certa; mudança vale amanhã; revisões antigas nulas | Migração em PostgreSQL descartável; troca de horário no meio da semana; idempotência do hash de criação sem o campo | Recibos de criação antigos: hash sem `startTime` deve permanecer igual |
| S3 | `HabitsPage`, rota e item de menu; `DELETE …/pauses/{startDate}`; streak atual e maior | Retomar pausa; histórico e taxa corretos; streak conforme definição | Unitário do streak (fixos e semanal, pausa, semana encurtada); UI | Custo do streak em histórico longo: medir; aceitar janela limitada só se aprovada |
| S4 | V19; entidades `Goal`/`Milestone`; `GoalController`; vínculos; `PatchTask.milestoneId`; openapi e tipos | 404 alheio em todo id; marco só da própria meta (FK + serviço); `If-Match`; `Idempotency-Key`; exclusão desvincula | PostgreSQL: posse, FK composta, concorrência, exclusão, contrato MCP inalterado, `ControllerContractTest` | Esquema fechado do MCP; migração apenas em banco descartável; backup antes da produção |
| S5 | `GoalChecklist`, `GoalEditor`, detalhe em `Sheet`, rota `/goals` | Hierarquia navegável; hábito sem checkbox permanente; estados vazio/erro; mesmos dados que o Roadmap | Componente e acessibilidade; regressão visual | Divergência semântica com Objetivos de projeto na UI |
| S6 | `GoalSummary`, `GET …/summary` | Todo indicador cita sua definição; "atenção" só por fatos | Cálculo com exemplos da seção Regras | Indicador redundante: cortar o que não decide |
| S7 | `GoalTimeline` sobre `lib/timeline.ts` | Marcos recolhíveis, hoje, atrasadas, sem prazo, filtros; teclado | Posicionamento, escala e foco como em `ObjectiveTimeline` | Densidade no celular |

## Fluxo de entrega

- Branch base e alvo dos PRs: `main` (a `dev` está congelada, conforme o [AGENTS.md](../../AGENTS.md) e a [política de merge](../guides/merge-policy.md)). Sem branch de integração: cada fatia é independente e aditiva.
- Branch da tarefa: `feat/goals-habits-<tarefa>-<resumo>`. Os checks do CI rodam para PRs com destino `main`.
- Antes de abrir o PR, rode `code-review` e `security-review` sobre o diff contra a base e registre o resultado na
  descrição, conforme [revisão de PR](../guides/pull-request-review.md).
- Portões de aprovação: nenhuma fatia começa antes da aprovação desta spec e das decisões D1 a D3 (S1 exige D1, D12 e D15).
  S4 exige D2 a D8 e D14. Mudança de schema, contrato público, remoção de dados e identidade visual pede nova aprovação.
- Encerramento: cada PR vai direto para `main`, por squash.

## Validação e evidência

- **Esta spec:** `python3 -B scripts/check-docs-links.py` e
  `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` na raiz.
- **API (por fatia, [setup](../guides/setup.md)):** `./mvnw -B test '-Dtest=!McpP2PostgresTest,!McpP3PostgresTest,!McpP4PostgresTest' -Dsurefire.failIfNoSpecifiedTests=false`
  e `scripts/postgres-tests.sh` com as classes novas; commit do `openapi.json` quando mudar; `npm run api:types`.
- **Cliente:** `npm run lint`, `npm test`, `npm run build`; E2E `npm run test:e2e` nos fluxos de Hoje, Hábitos e Metas;
  [regressão visual](../guides/visual-regression.md) em desktop e celular, temas claro e escuro.
- **Complexidade:** o `CyclomaticComplexityTest` limita métodos novos; o `DashboardPage` já tem exceção registrada, então
  extrair a composição Hoje em hook/ componente em vez de ampliá-la.
- **Evidência:** `docs/plans/2026-12-06-goals-habits-evidence.md`, com comandos, resultados e lacunas por fatia.
