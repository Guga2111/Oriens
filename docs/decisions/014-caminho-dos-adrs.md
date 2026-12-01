# ADR 014 · Caminho e numeração dos ADRs

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** Vesemir (aprovação técnica em 2026-11-30)

## Contexto

A decisão 81 do padrão SaaS pede ADRs em `docs/adr/`, numerados com quatro
dígitos, como `0001-titulo-curto.md`. O Oriens já tem os ADRs 001 a 007 em
`docs/decisions/`, numerados com três dígitos e citados pelo
[índice da documentação](../README.md) e pelos guias de convenções.

## Decisão

Os ADRs do Oriens ficam em `docs/decisions/NNN-titulo-curto.md`, com numeração
sequencial de três dígitos. O [índice](README.md) lista todos. O resto da decisão
81 vale sem desvio: a partir do ADR 008, cada registro traz status, data, tarefa e
decisores, e um ADR aceito não é editado.

## Alternativas consideradas

- **Mover tudo para `docs/adr/NNNN`** — Quebra links e o histórico dos arquivos
  sem ganho para o leitor.
- **Usar `docs/adr/` só nos ADRs novos** — Divide os registros em duas pastas.

## Consequências

- Ferramentas e checks que esperem `docs/adr/` precisam aceitar este caminho.
- Três dígitos comportam 999 ADRs. Revisar se o número se aproximar desse limite.
