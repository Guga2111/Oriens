# ADR 015 · Specs e planos datados fora do limite de linhas

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159) ·
  [Oriens #161](https://oriens.luisgosampaio.com/tasks?task=161)
- **Decisores:** Vesemir (aprovação técnica em 2026-11-30)

## Contexto

A decisão 82 do padrão SaaS limita cada arquivo de `docs/` a 150 linhas e manda
dividir por assunto o que crescer. A própria decisão 82 exclui os `CHANGELOG.md`
gerados pelo release-please, o que não é desvio. O
Oriens guarda em `docs/plans/` e `docs/specs/` registros datados de entregas, que
não são editados depois da entrega. Dividi-los quebraria links do histórico sem
benefício para o leitor.

## Decisão

Os registros datados (`AAAA-MM-DD-*.md`) de `docs/plans/` e `docs/specs/` ficam
fora do limite de 150 linhas. Os links e âncoras deles continuam validados pelo
check de documentação. A exclusão vale com três condições:

1. Guias, convenções, `AGENTS.md` e o README não remetem a esses arquivos como
   fonte vigente de uma regra. A regra vigente fica num guia de até 150 linhas.
2. Uma spec nova só fica fora do limite se for datada (`AAAA-MM-DD-*.md`).
3. Nenhuma outra pasta entra na exclusão sem um novo ADR.

A única spec antiga sem data, `docs/specs/oriens-frontend-refactor.md`, fica numa
lista explícita de legado do check, que não aceita novas entradas.

## Alternativas consideradas

- **Dividir os registros existentes** — Quebra links do histórico sem ganho.
- **Excluir as pastas inteiras** — Deixaria specs sem data, que podem ser
  editadas, crescerem sem limite.

## Consequências

- Regras vigentes precisam estar em guias e convenções, dentro do limite.
- O check de documentação aplica a exclusão pelo padrão de nome datado, com
  teste para uma spec sem data acima do limite (PR #82).
- Revisar se um registro datado voltar a ser editado como documento vivo.
