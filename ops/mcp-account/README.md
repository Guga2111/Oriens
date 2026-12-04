# MCP da conta — entregas P0 a P4

> Registro histórico. Para operação atual, consulte [configuração e operação do MCP](../../docs/guides/mcp-operations.md).
> Os scripts de migração, os selos e as suítes Java 17 abaixo foram substituídos pelo Flyway
> e por `scripts/postgres-tests.sh`.

Contrato: [spec histórica](../../docs/plans/2026-11-16-mcp-account-spec.md).
Evidências [P0/P1](../../docs/plans/2026-11-16-mcp-p0-p1-evidence.md),
[P2](../../docs/plans/2026-11-16-mcp-p2-evidence.md),
[P3](../../docs/plans/2026-11-16-mcp-p3-evidence.md) e
[P4](../../docs/plans/2026-11-16-mcp-p4-evidence.md).

## P2 — projetos, objetivos e tarefas

A revisão `oriens-mcp-work-v1` sucede `oriens-mcp-account-v1`. Aplicar P0/P1 antes
dela, em alvo explicitamente identificado e com o mesmo procedimento de backup,
parada de escritores e restore isolado. O único DDL amplia o CHECK de status dos
recibos para 200/201. Não cria outro ledger, não modifica recibos antigos nem
reprocessa recursos. Arquivos e checksums históricos permanecem intactos.

```sh
python3 oriens-api/ops/mcp-account/work.py \
  --host HOST_EXPLICITO --port PORTA --database BANCO_EXATO --user OPERADOR
```

Depois da P2, verificar o selo com `work.py`; o migrador P0/P1 recusa uma revisão
posterior por segurança. Repetir a evolução verifica o catálogo sem reaplicar DDL.
Drift, checksum diferente, revisão desconhecida ou erro revertem a transação.
Rollback de aplicação mantém o schema aditivo: não estreitar o CHECK enquanto
existirem recibos 200 e não apagar tombstones. Desabilitar MCP antes de retornar
a código anterior; os recibos REST 201 e os seus hashes continuam compatíveis.

O catálogo tem 17 ferramentas, sempre filtradas pelos escopos efetivos:

- Contexto: `oriens_get_context`.
- Projetos: `oriens_list_projects`, `oriens_get_project`, `oriens_create_project`,
  `oriens_update_project`, `oriens_set_project_archived`, `oriens_delete_project`.
- Objetivos/quadro: `oriens_create_objective`, `oriens_update_objective`,
  `oriens_delete_objective`, `oriens_get_board`.
- Tarefas: `oriens_list_tasks`, `oriens_get_task`, `oriens_create_task`,
  `oriens_update_task`, `oriens_move_task`, `oriens_delete_task`.

São 16 ferramentas de domínio e o contexto. IDs são strings
decimais positivas; versões inteiras não negativas; chave UUID por intenção de
escrita. Preservar chave, payload e versões ao repetir após timeout. Não gerar
uma nova chave automaticamente em conflito ou `RESOURCE_GONE`.

Consultas e totais aplicam dono/allowlist/avulsas no SQL. Objetivos, colunas e
tarefas têm páginas independentes (20 por padrão, até 100). Sem leitura de
tarefas, projeto/objetivos/quadro omitem essas seções e contagens. Leitura não
grava acesso recente. Datas de planejamento e prazo permanecem distintas.

O SDK possui registro global de ferramentas. A SPI de transporte filtra o
resultado de descoberta por requisição, sem remover/adicionar ferramentas
globalmente. A chamada valida novamente a política dentro da transação.

Escritas passam pelo domínio canônico, com usuário → conexão → projetos por ID
→ tarefa. A confirmação, o recibo e a auditoria são atômicos. Namespace do
recibo é usuário + conexão + ferramenta + chave; REST conserva seu namespace.
Corpo expira em 24 horas e tombstone impede recriação incerta. Replay exige
permissões e recursos atuais; não devolve conteúdo de recursos excluídos.

Criar projeto retorna `requiresProjectAuthorization: true` e não muda a allowlist.
Só a confirmação dessa criação pode ser repetida sem leitura do novo projeto,
com revisão de política inalterada e recurso ainda existente. Excluir projeto
preserva tarefas como avulsas; a confirmação pode ser repetida após remoção
automática da associação, somente na mesma revisão. Decisão posterior do usuário
encerra essas exceções; renomear a conexão não muda sua autorização.

Nenhuma ferramenta financeira foi adicionada. A tela de consentimento/gestão e
a liberação de produção continuam P4. MCP permanece desligado por padrão.

## Provas reproduzíveis

```sh
# PostgreSQL próprio + runtime Java 17 real, sem atingir bancos existentes:
python3 oriens-api/ops/mcp-account/test_mcp.py --java17

# CLIs instaladas e Brave/Playwright do projeto; nenhuma inferência externa:
JAVA_HOME=/caminho/do/jdk python3 oriens-api/ops/mcp-account/test_mcp.py --clients --browser

# P2 + P0/P1 herdadas, runtime Java 17 e PostgreSQL descartável:
python3 oriens-api/ops/mcp-account/test_mcp.py --p2 --java17

# P2 pelos dois clientes reais, credenciais temporárias e fixture local:
JAVA_HOME=/caminho/do/jdk python3 oriens-api/ops/mcp-account/test_mcp.py --p2 --clients
```

O runner cria e remove seu container por nome/ID próprio. Fixtures são sintéticos.
A prova Java 17 usa `maven:3.9.9-eclipse-temurin-17`. As provas de clientes usam
Codex app-server e Claude Code real, com credenciais temporárias limpas ao fim;
configuração persistente do usuário não é editada. Claude usa um fixture Messages
local determinístico somente para provocar a chamada; não há modelo externo.
A prova de navegador usa duas origens loopback, cookie HttpOnly, CORS real, sessão da
conta em cookie com `X-XSRF-TOKEN` e PKCE. Arquivos de evidência em `apps/api/target/mcp-*-proof.json` não
contêm tokens, códigos, cookies ou conteúdo de domínio.

## Continuação

- [P3 — finanças protegidas](p3.md)
- [P4 — experiência completa e liberação isolada](p4.md)
