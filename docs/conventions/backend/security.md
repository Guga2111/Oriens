# Autorização e segurança da API

Este guia define a autenticação REST e as regras de posse para HTTP e MCP.
Consulte a [política de segurança](../../../SECURITY.md) para as demais fronteiras.

## Autorização e IDOR

Dados de domínio pertencem a uma conta. A aplicação verifica a posse no banco
em cada leitura e escrita para prevenir acesso indevido por referência a um ID (IDOR).

### Regras

1. Resolva o dono com [`WorkOwner.id(auth)`](../../../apps/api/src/main/java/com/oriens/oriens_api/security/WorkOwner.java).
   O helper usa a identidade autenticada para buscar a conta no banco.
2. **Rotas com `{userId}`** usam `WorkOwner.matching(auth, userId)` para comparar
   o ID da URL com o ID da conta resolvida. Em rotas novas, prefira derivar o dono
   da identidade autenticada e omitir `userId` da URL.
3. **Rotas com `{id}` de recurso** buscam com o dono na própria consulta:
   `findByIdAndUserId(id, owner)`, `lockOwned(id, owner)`. Nunca `findById(id)` seguido de "se o dono for
   diferente, lança".
4. **Recursos filhos** (objetivo, coluna, etiqueta, anexo) validam a cadeia inteira: o filho pertence ao
   pai, e o pai pertence ao dono. Ex.: `objectives.findById(objectiveId).filter(o -> o.getProject().getId().equals(projectId))`
   **depois** de `project(owner, projectId)`.
5. **IDs recebidos no corpo** (`projectId`, `columnId`, `labelIds`, `tagId`) também são entrada não
   confiável: valide a posse de cada um antes de associar. Lista de IDs → uma consulta `...In(ids)` com
   dono, e compare o tamanho do resultado com o tamanho da entrada.
6. **Recurso de outro usuário responde 404** (`WorkDomainException("NOT_FOUND", …)`), igual a recurso
   inexistente. Retornar 403 revela que o ID existe e permite enumeração.
7. **Papéis administrativos** usam `@PreAuthorize("hasRole('ADMIN')")` no método *e* não aceitam o papel
   vindo do corpo da requisição. Rebaixar o único administrador responde `409 LAST_ADMIN`, também com pedidos
   simultâneos (`UserRepository.lockAdmins`, `LastAdminPostgresTest`).
8. **MCP** exige o escopo da ferramenta e a prova de posse. A política da conexão
   também delimita o acesso a projetos e tarefas avulsas. [Contrato MCP](mcp.md)

### Exemplos

✅ **Padrão** — posse na consulta (`TaskRepository`):

```java
Optional<Task> findByIdAndUserId(Long id, Long ownerId);

@Lock(LockModeType.PESSIMISTIC_WRITE)
@Query("select t from Task t where t.id = :id and t.user.id = :ownerId")
Optional<Task> lockOwned(@Param("id") Long id, @Param("ownerId") Long ownerId);
```

```java
public Task task(Long owner, Long id) {
    return tasks.findByIdAndUserId(id, owner).orElseThrow(WorkReadService::missing); // 404
}
```

### Consultas agregadas e em lote também filtram por dono

`count`, `sum`, `exists`, `update`/`delete` em massa e consultas de estatística recebem o dono como
parâmetro. Um `@Modifying @Query("update Notification n set n.read = true where n.user.id = :userId")`
está correto **somente** se `userId` veio de `WorkOwner`, não da URL.

Ao projetar em lote, filtre também os vínculos (ex.: `WorkReadService.views` descarta projetos de outro
dono retornados por `findAllById` e lança 404 se a tarefa não for do dono).

### Teste obrigatório

Cubra cada operação nova com **dois usuários**. Verifique que o acesso a recurso
alheio devolve **404**, assim como um ID inexistente, e que os dados do dono
permanecem intactos após a tentativa de escrita. Use os testes de
[projetos e tarefas](../../../apps/api/src/test/java/com/oriens/oriens_api/work/WorkApiPostgresTest.java),
[conta](../../../apps/api/src/test/java/com/oriens/oriens_api/security/UserControllerOwnershipTest.java)
e [notificações e suporte](../../../apps/api/src/test/java/com/oriens/oriens_api/controller/NotificationSupportAccessTest.java).
O [ADR de posse](../../decisions/002-posse.md) registra a decisão.

## Sessão

O único login da SPA é a sessão em cookie guardada no PostgreSQL
([ADR 018](../../decisions/018-sessao-cookie-idp-proprio.md)). `POST /auth/login`
valida a senha com BCrypt, responde 401 genérico e cria a sessão no cookie
`HttpOnly` `__Host-ORIENS_SESSION`. A sessão vence após 16 horas sem uso ou 7 dias
desde o login. Ela guarda só `userId`, e-mail e horário do login, e o papel vem do
banco a cada requisição. Logout, troca de papel e exclusão da conta apagam todas
as sessões do usuário. A lista de rotas públicas, com o prefixo `/api/v1`, está em
[`SecurityConfig`](../../../apps/api/src/main/java/com/oriens/oriens_api/security/SecurityConfig.java).
[Login e logout](../../../apps/api/src/main/java/com/oriens/oriens_api/auth/AuthController.java) ·
[Verificação da senha](../../../apps/api/src/main/java/com/oriens/oriens_api/security/manager/CustomAuthManager.java) ·
[Configuração da sessão](../../../apps/api/src/main/java/com/oriens/oriens_api/auth/SessionConfiguration.java)

Toda mutação exige o cabeçalho `X-XSRF-TOKEN` igual ao cookie
`__Host-XSRF-TOKEN`, inclusive login, logout e cadastro. `GET /auth/csrf` emite o
cookie. O filtro da sessão roda depois da verificação CSRF e devolve 401 sem
sessão válida. A autorização por posse acontece a partir dessa identidade. As
rotas MCP e OAuth nunca leem a sessão web. Use o [contrato MCP](mcp.md) para
credenciais delegadas.
[Filtro da sessão](../../../apps/api/src/main/java/com/oriens/oriens_api/auth/SessionAuthenticationFilter.java)

`SessionAuthPostgresTest` cobre login, CSRF, expiração, revogação e o fim do JWT.
`ProdSecurityBaselinePostgresTest` cobre os cookies `__Host-` e a subida sem
`JWT_SECRET`. Nos testes, `SignedIn` e `HttpLogin` autenticam pelo mesmo cookie.
Links de anexo usam só `ORIENS_ATTACHMENT_SIGNING_SECRET`, com 32 bytes ou mais;
sem ela a API não sobe. `TaskAttachmentSigningTest` cobre a subida e a recusa de
links assinados com o antigo `JWT_SECRET`.
[SessionAuthPostgresTest](../../../apps/api/src/test/java/com/oriens/oriens_api/auth/SessionAuthPostgresTest.java) ·
[ProdSecurityBaselinePostgresTest](../../../apps/api/src/test/java/com/oriens/oriens_api/security/ProdSecurityBaselinePostgresTest.java)
