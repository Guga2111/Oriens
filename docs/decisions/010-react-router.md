# ADR 010 · React Router no cliente

- **Status:** proposto
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** CEO (desvio aprovado em 2026-11-30); Vesemir (aprovação técnica pendente no PR)

## Contexto

A decisão 56 do padrão SaaS pede TanStack Router com rotas baseadas em arquivos
e search params validados por schema. O cliente do Oriens já existe e usa
`react-router-dom` v6, com as rotas em
[`App.tsx`](../../apps/client/src/App.tsx) e a proteção em
[`ProtectedRoute`](../../apps/client/src/router/ProtectedRoute.tsx). Os dados
já passam pelo TanStack Query ([ADR 005](005-cliente.md)).

## Decisão

O cliente mantém o React Router v6. Rotas novas seguem o padrão existente. As
rotas protegidas continuam conferindo a sessão, e a API decide as permissões.

## Alternativas consideradas

- **Migrar para o TanStack Router** — Reescreve rotas, links e testes do app
  inteiro. O ganho, rotas e search params tipados, não compensa o custo num app
  que já existe.

## Consequências

- Rotas e search params não são tipados pelo roteador. Valide os search params
  no ponto de uso quando forem entrada relevante.
- Revisar quando uma atualização major do React Router ou uma reestruturação
  grande das rotas exigir reescrita.
