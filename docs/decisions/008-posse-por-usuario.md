# ADR 008 · Posse por usuário em vez de organização

- **Status:** proposto
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** CEO (desvio aprovado em 2026-11-30); Vesemir (aprovação técnica pendente no PR)

## Contexto

A decisão 40 do padrão SaaS pede `organization_id` em toda tabela com dados de
cliente, filtro pela organização da sessão e Row-Level Security (RLS) como
segunda barreira. O Oriens não tem organizações: cada conta guarda as próprias
tarefas, projetos e finanças. O [ADR 002](002-posse.md) já define a posse por
usuário, aplicada na consulta, com resposta 404 para recurso alheio.

## Decisão

O isolamento de dados do Oriens é por usuário, conforme o ADR 002. As tabelas
não recebem `organization_id`. A RLS por dono, como segunda barreira, fica para a
fase 3 da migração (item 3.2). Este ADR registra só o desvio da decisão 40; as
regras técnicas continuam no ADR 002.

## Alternativas consideradas

- **Uma organização por usuário** — Exige coluna e migração em todas as tabelas
  sem necessidade de produto.
- **RLS por dono agora** — Exige usuários de banco separados e o hook de
  `set_config` por transação. O custo é alto e está planejado para a fase 3.

## Consequências

- Até a fase 3, o isolamento depende só do filtro da aplicação. O risco é aceito
  e coberto pelas regras do [guia de autorização](../conventions/backend/security.md)
  e pelos testes de posse, como o
  [`WorkApiPostgresTest`](../../apps/api/src/test/java/com/oriens/oriens_api/work/WorkApiPostgresTest.java).
- Se o produto passar a ter contas compartilhadas, um novo ADR substitui este.
- Revisar na fase 3, item 3.2.
