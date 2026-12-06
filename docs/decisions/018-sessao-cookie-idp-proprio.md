# ADR 018 · Sessão em cookie com IdP próprio

- **Status:** aceito
- **Substitui:** [ADR 013](013-login-proprio-temporario.md) | **Substituído por:** —
- **Data:** 2026-12-03
- **Tarefa:** [Oriens #196](https://oriens.luisgosampaio.com/tasks?task=196)
- **Decisores:** CEO (aprovação em 2026-12-03, com o parecer de Iorweth);
  Vesemir (desenho técnico em 2026-12-03)

## Contexto

O [ADR 013](013-login-proprio-temporario.md) manteve o login próprio com JWT em
`localStorage` até a fase 3. A decisão 13 do padrão SaaS pede Keycloak, e as
decisões 14 e 16 pedem sessão em cookie `HttpOnly`, CSRF e sessão guardada no
PostgreSQL. O OAuth do MCP ([ADR 004](004-mcp-oauth.md)) não pode mudar. A VPS
tem 512 MB, e o Oriens não usa SSO, MFA nem contas de organização.

## Decisão

O Oriens mantém o IdP próprio sobre `users` (BCrypt), como desvio formal das
decisões 13 e 15, e adota as decisões 14 e 16 com Spring Session JDBC:

- **Sessão:** tabelas `spring_session*` criadas pelo Flyway (V18), sem
  inicialização automática. Os atributos ficam em JSON com allowlist fechada,
  sem `ObjectInputStream`. A sessão guarda só `userId`, e-mail e horário do
  login. O papel vem do banco a cada requisição.
- **Validade:** 16 h sem uso e teto de 7 dias desde o login. Vencida, a linha
  é apagada do PostgreSQL. Um job com ShedLock limpa as sessões vencidas.
- **Cookies:** `__Host-ORIENS_SESSION` e `__Host-XSRF-TOKEN` em produção, com
  `Secure`, `Path=/`, `SameSite=Lax` e sem `Domain`. Em desenvolvimento HTTP, os
  nomes ficam sem o prefixo e sem `Secure`.
- **Login:** `POST /auth/login` compara BCrypt também para e-mail inexistente e
  responde 401 genérico. Há limite por IP e por e-mail na API, além do Nginx,
  com 429 e `Retry-After`. O login troca o id da sessão e o token CSRF.
- **CSRF:** toda mutação autenticada pelo cookie exige `X-XSRF-TOKEN`,
  inclusive login, logout e cadastro. `GET /auth/csrf` emite o cookie.
- **Revogação:** logout, troca de papel e exclusão da conta apagam todas as
  sessões do usuário e expiram o cookie com os mesmos atributos.
- **MCP:** `/oauth2/**`, `/mcp`, `/mcp/**` e `/.well-known/**` nunca carregam a
  sessão web. Essas rotas autenticam só pelos tokens do OAuth.
- **Transição:** a flag `oriens.auth.session-enabled` ficou desligada até o
  cliente usar o cookie (PR4). O cutover (PR5) removeu a flag, `/authenticate`,
  os filtros JWT e o modo legado do cliente. A sessão é o único login web.

Gatilhos de revisão: SSO entre os SaaS, MFA obrigatório, contas de
organização (decisão 90) ou abertura a terceiros com e-mail transacional,
redefinição de senha ou bloqueio de conta.

## Alternativas consideradas

- **Keycloak auto-hospedado** — Atende a decisão 13 literalmente, mas exige
  migrar contas, consome RAM da VPS e cria um segundo IdP ao lado do OAuth do
  MCP.
- **Manter o JWT** — Mantém o token exposto a XSS e sem revogação no servidor.

## Consequências

- Um novo login para todos os usuários na virada (cutover limpo).
- Os dados de `spring_session*` ficam fora do backup, porque são credenciais vivas.
- A sessão depende do PostgreSQL. Sem banco, o login também para.
- `JWT_SECRET` permaneceu por uma release após o cutover para permitir rollback. O PR6 da tarefa #196
  o removeu da API e do Compose; links de anexo assinados com ele deixaram de abrir.
- Plano completo e controles: `FASE3_SESSAO_MCP.md` da tarefa #196.
