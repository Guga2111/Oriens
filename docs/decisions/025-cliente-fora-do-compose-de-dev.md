# ADR 025 · Cliente fora do Compose de desenvolvimento

- **Status:** aceito (decisão do dono, 2026-12-25)
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-25
- **Tarefa:** [Oriens #181](https://oriens.luisgosampaio.com/tasks?task=181), etapa 2
- **Decisores:** dono do produto (desvio da D39)

## Contexto

O padrão SaaS (D39) pede o cliente no Compose de desenvolvimento. No Oriens, o Compose
sobe a API e o PostgreSQL, e o Vite roda direto na máquina, com Bun e Node.

## Decisão

O cliente fica fora do Compose de desenvolvimento. `make dev` sobe a API e o banco em
contêineres e executa o Vite na máquina.

- Só uma pessoa desenvolve o Oriens. Não há ambientes diferentes para igualar.
- `make dev` já sobe tudo com um comando.
- No macOS, a recarga do Vite sobre um bind mount é mais lenta.
- Uma imagem de Node com as dependências do cliente ocuparia mais disco.

## Alternativas consideradas

- **Cliente em contêiner, como na D39.** Dispensaria instalar Bun e Node, mas traria os
  custos acima sem benefício para um só desenvolvedor.

## Consequências

- Quem desenvolve instala o Bun e o Node 22, nas versões do [guia de setup](../guides/setup.md).
- A decisão deve ser revista se outra pessoa entrar no projeto.
