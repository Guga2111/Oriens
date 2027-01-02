# Contratos HTTP e erros

Os endpoints do domínio work usam os contratos e envelopes abaixo. Consulte o
[ADR de concorrência](../../decisions/003-concorrencia.md) para a decisão sobre `If-Match`.

## Contrato HTTP, DTOs e validação

✅ **Padrão**
- A API atende só em `/api/v1` ([ADR 021](../../decisions/021-prefixo-api-v1.md) e
  [ADR 023](../../decisions/023-remocao-do-caminho-antigo.md)). O controller declara o caminho
  sem o prefixo, que vem de `ApiPrefix`. Os exemplos destes guias também o omitem.
- Rota nova entra em `access-matrix.tsv` com quem pode chamá-la. `AccessMatrixPostgresTest` falha sem essa
  linha, confere o acesso em `/api/v1` e prova que o caminho sem o prefixo não chega a controller algum.
- Entrada: `record`s de comando (`WorkCommands.CreateTask`, `PatchTask`). PATCH distingue "campo ausente" de
  "campo nulo" (`PatchFields`).
- Saída: `record`s de visão (`TaskView`, `ProjectView`), com `version` para o próximo `If-Match`.
- JSON estrito: `WorkRequestBodyAdvice` rejeita formatos de data inválidos e entrada malformada. Controllers
  novos do domínio entram na lista `assignableTypes` dele.
- Paginação, ordenação e filtros validados no limite (`WorkPagination`, listas permitidas de `dateField`).
  Listas paginadas devolvem `PageResponse`, nunca o `Page` do Spring. `ControllerContractTest` falha quando um
  controller devolve ou recebe entidade JPA, `Page`/`Slice` ou valor sem tipo; a lista `UNTYPED` registra as
  exceções justificadas. O mesmo teste falha quando a resposta é uma lista sem `PageResponse` fora de `UNPAGED`,
  que diz o que mantém cada lista curta ([ADR 022](../../decisions/022-paginacao-das-listas.md)). `OpenApiContractTest` também falha se dois tipos Java gerarem o mesmo nome de schema:
  dê nomes únicos com `@Schema(name = ...)`.
- Rotas aposentadas respondem `410 CLIENT_UPGRADE_REQUIRED` (`WorkHttp.retired()`) em vez de sumir sem aviso.
  Mantêm a regra de acesso que tinham e levam `@Hidden`, para sair do contrato.
- Mudança de contrato consumido pelo front ou MCP é **aditiva**; remoção ou renome exige spec e versão.
- O [contrato OpenAPI](../../contracts/openapi.json) sai do springdoc. `OpenApiContractTest` falha quando
  uma rota, um campo ou um tipo muda e regrava o arquivo. Revise o diff e faça commit dele no mesmo PR.
  O cliente gera `apps/client/src/api/schema.gen.ts` a partir dele com `bun run api:types`, e o `bun run test`
  falha quando esse arquivo está desatualizado.
  O `/v3/api-docs` só existe no perfil `dev`; produção não o publica (`ProductionDefaultsTest`).

❌ **Antipadrões**
- Retornar ou receber **entidade JPA** (`ResponseEntity<User>`, `@RequestBody User`): vaza campos internos,
  cria *mass assignment* (o cliente envia `role: "ADMIN"`), dispara *lazy loading* na serialização e acopla
  o schema ao contrato.
- `@RequestBody Map<String, Object>` com `instanceof` manual — use um `record` com Bean Validation
  (`@NotBlank`, `@Size`, `@Pattern`) e `@Valid`.
- Status HTTP inventado por controller (`new ResponseEntity<>(..., HttpStatus.NO_CONTENT)` com corpo).
- Mensagem de erro com detalhe técnico (stack, SQL, nome de classe) para o cliente.

## Erros

✅ **Padrão** — o domínio lança `WorkDomainException(code, field, message)`; o `WorkExceptionHandler` mapeia
código → status. Todo erro, inclusive os 401 e 403 do filtro, responde `application/problem+json`
([ADR 017](../../decisions/017-erros-em-problem-details.md)):

```json
{"type": "about:blank", "title": "Bad Request", "status": 400, "detail": "Informe o telefone.",
 "code": "INVALID_REQUEST", "traceId": "0f8b…", "errors": [{"field": "phoneNumber", "message": "Informe o telefone."}]}
```

| Código | HTTP | Uso |
|---|---|---|
| `INVALID_REQUEST` | 400 | Formato, tipo, faixa, paginação |
| `UNAUTHENTICATED` | 401 | Sem sessão válida |
| `FORBIDDEN` | 403 | Autenticado, mas sem papel/escopo (nunca para posse — posse é 404) |
| `NOT_FOUND` | 404 | Não existe **ou não é do dono** |
| `METHOD_NOT_ALLOWED`, `NOT_ACCEPTABLE`, `UNSUPPORTED_MEDIA_TYPE` | 405, 406, 415 | Falhas do Spring, com `Allow` ou `Accept` |
| `VERSION_CONFLICT`, `IDEMPOTENCY_CONFLICT`, `CYCLE_IN_PROGRESS`, `SESSION_IN_PROGRESS`, `REAUTHORIZATION_REQUIRED`, `LAST_ADMIN` | 409 | Concorrência; no Lazer, abrir um ciclo com outro em andamento; na Saúde, começar um treino com outro em andamento; no MCP, ampliar a conexão; rebaixar o único administrador |
| `CLIENT_UPGRADE_REQUIRED`, `RESOURCE_GONE` | 410 | Rota/recurso aposentado |
| `PAYLOAD_TOO_LARGE` | 413 | Corpo ou upload acima do limite |
| `PRECONDITION_REQUIRED` | 428 | Faltou `If-Match` |
| `RATE_LIMITED` | 429 | Login, MCP e outros limites, com `Retry-After` no login |
| `INTERNAL_ERROR` | 500 | Defeito; a causa fica no log pelo `traceId` |
| `TEMPORARILY_UNAVAILABLE` | 503 | Lock, tempo esgotado ou fonte externa indisponível |
| demais códigos de regra | 422 | Violação de regra de negócio |

- Mensagem ao usuário em pt-BR, acionável ("Recarregue antes de salvar."). Detalhe técnico vai para log:
  o handler registra `traceId`, código, tipos e pilha dos 5xx, sem as mensagens das exceções.
- `traceId` é o identificador da requisição, criado pela API ([ADR 024](../../decisions/024-logs-json-e-id-por-requisicao.md)):
  o mesmo valor vai em `X-Request-Id` de toda resposta, inclusive as de sucesso, e em toda linha de log da requisição.
  O `X-Request-Id` recebido é ignorado. Não gere outro: use `RequestId.current()`.
- Trabalho em outra thread usa `RequestId.newVirtualThreadExecutor()` ou `RequestId.within(...)`, que levam o
  identificador. Registre a falha na thread da requisição: o callback de um `orTimeout` roda em outra, sem ele.
- `field` aponta o campo do formulário quando houver, e vira o item de `errors`, para o front exibir no lugar certo.

❌ **Antipadrões**
- `catch (Exception e) { return null; }`, `e.printStackTrace()` ou engolir exceção.
- Criar uma exceção nova por entidade (`XNotFoundException`) para o domínio work — use o código.
- `try/catch` em controller para converter em `ResponseEntity`: deixe o
  handler global tratar.
- Logar dados sensíveis (senha, token, telefone, corpo de requisição OAuth/MCP).
