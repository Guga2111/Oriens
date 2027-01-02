# Política de merge na `main`

O Oriens é trunk-based desde a transição R1 da tarefa #177 (decisão do CEO de
01/12/2026, opção A). A `main` é o tronco e a branch padrão. A `dev` foi
arquivada na tag `archive/dev-2026-12-01` e apagada no R5, em 06/12/2026, depois
do deploy da `v1.0.0`, o primeiro por tag ([arquivo da `dev`](#arquivo-da-dev)).

## Fluxo

- Crie uma branch curta por tarefa a partir da `main`
  (`<tipo>/<slug>-<tarefa>-<resumo>`) e abra o PR para a `main`.
- Com os nove checks verdes e a revisão independente aprovada, faça o merge por
  **squash**. A mensagem final segue Conventional Commits e leva `Refs:` com a
  tarefa do Oriens. Use o [fluxo de revisão](pull-request-review.md).
- Funcionalidade inacabada entra desligada, por variável de ambiente como
  `ORIENS_MCP_ENABLED`, ou em PRs pequenos e completos. Não há mais branch de
  integração `refac/**`: os checks não rodam em PR com outro destino.
- Quem faz o merge: com a proteção da `main` ativa (passos abaixo), qualquer
  agente pode mesclar um PR verde e aprovado sem nova consulta ao CEO. O CEO
  continua aprovando o PR de release (versão), cada deploy e toda mudança em
  `.github/workflows/`. **Enquanto a proteção não estiver ativa, só o CEO faz
  merge na `main`.**
- O deploy é disparado manualmente na `main` com uma tag publicada e espera
  a aprovação em `production` ([guia de deploy](deploy.md)).

## Arquivo da `dev`

- A tag anotada `archive/dev-2026-12-01` aponta para o último commit da `dev`,
  `3b3d9ec`. Nenhum PR aberto apontava para a `dev` quando ela foi apagada.
  O commit não é ancestral da `main`, então busque a tag antes dos comandos
  abaixo: `git fetch origin tag archive/dev-2026-12-01`.
- Branch antiga criada a partir da `dev`:
  `git rebase --onto origin/main archive/dev-2026-12-01 <branch>`, push e PR
  para a `main`.
- Para reverter e recriar a `dev` no mesmo commit, só com autorização do CEO:
  `git push origin 'archive/dev-2026-12-01^{commit}:refs/heads/dev'`. Confira
  com `git ls-remote origin refs/heads/dev`. A tag continua como referência.

## Proteção da `main`

Estado em 2026-12-01, pela API pública do GitHub: `main` com `protected: false`
e nenhum ruleset (`GET /repos/Guga2111/Oriens/rulesets` → `[]`). O repositório
é público, então o plano Free permite rulesets e checks obrigatórios. O dono
ativa a regra (Oriens #56, passo 1.2 da #177).

- Exigir PR para toda integração na `main`, inclusive dependências,
  documentação e release. Aplicar a regra também a administradores e bloquear
  force-push e exclusão.
- Exigir os nove checks abaixo com origem **GitHub Actions**. Antes do merge,
  conferir se o destino e o head coincidem com as revisões registradas e repetir
  as verificações afetadas se houver mudança.

| Check no PR (`Checks`) | Check no `Deploy` |
| --- | --- |
| `docs` | `checks / docs` |
| `test-api` | `checks / test-api` |
| `test-postgres` | `checks / test-postgres` |
| `test-front` | `checks / test-front` |
| `security-secrets` | `checks / security-secrets` |
| `security-dependencies-front` | `checks / security-dependencies-front` |
| `security-dependencies-api` | `checks / security-dependencies-api` |
| `security-codeql (java-kotlin)` | `checks / security-codeql (java-kotlin)` |
| `security-codeql (javascript-typescript)` | `checks / security-codeql (javascript-typescript)` |

Para proteger a `main`, selecione a primeira coluna. Os nomes da segunda
coluna vêm da chamada reutilizada pelo deploy manual por tag.
O job `deploy` espera a conclusão de `checks`. O check `CodeQL` da integração
de code scanning é exibido à parte dos dois jobs `security-codeql (…)` do
GitHub Actions. Consulte a [evidência dos runs](../plans/2026-11-22-ci-security-checks-evidence.md#execuções-no-github)
e o [guia de deploy](deploy.md).

O [workflow Checks](../../.github/workflows/checks.yml) roda em `pull_request`
para a `main`, sem filtro de caminhos. Em um PR só de Markdown, os nove jobs
executam, incluindo o próprio `docs`. Evite filtros de caminhos e instruções
de skip na mensagem do commit, pois um workflow omitido pode deixar um check
obrigatório pendente. [Comportamento dos checks no GitHub](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

`test-visual`, que resume as partes do workflow visual, segue informativo até a triagem descrita
no [guia visual](visual-regression.md). `e2e (smoke)`, em todo PR, e `e2e (full)`,
no PR de release, também são [informativos](e2e-environment.md#no-ci). `security-image-api` (Trivy, Oriens
#160) entra na lista quando reportar estável por sete dias.

## Ativação e aceite pelo dono

Só o dono, como admin, aplica os passos 1 a 3.

1. **Settings → Rules → Rulesets → New ruleset → New branch ruleset.**
   - *Ruleset name:* `main-checks`. *Enforcement status:* `Active`.
   - *Bypass list:* vazia.
   - *Target branches → Add target → Include by pattern:* `main`.
2. Em *Branch rules*, marque:
   - `Restrict deletions` e `Block force pushes`;
   - `Require a pull request before merging`, com `Required approvals` = `0`
     (a revisão independente é registrada no PR e no Oriens) e
     `Allowed merge methods` = `Merge` e `Squash`. O `Merge` servia à última
     release da `dev`; com o R5 concluído, o dono pode retirá-lo;
   - `Require status checks to pass`. Em *Add checks*, digite cada nome da
     primeira coluna da tabela e escolha a origem **GitHub Actions**. Deixe
     `Require branches to be up to date before merging` desmarcado.
3. Clique em **Create**. Confira em *Rules → Rulesets* o status `Active` e em
   **Settings → Branches** que a `main` aparece como alvo.
4. Prova de bloqueio (Regis ou o dono): abrir a partir da `main` um PR de teste
   só com Markdown e confirmar os nove checks verdes. Depois, introduzir um link
   relativo para arquivo inexistente e confirmar `docs` em `failure` e o quadro
   de merge com *Merging is blocked* pelo check obrigatório. Remover o link,
   confirmar `docs` verde e fechar o PR sem merge.
5. Registrar no Oriens #56 os links dos PRs e runs, os SHAs e o texto do
   bloqueio. Rollback da regra: em *Rulesets*, mudar `Enforcement status` para
   `Disabled`, só com autorização registrada (seção abaixo).

## Manutenção e rollback da regra

Ao renomear, adicionar ou retirar um check, compare esta tabela com o GitHub
e coordene a troca com o dono. Para uma substituição, publique e confirme o
novo contexto enquanto o anterior ainda reporta, atualize as exigências e
só então retire o contexto antigo. Repita o aceite na `main`.

Se um check obrigatório parar de reportar, confirme o nome, origem, evento
e SHA antes de ajustar a regra. Qualquer exceção ou restauração da configuração
anterior precisa de autorização explícita do dono, registro do motivo, duração
e confirmação da restauração da proteção. O aceite usa apenas PRs de teste e
os respectivos checks. O [rollback de produção](deploy.md#falha-e-rollback)
segue o guia de deploy.
