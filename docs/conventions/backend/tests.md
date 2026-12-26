# Testes da API

Use JUnit 5. Os [comandos de execução](../../guides/setup.md#api) partem do Maven Wrapper.

## Testes

| Tipo | Onde | Quando |
|---|---|---|
| Unitário de serviço (Mockito) | `src/test/.../service` | Regra de domínio isolada |
| Repositório | `src/test/.../repository` | Consulta JPQL nova |
| Integração Postgres | `src/test/.../work/*PostgresTest`, com `@PostgresTest` (Testcontainers, PostgreSQL 17) | Contrato HTTP, posse (IDOR), concorrência, N+1, migrações |

Regras:
- Teste de IDOR com dois usuários para todo endpoint novo ([autorização](security.md#teste-obrigatório)).
- Teste de contagem de consultas para toda listagem nova ([consultas](persistence.md#como-verificar)).
- Teste de conflito de versão para toda escrita nova com `@Version`.
- Teste novo com banco usa `@PostgresTest`: banco próprio, vazio e migrado pelo Flyway, no contêiner da execução.
- Testes dependentes de ambiente (provas com navegador ou cliente real) usam `@EnabledIfEnvironmentVariable` e
  documentam a variável.
- `Clock` fixo nos testes que dependem de data.
- Nomes de teste descrevem comportamento: `otherUserCannotReadTaskById`, não `test1`.

## Jobs agendados

- Nenhum `@Scheduled` roda sozinho nos testes: `src/test/resources/config/application.properties` define
  `oriens.scheduling.enabled=false` para todo contexto. Não repita a propriedade na classe de teste.
- Sem a propriedade, os jobs ficam ligados (`SchedulingConfiguration`). É o caso de produção, dev e E2E: não a defina
  no servidor.
- Teste de job chama o método diretamente. Pelo proxy, o `@SchedulerLock` pula a chamada enquanto a trava está presa:
  libere-a antes, como `SchedulerLockPostgresTest`, ou chame o alvo com `AopTestUtils`, como `SessionAuthPostgresTest`.
- Job novo entra na lista de `ProductionDefaultsTest`, que sobe a API com a configuração de produção e falha se
  algum job deixar de ser registrado. `SchedulerLockPostgresTest` prova que, com `false`, nenhum é.
