# Regressão visual da UI

Use o [guia de testes](../conventions/frontend/tests.md) e os
[design system](../conventions/frontend/design-tokens.md) na revisão da entrega #110.
A [skill oriens-playwright](../../.agents/skills/oriens-playwright/SKILL.md)
orienta a inspeção interativa. O teste automatizado compara as baselines
versionadas da landing, do editor de tarefas em Hoje e do quadro de projetos.

## Executar e gerar baselines

Execute na raiz com Docker. A imagem oficial contém o Chromium e as fontes
do sistema. Use Linux amd64 também em máquinas ARM para gerar as mesmas
imagens do runner. A instalação usa o lockfile e fica em um volume temporário.

```sh
docker run --rm --platform linux/amd64 --ipc=host \
  --user "$(id -u):$(id -g)" -e HOME=/tmp \
  --mount "type=bind,source=$PWD/apps/client,target=/client" \
  --tmpfs /client/node_modules:exec,mode=1777 --workdir /client \
  mcr.microsoft.com/playwright:v1.65.0-noble@sha256:9beb546099e11f52d62e505537914870e01a67e0e6b00ae41da4775324e73dbe \
  bash -euc '
    bun=bun-linux-x64-baseline
    version=$(node -p "require(\"./package.json\").packageManager.slice(4)")
    curl -fsSL "https://github.com/oven-sh/bun/releases/download/bun-v$version/$bun.zip" -o /tmp/bun.zip
    python3 -m zipfile -e /tmp/bun.zip /tmp
    chmod +x "/tmp/$bun/bun"
    PATH="/tmp/$bun:$PATH"
    bun ci
    bun run test:visual'
```

A imagem não traz o Bun, por isso o comando baixa a versão fixada em `packageManager`.

A suíte visual inclui os [fluxos de entrada e edição](../../apps/client/e2e/visual/surfaces.spec.ts)
o [quadro de projetos](../../apps/client/e2e/visual/project-board.spec.ts) e a
[Minha lista do Lazer](../../apps/client/e2e/visual/entertainment-library.spec.ts), a
[página do item](../../apps/client/e2e/visual/entertainment-item.spec.ts), o
[Buscar](../../apps/client/e2e/visual/entertainment-search.spec.ts), com o painel e os estados de Descobrir, e o
[Resumo](../../apps/client/e2e/visual/entertainment-summary.spec.ts), o diálogo
[Escolher o que consumir](../../apps/client/e2e/visual/entertainment-pick.spec.ts) e
[Lançamentos](../../apps/client/e2e/visual/entertainment-releases.spec.ts), o
[Histórico](../../apps/client/e2e/visual/entertainment-history.spec.ts) e as
[Coleções](../../apps/client/e2e/visual/entertainment-collections.spec.ts), com os itens do protótipo. A
[Saúde](../../apps/client/e2e/visual/health-summary.spec.ts) cobre Resumo, pesagem, primeiros passos e tour, e o spec de
[Treinos](../../apps/client/e2e/visual/health-workouts.spec.ts) cobre fichas, biblioteca e treino ao vivo, com
[imagens do catálogo](../../apps/client/e2e/visual/fixtures/exercise-media/README.md) sob CC BY 4.0. O da
[Dieta](../../apps/client/e2e/visual/health-diet.spec.ts) cobre o dia, Adicionar, cardápios e refeição salva, e o da
[Evolução](../../apps/client/e2e/visual/health-evolution.spec.ts) cobre a tela, o ano, os estados e os diálogos. Para esperar um
erro que só aparece depois das novas tentativas, use `skipTimersUntil`, que adianta o relógio da página. O spec do
[tema Sistema](../../apps/client/e2e/visual/system-theme.spec.ts) não compara imagem: confere a cor desde o primeiro
quadro da carga e a troca do aparelho. O das [áreas](../../apps/client/e2e/visual/area-menu.spec.ts) confere cor, teclado
e troca de área no menu do celular e no trilho do desktop. A suíte roda em desktop
1440×900 e mobile 390×844, com tema claro e escuro, DPR 1, locale pt-BR,
relógio fixo e movimento reduzido. As rotas de API usam respostas sintéticas
no browser. As demais origens são bloqueadas, com a fonte Inter servida por
[fixture local](../../apps/client/e2e/visual/fixtures.ts). O arquivo Inter Latin
vem do [Google Fonts](https://fonts.gstatic.com/s/inter/v20/UcCo3FwrK3iLTcviYwY.woff2)
e tem [licença OFL](../../apps/client/e2e/visual/fixtures/OFL-Inter). A suíte exige
a fonte carregada e usa os assets reais do checkout. A suíte funcional usa a
API de teste conforme o [setup](setup.md#cliente).

## Revisar uma divergência

1. Abra o relatório HTML em `apps/client/playwright-report/` e compare
   `expected`, `actual` e `diff` em `apps/client/test-results/visual/`. No
   GitHub baixe o artefato com o nome da parte que falhou, como `playwright-visual-2`.
2. Identifique a causa na camada que mudou. Verifique token, tema, viewport e
   estado comparando com o guia de frontend. Se o desvio for inesperado, corrija
   a origem e execute a suíte novamente.
3. Para uma mudança visual esperada, acrescente
   `--update-snapshots=all` à chamada de `bun run test:visual` dentro do
   comando Docker. Use `--grep` ou `--project` para limitar
   o escopo quando fizer sentido. Revise os PNGs alterados nas
   pastas `*-snapshots/` em `apps/client/e2e/visual/` e inclua-os com a mudança.
4. Execute a comparação normal em dois processos independentes. Para aferir o
   detector, altere temporariamente uma classe visual visível em uma cópia
   descartável, execute contra a baseline e confirme que o diff foi produzido.
5. Ao atualizar Playwright, alinhe a imagem no workflow e neste guia à versão
   do lockfile, revise a renderização e volte a validar a estabilidade.

## CI e proteção de branches

O [workflow visual](../../.github/workflows/visual.yml) roda em todo PR para
a `main`, inclusive documentação. Ele divide a suíte visual com `--shard` nos jobs
`visual-1` a `visual-4` e roda ao mesmo tempo, no job `a11y`, a
[verificação de acessibilidade](../conventions/frontend/tests.md#verificação-automática-de-acessibilidade),
que usa as mesmas fixtures e não gera imagem. Cada parte que falha publica o
próprio relatório, em `playwright-<parte>`, sem parar as outras. O job
`test-visual` resume o resultado: só passa se todas as partes passarem, e falha
também quando uma é cancelada ou pulada.

O Playwright divide por arquivo e tema, na ordem da suíte, então um spec novo entra
em uma parte sozinho. Para repetir uma parte, use `bun run test:visual --shard=2/4`
no comando Docker. Para mudar o número de partes, troque o total em todas as linhas
`--shard` do workflow e confira com `--list` que a soma é a da suíte inteira. O job
`a11y` leva de 4 a 7 minutos, então mais partes visuais não encurtam o total.

A
#56 deve confirmar o nome exibido, a estabilidade nas execuções remotas e o
bloqueio de merge antes de dar o aceite da proteção. O deploy segue o workflow
reutilizado de checks descrito no [guia de deploy](deploy.md).
