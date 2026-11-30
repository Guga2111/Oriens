# Política de merge em `dev` e `main`

Estado em 2026-11-30, lido pela API pública do GitHub: `dev` e `main` com
`protected: false`, nenhum ruleset (`GET /repos/Guga2111/Oriens/rulesets` → `[]`)
e nenhuma regra efetiva por branch. O repositório é público, então o plano Free
permite rulesets e checks obrigatórios. O dono ativa a regra (Oriens #56).

## Regras propostas

- Exigir PR para toda integração em `dev` e `main`, inclusive dependências,
  documentação e release. Aplicar a regra também a administradores e bloquear
  force-push e exclusão. Promover `dev` a `main` por PR de release.
- Exigir os nove checks abaixo com origem **GitHub Actions**. Antes do merge,
  conferir se o destino e o head coincidem com as revisões registradas e repetir
  as verificações afetadas se houver mudança. Use o [fluxo de revisão](pull-request-review.md).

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

Para proteger as branches, selecione a primeira coluna. Os nomes da segunda
coluna vêm da chamada reutilizada após o push para `main` ou disparo manual.
O job `deploy` espera a conclusão de `checks`. O check `CodeQL` da integração
de code scanning é exibido à parte dos dois jobs `security-codeql (…)` do
GitHub Actions. Consulte a [evidência dos runs](../plans/2026-11-22-ci-security-checks-evidence.md#execuções-no-github)
e o [guia de deploy](deploy.md).

O [workflow Checks](../../.github/workflows/checks.yml) roda em `pull_request`
para `dev`, `main` e `refac/**`, sem filtro de caminhos. Em um PR só de Markdown,
os nove jobs executam, incluindo o próprio `docs`. Evite filtros de caminhos e
instruções de skip na mensagem do commit, pois um workflow omitido pode deixar
um check obrigatório pendente. [Comportamento dos checks no GitHub](https://docs.github.com/en/pull-requests/how-tos/merge-and-close-pull-requests/troubleshooting-required-status-checks)

## Regressão visual

Mantenha `test-visual` informativo por enquanto. Ele roda em workflow separado,
também sem filtro de caminhos nos PRs. No [PR de bot #56](https://github.com/Guga2111/Oriens/actions/runs/45732701592),
o arraste do quadro em `desktop-dark` falhou. No [PR #62](https://github.com/Guga2111/Oriens/actions/runs/45879672073),
o job passou em outro head. Essa amostra ainda exige triagem da falha e
execuções repetidas no mesmo SHA e em PRs representativos (inclusive só Markdown)
antes de propor o check como obrigatório. Use o [guia visual](visual-regression.md).

## Ativação e aceite pelo dono

Os nove nomes já reportam com sucesso nos últimos sete dias (por exemplo, no
[PR #82](https://github.com/Guga2111/Oriens/pull/82)). Só o dono, como admin,
aplica os passos 1 a 3.

1. **Settings → Rules → Rulesets → New ruleset → New branch ruleset.**
   - *Ruleset name:* `dev-main-checks`. *Enforcement status:* `Active`.
   - *Bypass list:* vazia.
   - *Target branches → Add target → Include by pattern:* `dev`; repita com `main`.
2. Em *Branch rules*, marque:
   - `Restrict deletions` e `Block force pushes`;
   - `Require a pull request before merging`, com `Required approvals` = `0`
     (a revisão independente é registrada no PR e no Oriens) e
     `Allowed merge methods` = `Merge`, `Squash` e `Rebase`, os três hoje habilitados
     no repositório (API, 2026-11-30);
   - `Require status checks to pass`. Em *Add checks*, digite cada nome da
     primeira coluna da tabela e escolha a origem **GitHub Actions**. Deixe
     `Require branches to be up to date before merging` desmarcado.
3. Clique em **Create**. Confira em *Rules → Rulesets* o status `Active` e em
   **Settings → Branches** que `dev` e `main` aparecem como alvo.
4. Prova de bloqueio (Regis ou o dono), em cada destino: abrir a partir dele
   um PR de teste só com Markdown e confirmar os nove checks verdes. Depois,
   introduzir um link relativo para arquivo inexistente e confirmar `docs` em
   `failure` e o quadro de merge com *Merging is blocked* pelo check obrigatório.
   Remover o link, confirmar `docs` verde e fechar o PR sem merge.
5. Registrar no Oriens #56 os links dos PRs e runs, os SHAs e o texto do
   bloqueio. Rollback da regra: em *Rulesets*, mudar `Enforcement status` para
   `Disabled`, só com autorização registrada (seção abaixo).

`security-image-api` (Trivy, Oriens #160) não está entre os nove. Entra na
lista quando reportar estável por sete dias, seguindo a manutenção abaixo.

## Manutenção e rollback da regra

Ao renomear, adicionar ou retirar um check, compare esta tabela com o GitHub
e coordene a troca com o dono. Para uma substituição, publique e confirme o
novo contexto enquanto o anterior ainda reporta, atualize as exigências e
só então retire o contexto antigo. Repita o aceite nas duas branches.

Se um check obrigatório parar de reportar, confirme o nome, origem, evento
e SHA antes de ajustar a regra. Qualquer exceção ou restauração da configuração
anterior precisa de autorização explícita do dono, registro do motivo, duração
e confirmação da restauração da proteção. O aceite usa apenas PRs de teste e
os respectivos checks. O [rollback de produção](deploy.md#falha-e-rollback)
segue o guia de deploy.
