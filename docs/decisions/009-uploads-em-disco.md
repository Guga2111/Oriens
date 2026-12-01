# ADR 009 · Uploads no disco do host

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** CEO (desvio aprovado em 2026-11-30); Vesemir (aprovação técnica em 2026-11-30)

## Contexto

A decisão 45 do padrão SaaS pede uploads no SeaweedFS da VPS, pela API S3, com
bucket por projeto e ambiente. O Oriens guarda avatares, capas de projeto e
anexos de tarefa em `/opt/oriens-uploads`, montado na API pelo
[Compose de produção](../../ops/compose/docker-compose-prod.yml). Os anexos são
privados, com limites de tamanho e quantidade por tarefa e por dono. Os pareceres
das tarefas #147 e #151 concluíram que o disco é mais simples e não pesa na RAM
da VPS.

## Decisão

Os uploads ficam no disco do host, em `/opt/oriens-uploads`, montado no
contêiner da API. As regras de validação, links assinados e proxy seguem o
[guia de uploads](../guides/security-uploads.md) e o
[guia de deploy](../guides/deploy.md#anexos-privados-de-tarefas).
O desvio vale com uma condição: o backup inclui `/opt/oriens-uploads` no mesmo
ponto de recuperação do banco. O item 1.6 da migração (runbook) confere a
restauração.

## Alternativas consideradas

- **SeaweedFS na VPS** — Adiciona um serviço, consumo de RAM, credenciais e
  buckets, sem ganho no volume atual.
- **Armazenamento S3 externo** — Adiciona custo e tira os dados da VPS.

## Consequências

- O bind mount local prende a API a uma instância. Escalar na horizontal exige
  armazenamento compartilhado.
- O backup dos arquivos passa a ser requisito de operação, junto com o do banco.
  Hoje a condição não está cumprida: o
  [guia de backup e restore](../guides/database-operations.md) cobre só o
  PostgreSQL. Até o item 1.6, uma falha do disco pode perder os arquivos. O risco
  fica aceito até lá.
- Revisar quando a API precisar de mais de uma instância ou quando os anexos
  pressionarem o disco da VPS.
