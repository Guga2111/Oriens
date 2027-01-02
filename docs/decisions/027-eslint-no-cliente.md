# ADR 027 · ESLint no cliente

- **Status:** aceito (decisão do dono, 2026-12-26)
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-26
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisão do padrão:** D37
- **Decisores:** dono do produto (desvio da D37)

## Contexto

A #159 lista o ESLint do cliente como desvio da D37 do padrão SaaS, à espera de decisão.
Ela não descreve o que a D37 pede, e este registro também não.

O [`eslint.config.js`](../../apps/client/eslint.config.js) faz mais do que aplicar regras prontas:

- Usa os conjuntos recomendados do ESLint e do `typescript-eslint`, as regras de hooks do React
  (com as do React Compiler, desde a #345) e a de Fast Refresh.
- Proíbe elementos HTML crus que têm componente shadcn e cores literais, com regras próprias
  em `no-restricted-syntax` e mensagens que indicam o substituto.
- Limita a [complexidade](../conventions/clean-code.md#complexidade-ciclomática) a 20 por função.

`bun run lint` executa o `tsc` e depois o ESLint. O job obrigatório `test-front` e o
[pre-commit](../guides/pre-commit.md) usam esse script. As exceções são diretivas
`eslint-disable`, e as de complexidade estão no
[inventário](../conventions/debt.md#exceções-de-complexidade).

## Decisão

O cliente continua com ESLint, na configuração atual.

## Alternativas consideradas

- **Trocar o linter.** Exigiria reproduzir as regras próprias de shadcn e de cores, conferir se a
  contagem de complexidade é a mesma, converter as diretivas de exceção e atualizar o script
  `lint`, o pre-commit e os guias.

## Consequências

- O desvio da D37 é permanente até um novo ADR.
- Regra nova de convenção do cliente entra no `eslint.config.js`.
