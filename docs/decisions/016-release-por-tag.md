# ADR 016 · Release por tag e deploy pelo digest

- **Status** — aceito no R2. A emenda de proveniência no R3 tem parecer técnico de Vesemir e aguarda aprovação de workflows pelo CEO.
- **Data** — 03/12/2026.
- **Tarefa** — [Oriens #177](https://oriens.luisgosampaio.com/tasks?task=177).
- **Decisores** — CEO (aceite), Vesemir (desenho técnico), Dijkstra (coordenação).
- **Substituição** — a partir do R3, substitui o transporte de deploy do [ADR 007](007-deploy.md).
  A topologia com Nginx, API no Compose e PostgreSQL externo segue vigente.

## Decisão

A branch padrão é a main. Depois da proteção da [tarefa #56](https://oriens.luisgosampaio.com/tasks?task=56),
um PR com os checks obrigatórios verdes e revisão independente pode entrar por squash.
O CEO aprova mudanças em workflows, o PR de cada release e cada deploy em produção.
A dev está congelada e será arquivada somente no R5, após o primeiro deploy por tag.

O [workflow Release](../../.github/workflows/release.yml) usa um GitHub App restrito ao
repositório para que o PR de release dispare os checks. O release-please inicia em
v1.0.0 e mantém a versão do POM e dos dois manifests npm junto ao changelog.
O merge do PR de release cria a tag e a GitHub Release.

O [workflow de build](../../.github/workflows/release-build.yml) monta a imagem
da API uma vez para linux/amd64. O Trivy varre pelo digest o manifesto do tar OCI
exportado. A cópia para o GHCR preserva o mesmo digest e a leitura do manifesto remoto
confirma o hash. Achados de vulnerabilidade altos/críticos com correção e achados de
segredos no sistema de arquivos ou na configuração bloqueiam a publicação. O workflow
também extrai o JAR da imagem verificada e varre seus recursos e arquivos internos
com Trivy. A prova em CI usa dados sintéticos em um recurso e em um JAR aninhado.
Segredos de runtime entram apenas na VPS. Iorweth revisa mudanças no Dockerfile e na varredura.
Se houver vazamento, primeiro rotacione o segredo, depois remova a versão.

A SPA segue como arquivo estático servido pelo Nginx. Os dois anexos da SPA
são o tar.gz e o arquivo .sha256.

### Emenda do R3 — origem dos artefatos

O build transfere o OCI e os anexos verificados dentro do mesmo run. Só o
[job de publicação](../../.github/workflows/release-artifacts.yml) tem permissão de
assinatura. A tag, o checkout do build e o SHA do evento de push na `main`
precisam coincidir. O job atesta um manifesto com tag, SHA, referência OCI por
digest e SHA-256 da SPA e o anexa à Release. Repetições aceitam o mesmo par.

O deploy verifica a atestação dos bytes do manifesto para o repositório,
workflow assinante e SHA da tag na `main` antes de usar os digests. Releases sem
prova válida ficam inelegíveis. A seção **Artefatos verificados** nas notas é
informativa. O Trivy aplica a D51 ao digest autenticado antes da aprovação
em `production`, além dos checks habituais da `main`. Após o aceite, o deploy
reconfere o SHA da tag e os bytes da SPA. Reversões por tag passam pelo mesmo gate.

## Divergência da D22 e alternativa

A D22 prevê GHCR privado com credencial na VPS. A opção aprovada é GHCR público para
a API, com pull anônimo por digest. Isso evita manter um PAT clássico na VPS e preserva
a promoção do mesmo artefato. O código da imagem e as dependências vêm do repositório
público e de bases identificadas por digest. O primeiro publish cria o pacote privado.
O CEO decide quando alterar a visibilidade após o scan limpo. A mudança para público
é irreversível. A alternativa de reversão é um novo pacote privado com credencial de
leitura e migração dos consumidores.

## Ordem de adoção

- R2 — gerar os artefatos e registrar os digests. O deploy em produção ainda segue o
  [guia vigente](../guides/deploy.md).
- R3 — validar a tag vX.Y.Z, conferir o ator, exigir aprovação em production e fazer
  pull da API e verificação da SPA por digest. Verificar pull anônimo em host limpo.
- R4 — ensaiar a reversão com a tag anterior antes de remover o caminho antigo.
- R5 — arquivar a dev e retirá-la mediante aprovação.

## Configuração e operação do R2

O [workflow Release](../../.github/workflows/release.yml) é independente do deploy.
Antes de ativá-lo, o CEO instala um GitHub App somente em `Guga2111/Oriens` com
Contents e Pull requests em Read and write. Em Settings → Secrets and variables →
Actions → Secrets, cadastre `RELEASE_PLEASE_APP_ID` e `RELEASE_PLEASE_APP_PRIVATE_KEY`
como segredos do repositório. Em Actions → Variables, confirme
`VITE_PUBLIC_GOOGLE_MAPS_API_KEY` no escopo do repositório se o build de produção
usa Google Maps. O job de release lê essa chave pública fora de production.

O PR de release precisa dos checks e da revisão independente. O build do PR não
usa o App e não publica. O merge aprovado gera a release, e a publicação dos
artefatos exige um scan Trivy limpo. Antes de promover, verifique a prova atestada,
os dois anexos da SPA e o manifesto da imagem por digest.

Uma Release já criada pelo App pode ser retomada pelo run do commit que mudou
a versão, desde que o SHA do evento coincida com a tag. Se o pacote verificado já
existir, use **Re-run failed jobs** no mesmo run para reaproveitá-lo enquanto
estiver retido. O workflow aceita anexos existentes só com hashes idênticos.
Para reavaliar a imagem antes de um novo deploy, use outro despacho na `main`.
