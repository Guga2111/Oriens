# ADR 011 · Fuso America/Recife no relógio do produto

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** CEO (desvio aprovado em 2026-11-30); Vesemir (aprovação técnica em 2026-11-30)

## Contexto

A decisão 104 do padrão SaaS pede horários das tarefas agendadas em UTC na
configuração. No Oriens, as regras de domínio dependem da data local do produto:
prazos, lançamentos financeiros recorrentes e a notificação diária das 8h. O
fuso está em
[`ProductClockConfiguration`](../../apps/api/src/main/java/com/oriens/oriens_api/configuration/ProductClockConfiguration.java),
e os agendamentos declaram o fuso, como em
[`NotificationScheduler`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/scheduler/NotificationScheduler.java)
e
[`RecurringFinancialScheduler`](../../apps/api/src/main/java/com/oriens/oriens_api/controller/scheduler/RecurringFinancialScheduler.java).
A [dívida conhecida](../conventions/debt.md) registra testes que falharam por
usar o fuso da JVM.

## Decisão

O relógio do produto usa `America/Recife`. Os agendamentos declaram
`zone = "America/Recife"`. Datas de domínio usam `ProductClockConfiguration.ZONE`,
nunca o fuso da JVM. O resto da decisão 104, como o ShedLock, não faz parte deste
desvio.

## Alternativas consideradas

- **Horários em UTC na configuração** — Esconde a regra de produto atrás de uma
  conversão e quebra se o fuso mudar.
- **Fuso por usuário** — O produto não tem esse requisito hoje.

## Consequências

- Todos os usuários veem datas e agendamentos pelo relógio do produto.
- Testes que comparam datas com o domínio usam o fuso do produto.
- Se o produto passar a ter fuso por usuário, um novo ADR substitui este.
- As outras lacunas da decisão 104 continuam abertas: ShedLock, métricas de
  duração, última execução e falhas, e alerta no Telegram. O diagnóstico #152
  classifica a D104 como parcial, mas nenhum item das fases cobre essas lacunas.
  Elas precisam de um item próprio no plano da migração.
