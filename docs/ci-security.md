# Checks de segurança do CI

Os jobs de segurança vivem em `.github/workflows/checks.yml`, junto dos testes existentes. Rodam em
todo PR para a `main`, o tronco, inclusive documentação, forks e Dependabot. O deploy reutiliza esse
workflow e só inicia depois de todos os jobs passarem. Não há `pull_request_target`, herança de
segredos de produção ou merge automático.

## Política e nomes dos checks

| Job | Escopo | Reprova quando |
|---|---|---|
| `security-secrets` | Histórico Git alcançável por `HEAD`, com Gitleaks | Há candidato a segredo ou erro de execução |
| `security-dependencies-front` | `bun.lock`, dependências diretas/transitivas e desenvolvimento | Há severidade alta/crítica ou erro operacional |
| `security-dependencies-api` | Dependências Maven, incluindo testes | Há CVSS >= 7 ou erro operacional |
| `security-image-api` | Imagem Docker da API (pacotes do SO e o jar), com Trivy | Há vulnerabilidade alta/crítica com correção, relatório ausente ou a prova do gate não reprova |
| `security-codeql (java-kotlin)` | Código Java da API | Há achado com `security-severity >= 7`, relatório inválido/ausente ou análise incompleta |
| `security-codeql (javascript-typescript)` | JavaScript/TypeScript do repositório | Mesma política do Java |

O Trivy roda da imagem `aquasec/trivy` fixada por digest, sem a `trivy-action`, cujas tags foram
atacadas em março de 2026 (D51). Antes da varredura, o job prova que as mesmas opções reprovam um
lockfile sintético com lodash 4.17.15. Exceções vão em `.github/security/trivyignore.yaml`, com
justificativa, responsável e `expired_at`. Atualize versão e digest do Trivy juntos, em PR revisado.
Uma CVE nova também bloqueia o deploy, que reutiliza os checks: corrija a imagem base ou a
dependência, ou registre a exceção com validade. A reversão de emergência (D23) não depende do CI.
A imagem varrida é reconstruída no deploy; varrer o artefato publicado por digest é da fase 2 (D20, D22).

Médias e baixas ficam nos relatórios de dependências. Achados antigos, suprimidos ou fora das linhas
alteradas pelo PR também contam no verificador CodeQL; a análise por diferenças está desabilitada.
Um diagnóstico operacional de nível warning/error no SARIF exige triagem e reprova, mesmo quando a
invocação se declara bem-sucedida. Regras de segurança sem severidade também reprovam: não se presume
que um resultado desconhecido seja seguro.

Supressões do próprio SARIF nunca são aceitas. Falso positivo revisado vai em
`.github/security/codeql-triage.json`: regra, arquivo, fingerprint da linha (`primaryLocationLineHash`),
justificativa e data `until`. A entrada só vale enquanto a linha não mudar e até vencer; depois o achado
volta a reprovar e precisa de nova revisão. Achado real se corrige no código, não entra na triagem.
O verificador lê as regras tanto em `tool.driver` quanto no pacote de consultas em `tool.extensions`
(formato do CodeQL CLI); referência de componente inválida reprova.

Concluir uma análise ou fazer upload de SARIF não significa que o código passou na política. O
verificador `.github/security/codeql_gate.py` avalia os resultados completos depois da análise.
O workflow também exige sucesso do step de análise: `invocations` é opcional no formato SARIF,
então sua ausência no relatório não é usada para adivinhar se a execução terminou.

O status vermelho só **impede merge** quando exigido pela proteção de branches. Configurar essa
proteção na `main` depende do dono na tarefa #56. A [política de merge](guides/merge-policy.md)
registra os nomes reportados em PR, os contextos da chamada reutilizada e o roteiro de aceite.

O workflow [E2E](guides/e2e-environment.md#no-ci) é separado e informativo: não usa secrets do
repositório, só tem `contents: read` e gera no job as credenciais do ambiente descartável.

## Execução local

Com Bun e Java 25/Maven Wrapper:

```sh
# Na raiz; sem rede ou dependências Python adicionais.
python3 -B -m unittest discover -s .github/security -p 'test_codeql_gate.py' -v

# Gitleaks 8.30.1 instalado e verificado; os fixtures usam repositórios temporários.
GITLEAKS_BINARY=/caminho/absoluto/gitleaks python3 -B -m unittest discover -s .github/security -p 'test_gitleaks.py' -v

# Valores sempre ocultos; não adicione --verbose nem publique relatório bruto.
gitleaks git . --log-opts=HEAD --redact=100 --ignore-gitleaks-allow --no-banner --no-color --exit-code=1

# Na pasta apps/client; não instala pacotes nem executa scripts de lifecycle.
bun audit --audit-level=high --json

# Na pasta apps/api; o perfil não faz parte de test/package normais.
./mvnw -B -Psecurity-audit dependency-check:check

# Depois de uma análise CodeQL: diretório com um ou mais arquivos *.sarif.
python3 -B .github/security/codeql_gate.py /caminho/dos/relatorios
```

O código de saída do verificador CodeQL é 0 para análise válida abaixo do limiar, 1 para achados
bloqueantes e 2 para relatório inválido/ausente ou execução incompleta. As mensagens mostram só
contagens e diagnóstico fixo; não reproduzem mensagens/trechos do SARIF.

## Relatórios, cache e credenciais

- Os relatórios `bun-audit`, `dependency-check` (HTML/JSON), `trivy-api-image` e `codeql-<linguagem>` ficam nos artefatos
  do workflow por sete dias, inclusive quando achados reprovam. Relatório obrigatório ausente é erro.
- Gitleaks só apresenta valores ocultos nos logs. Não gera artefato de segredos no CI.
- `.gitleaks.toml` estende as regras padrão com `spring-mail-password`, porque a regra genérica não
  cobre a senha SMTP literal em propriedades Spring. Placeholder como `${MAIL_PASSWORD}` continua
  permitido. O SMTP foi removido da API em 2026-11-23; a regra fica para barrar a reintrodução.
- `.gitleaksignore` lista, por fingerprint, achados do histórico já triados: falsos positivos e a senha
  SMTP antiga, rotacionada em 2026-11-22 e removida do HEAD junto com o envio por SMTP.
  Achado novo não entra nessa lista: remova o valor e rotacione o segredo primeiro. O histórico não é
  reescrito.
- A base NVD usa cache diário, separado pela versão do Dependency-Check. Uma análise concluída que
  reprova por achados ainda pode guardar a base; cache não dispensa atualização nem auditoria.
- A carga NVD usa os feeds oficiais JSON 2.0, sem chave, pelo suporte nativo do Dependency-Check.
  A primeira carga é maior; as seguintes usam os metadados de atualização e o cache. Há timeout de
  45 minutos; falha de atualização reprova. Confira os logs e a disponibilidade da NVD antes de
  reexecutar. Nenhuma chave NVD é exigida em PRs ou armazenada no repositório.
- Falsos positivos do Dependency-Check vão em `apps/api/dependency-check-suppressions.xml`, um por
  CVE e pacote (`packageUrl` + `cve`, nunca só CPE), com justificativa e data `until` para revisão.
  Supressão vencida volta a reprovar. Não suprima achado real para destravar o gate. A exceção é um
  achado real e não explorável no escopo de teste, aceito por decisão de Security registrada no PR, com
  `until` curto, `packageUrl` de versão exata e revisão antes do vencimento.
- O analisador opcional OSS Index fica desligado porque exige autenticação; a auditoria Java usa NVD.
- O [`pom.xml`](../apps/api/pom.xml) fixa o Dependency-Check, e a chave do cache NVD em `checks.yml` repete
  a versão: atualize as duas. A API anônima foi descartada na validação: o 13.0.0 tentou usar chave
  vazia, e o 12.2.2 chegou a baixar dados mas recebeu HTTP 429. Os feeds oficiais dispensam chave nos PRs.
- CodeQL recebe `security-events: write` apenas no próprio job. O job chamador do deploy permite
  esse escopo por exigência de workflows reutilizáveis; os testes e o deploy conservam suas próprias
  permissões. `checkout` não persiste credenciais Git.

Não acrescente `continue-on-error`, baseline global ou exclusão de desenvolvimento/testes para
deixar o workflow verde. Um falso positivo precisa de triagem explícita, justificativa revisada e
exceção mínima em entrega própria. Credencial real exige rotação; remover o texto do arquivo atual
não remove a exposição anterior. Não reescreva o histórico sem autorização específica.

## Dependabot e ativação no GitHub

`.github/dependabot.yml` configura Maven, Bun, GitHub Actions, as imagens base do `Dockerfile`
da API (`docker`) e as do Compose local (`docker-compose`) para segunda-feira, 09h de Recife,
com até cinco PRs abertos por ecossistema. Atualizações minor/patch podem ser agrupadas; majors
permanecem em PRs separados. Nada é mesclado automaticamente.

PRs de **versão** e de **segurança** miram a `main`, branch padrão e tronco (#177). Os blocos
declaram `target-branch: main`, e o YAML vale a partir da branch padrão. As imagens ficam fixadas por tag e digest, e o Dependabot troca os dois; majors do JDK e do
PostgreSQL são ignorados, porque exigem migração própria. Dependabot acompanha as referências Maven/Actions; a versão e o
checksum do Gitleaks e a versão do Bun (`packageManager`) precisam de manutenção explícita.
Para `bun`, o GitHub abre só PRs de **versão**, não de **segurança**, e o `bun.lock` não consta no grafo
de dependências. O `security-dependencies-front` cobre o cliente em cada PR e deploy; entre eles, rode
`bun audit` e corrija com `bun audit fix`. Detalhes no [ADR 020](decisions/020-bun-no-cliente.md).

Em 2026-12-24, alertas e PRs de segurança estavam desabilitados no repositório. Em PRs de bot e de
fork, mantenha `pull_request` e o token restrito do workflow para upload CodeQL.

## Dívida encontrada e aceite

Se o scan reprovar a base existente, registre e encaminhe o achado para
correção própria. A [evidência da #65](plans/2026-11-22-ci-security-checks-evidence.md)
registra os checks no GitHub, os limites da amostra e as ações que dependem
do dono do repositório.

## Referências

- [bun audit](https://bun.com/docs/pm/cli/audit)
- [Dependency-Check: configuração](https://dependency-check.github.io/DependencyCheck/dependency-check-maven/configuration.html)
- [Gitleaks](https://github.com/gitleaks/gitleaks)
- [CodeQL: resultados no PR](https://docs.github.com/en/code-security/how-tos/manage-security-alerts/manage-code-scanning-alerts/triage-alerts-in-pull-requests)
- [Dependabot e branch de destino](https://docs.github.com/en/code-security/tutorials/secure-your-dependencies/customizing-dependabot-prs)
- [Trivy: image](https://trivy.dev/latest/docs/target/container_image/)
- [Ecossistemas do Dependabot](https://docs.github.com/en/code-security/reference/supply-chain-security/supported-ecosystems-and-repositories)
- [Dependabot no Actions](https://docs.github.com/en/code-security/reference/supply-chain-security/dependabot-on-actions)
