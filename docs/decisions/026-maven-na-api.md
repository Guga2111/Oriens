# ADR 026 · Maven na API

- **Status:** aceito (decisão do dono, 2026-12-26)
- **Substitui:** — | **Substituído por:** —
- **Data:** 2026-12-26
- **Tarefa:** [Oriens #159](https://oriens.luisgosampaio.com/tasks?task=159)
- **Decisão do padrão:** D35
- **Decisores:** dono do produto (desvio da D35)

## Contexto

A #159 lista o Maven da API como desvio da D35 do padrão SaaS, à espera de decisão.
Ela não descreve o que a D35 pede, e este registro também não.

A API já depende do Maven nestes pontos:

- O [`pom.xml`](../../apps/api/pom.xml) herda do `spring-boot-starter-parent` e define as
  dependências, o Lombok na compilação e o perfil `security-audit`, com o OWASP Dependency-Check.
- O Maven Wrapper (`mvnw`) fixa a versão do Maven.
- No CI, o wrapper roda os testes, a auditoria de dependências e a compilação para o CodeQL.
  O [Dockerfile](../../apps/api/Dockerfile) gera com ele o JAR da imagem.
- Os jobs restauram um [cache próprio do Maven](../guides/maven-cache.md), criado porque o
  Maven Central recusa parte das requisições dos runners.
- O release-please grava a versão no POM, e o build da release a confere.

## Decisão

A API continua com Maven, pelo wrapper versionado.

## Alternativas consideradas

- **Trocar a ferramenta de build.** Exigiria reescrever o `pom.xml`, o wrapper, o Dockerfile,
  o cache, os comandos do CI, do Makefile, do pre-commit e de `scripts/postgres-tests.sh`,
  a auditoria de dependências, a entrada do Dependabot e a versão da release.

## Consequências

- O desvio da D35 é permanente até um novo ADR.
- Dependências, plugins e perfis novos da API entram no `pom.xml`.
