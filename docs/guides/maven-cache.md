# Cache do Maven no CI

O Maven Central limita requisições por IP e responde 429 aos runners do GitHub. Por isso os jobs
restauram um `~/.m2` pronto, com o Maven do wrapper, os plugins e as dependências.

## Como funciona

- O workflow [Maven cache](../../.github/workflows/maven-cache.yml) é o único que grava. Ele roda em todo
  push na `main` e sai em segundos quando a chave já existe. Quando não existe, parte de um `~/.m2` vazio e
  tenta até três vezes, com espera, se o Central recusar.
- A [action local](../../.github/actions/maven-cache/action.yml) só restaura. Ela atende `test-api`,
  `test-postgres`, `security-dependencies-api`, `security-image-api`, `security-codeql (java-kotlin)`,
  o E2E e o build da release.
- A chave é o hash do `pom.xml` sem a linha `x-release-please-version`, das propriedades do wrapper e do
  workflow que grava. Um PR de release usa o mesmo cache da `main`.
- Sem a chave exata, o job restaura o cache mais recente e baixa só a diferença. Um PR que muda
  dependências grava uma cópia própria, usada nas execuções seguintes dele.
- O [Dockerfile](../../apps/api/Dockerfile) recebe o `~/.m2` por `--build-context m2=…`. O conteúdo entra em
  um cache de build e não vira camada da imagem. Sem o argumento, `docker build` funciona como antes e
  o builder local reaproveita os downloads entre builds.

A versão do Maven fica só em `apps/api/.mvn/wrapper/maven-wrapper.properties`.

## Isolamento e integridade

- O GitHub separa os caches por ref. O que um PR grava fica em `refs/pull/N/merge` e não pode ser lido
  pela `main`. O build da release roda na `main`, então só lê o que um run da `main` gravou.
  [Regras de acesso](https://docs.github.com/en/actions/reference/workflows-and-actions/dependency-caching#restrictions-for-accessing-a-cache)
- O job que grava tem `contents: read` e nenhum secret. Ele executa os plugins do Maven e um teste do
  commit da `main`, código que já passou por PR.
- O Maven confere o checksum publicado pelo Central ao baixar. O conteúdo restaurado **não** é conferido
  de novo: o GitHub não assina caches. Quem executar código em um run da `main` pode gravar um cache que a
  release leria. Suspeita disso: apague os caches `maven-home-` e refaça a release.
- A atestação continua cobrindo o manifesto com tag, SHA, digest da imagem e hash da SPA. Ela não lista
  dependências nem a origem delas, antes ou depois do cache. O Trivy varre a imagem final do mesmo modo.

## Quando ainda há download

- **Cache frio:** o GitHub apaga caches sem uso por 7 dias ou acima do limite do repositório. Os jobs
  voltam a baixar do Central até o próximo push na `main`. Para repor antes, rode **Actions → Maven cache →
  Run workflow** na `main`.
- **Dependência nova:** a primeira execução do PR baixa a diferença.
- **Outros serviços:** a base NVD, as imagens Docker, o `apt` e o npm não usam este cache.

Ao criar um job que use um plugin ou perfil novo do Maven, inclua-o no comando do workflow Maven cache.
