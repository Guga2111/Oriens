# ADR 020 · Bun no cliente

- **Status:** aceito
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-24
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisão do padrão:** D34
- **Decisores:** dono do produto (24/12/2026)

## Contexto

O cliente usava npm, e a D34 estava em aberto na #159: registrar o npm como desvio
do padrão ou trocá-lo. O dono decidiu usar o Bun, inclusive no CI e no build da release.

## Decisão

- O Bun é o gerenciador de pacotes e o executor dos scripts de `apps/client`.
- Vite, Vitest, ESLint e Playwright continuam, em Node 22. O `bun test` não é usado.
- A versão exata fica só em `packageManager` do
  [`package.json`](../../apps/client/package.json). O CI a lê pelo `setup-bun`, fixado por SHA.
- O `bun.lock` foi migrado do `package-lock.json` com as mesmas versões e hashes de integridade.
- O CI instala com `bun ci`, que falha se o lockfile divergir do manifesto.
- `trustedDependencies` é uma lista vazia: nenhum pacote executa script de instalação. Sem o
  campo, o Bun liberaria a lista padrão dele.
- `security-dependencies-front` usa `bun audit --audit-level=high`, com o mesmo escopo de antes.

## Alternativas consideradas

- **Manter o npm.** Não exigiria migração, mas seria um desvio permanente do padrão.
- **Bun também como runtime e runner de testes.** Trocaria o Vitest e o ambiente
  das ferramentas sem necessidade para a D34.

## Consequências

- O Dependabot abre PRs de versão para `bun`, mas não de segurança, e o
  `bun.lock` não consta entre os arquivos do grafo de dependências, origem dos alertas. Hoje nada
  se perde, porque ambos estavam desligados. Os [checks](../ci-security.md#dependabot-e-ativação-no-github)
  cobrem cada PR e deploy, mas uma CVE divulgada entre eles só aparece ao rodar `bun audit`.
- O Dependabot usa a versão de Bun da imagem dele, não a nossa, e pode regravar metadados do
  `bun.lock`. Num teste com a 1.4.2, ele removeu `trustedDependencies` do lockfile; o `bun ci` seguiu
  aceitando o arquivo, e vale a lista do `package.json`.
- O `bun.lock` não guarda a versão da aplicação. O release-please atualiza só o
  `package.json` e o POM, e o build da release confere os dois. Isso atualiza a menção a
  "dois manifests npm" do [ADR 016](016-release-por-tag.md).
- O Bun organiza o `node_modules` de outro jeito. Na migração, o bundle teve os mesmos módulos,
  com quatro arquivos do `d3-array` repetidos (cerca de 1 KB).
- Quem desenvolve precisa instalar o Bun, além do Node 22.
