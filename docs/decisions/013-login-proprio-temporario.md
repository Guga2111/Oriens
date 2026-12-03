# ADR 013 · Login próprio, temporário até a fase 3

- **Status:** substituído
- **Substitui:** — | **Substituído por:** [ADR 018](018-sessao-cookie-idp-proprio.md)
- **Data:** 2026-11-30
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisores:** CEO (desvio temporário aprovado em 2026-11-30); Vesemir (aprovação técnica em 2026-11-30)

## Contexto

A decisão 13 do padrão SaaS pede Keycloak como provedor OpenID Connect. O Oriens
tem login próprio: `/authenticate` valida a senha com BCrypt e devolve um JWT
HS512 com validade de 16 horas, que o cliente guarda em `localStorage`
([`AuthContext`](../../apps/client/src/context/AuthContext.tsx)). Detalhes em
[Sessão e JWT](../conventions/backend/security.md#sessão-e-jwt). O MCP tem um
servidor OAuth próprio ([ADR 004](004-mcp-oauth.md)). A fase 1 da migração não
muda o comportamento do produto.

## Decisão

O Oriens mantém o login próprio como desvio temporário. A fase 3 da migração
(item 3.1) decide entre Keycloak e um IdP próprio com sessão em cookie
`HttpOnly` e CSRF (decisões 14 e 16), sem quebrar o OAuth do MCP. Essa decisão
entra num novo ADR, que substitui este.

## Alternativas consideradas

- **Keycloak agora** — Exige migrar usuários e sessões, consome RAM da VPS e
  mexe no OAuth do MCP. Muda o comportamento do produto, fora da fase 1.
- **IdP próprio com cookie agora** — É o escopo da fase 3.

## Consequências

- Riscos aceitos até a fase 3: token em `localStorage` exposto a XSS, sem
  revogação no servidor antes de expirar e papel lido do claim
  ([dívida conhecida](../conventions/debt.md)).
- Este ADR expira na fase 3, item 3.1.
