# ADR 012 · MCP no lugar de API pública

- **Status:** proposto
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** CEO (desvio aprovado em 2026-11-30); Vesemir (aprovação técnica pendente no PR)

## Contexto

A decisão 106 do padrão SaaS diz que nenhum produto nasce com API pública. Quando
houver, ela fica em `/api/public/v1`, com chave de API, OpenAPI próprio e
webhooks. A integração externa do Oriens é com clientes de IA, pelo servidor MCP
com OAuth delegado, definido no [ADR 004](004-mcp-oauth.md).

## Decisão

O MCP com OAuth é a única integração externa do Oriens. O produto não oferece API
pública REST nem webhooks para clientes. As regras técnicas do MCP continuam no
ADR 004. Este ADR registra só o desvio da decisão 106.

## Alternativas consideradas

- **API pública REST com chave, conforme a decisão 106** — Não há demanda e
  amplia a superfície de ataque.
- **MCP e API pública juntos** — Duplica o contrato e a autorização.

## Consequências

- Integrações que não usam MCP não têm rota suportada.
- Mudanças nas ferramentas MCP são mudanças de contrato externo. Siga o
  [contrato MCP](../conventions/backend/mcp.md).
- Se surgir demanda por REST ou webhooks, siga a decisão 106 com um novo ADR.
