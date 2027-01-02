# Documentação do Oriens

O Oriens reúne a [API](../apps/api/) e o [cliente](../apps/client/) no mesmo
repositório. As rotinas ficam em [`scripts/`](../scripts/) e a configuração de
operação fica em [`ops/`](../ops/). O [ADR do monorepo](decisions/006-monorepo.md)
explica a organização.

## Desenvolvimento local

- [Setup e verificação](guides/setup.md) para preparar o ambiente e executar
  os comandos do Makefile, da API e do cliente.
- [AGENTS.md](../AGENTS.md) para as leituras por tipo de mudança e
  [skills do Oriens](guides/agent-skills.md) para a rotina de agentes.
- [Clean code](conventions/clean-code.md), [dívida conhecida](conventions/debt.md),
  [pre-commit local](guides/pre-commit.md) e [revisão de PR](guides/pull-request-review.md).

## Guias por camada

- [API](conventions/backend.md) com estrutura, contratos HTTP, autorização,
  persistência, migrações e testes. [Dependências da API](conventions/backend/stack.md)
- [Cliente](conventions/frontend.md) com estrutura, componentes, dados,
  acessibilidade e testes. [Dependências do cliente](conventions/frontend/stack.md)
- [Design system](conventions/frontend/design-tokens.md),
  [catálogo de tokens](conventions/frontend/design-token-catalog.md),
  [exemplos de composição](conventions/frontend/design-system-examples.md),
  [regressão visual](guides/visual-regression.md), [ambiente efêmero de E2E](guides/e2e-environment.md) e [marca](brand/GUIA-DE-USO.md).
- [Catálogo de exercícios](guides/exercise-catalog.md): fonte, licença, crédito, regra de músculos e carga.
- [Telas da Saúde](guides/health-screens.md): variável que liga o contexto, abas, regras e origem do boneco anatômico.
- [Alimentos](guides/food-catalog.md): TACO, Open Food Facts, licenças, créditos, porções e busca.
- [MCP e OAuth](conventions/backend/mcp.md) para contratos e segurança e
  [acesso MCP em clientes de IA](mcp.md) para configuração da conexão.

O [contrato de Projetos v2](contracts/projects-v2.md) documenta a interface HTTP
do domínio de projetos e tarefas. Os guias apontam para specs quando uma decisão
da entrega segue em vigor. O [contrato OpenAPI](contracts/openapi.json) descreve
todas as rotas da API e é gerado a partir do código.

## Operação e segurança

- [Runbook de produção](runbook.md): incidentes, backups, RPO/RTO e restauração
- [Deploy](guides/deploy.md), [instalação e rollback do Nginx](../ops/nginx/README.md)
  [checks de segurança](ci-security.md) e [cache do Maven](guides/maven-cache.md) no CI.
- [Inventário, backup e restore](guides/database-operations.md),
  [backup diário cifrado e ensaio de restauração](../ops/backup/README.md) e
  [operação do MCP](guides/mcp-operations.md).
- [Política de segurança e reporte privado](../SECURITY.md), com os guias de
  [sessão e posse](conventions/backend/security.md), [uploads](guides/security-uploads.md),
  [CORS e limites de taxa](guides/security-browser-and-rate-limits.md) e
  [segredos e logs](guides/security-secrets-and-logs.md). O
  [inventário de dados pessoais](data-inventory.md) lista dados, locais, acessos e retenção.

## Decisões e histórico

- [ADRs](decisions/README.md) registram as decisões de arquitetura vigentes.
- [Planos e evidências datados](plans/) e [specs](specs/) registram decisões e
  verificações por entrega. Confira a data e o estado antes de repetir comandos.
- [Capturas e provas visuais](screenshots/) e [evidências do cliente](client/)
  registram o estado das telas nas entregas correspondentes.
- [Fases do MCP](../ops/mcp-account/README.md) e
  [refatoração de Projetos](../ops/projects-refactor/README.md) registram os
  procedimentos originais e as provas. Use os guias acima na operação atual.

## Validação

O [check de documentação](../scripts/check-docs-links.py) verifica links e
âncoras relativos em Markdown versionado ou novo no repositório. As referências
externas ficam disponíveis para consulta manual.

Todo Markdown versionado tem no máximo **150 linhas** (D82). Divida por assunto
o arquivo que crescer. Só ficam fora do limite os `CHANGELOG.md` gerados e, por
desvio aprovado pelo CTO (ADR 015), os registros datados (`AAAA-MM-DD-*.md`) de
`docs/plans/` e `docs/specs/`. Os links e âncoras deles continuam validados.
Guias não remetem a esses registros como regra vigente. Nova exclusão exige ADR.

Execute os dois comandos na raiz antes de abrir o PR.

```sh
python3 -B scripts/check-docs-links.py
python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v
```

O job `docs` do [workflow de checks](../.github/workflows/checks.yml) roda em
todo PR para a `main`, inclusive PR só de documentação, e no workflow
reutilizado pelo deploy.
