# Telas da Saúde

O contexto Saúde fica em `/health`. O protótipo aprovado está em
[`docs/plans/prototypes/saude`](../plans/prototypes/saude) e as capturas da
entrega em [`docs/screenshots/health`](../screenshots/health).

## Ligar o contexto

Uma variável do Vite liga o contexto inteiro, menu e rotas. Ela vale no build e
no servidor de desenvolvimento, e só o valor `true` liga.

```sh
VITE_HEALTH_ENABLED=true bun run dev
```

Para manter ligada na sua máquina, use `apps/client/.env.local`, que fica fora
do Git. Sem a variável, a Saúde não aparece no menu e `/health` responde como
qualquer endereço que não existe. A API responde `/api/v1/health/**` nos dois
casos: a variável esconde a tela, não protege dado.

A produção continua desligada, porque o build de deploy não define a variável.

| Onde | Como fica ligada |
|---|---|
| Testes unitários | `vi.mock('@/lib/features', () => ({ HEALTH_ENABLED: true }))` no arquivo do teste |
| Regressão visual e axe | `routeHealth`, de [`health-fixtures.ts`](../../apps/client/e2e/visual/health-fixtures.ts) |
| E2E | [`scripts/e2e.sh`](../../scripts/e2e.sh) compila a SPA com a variável |

## Onde ficam as abas

Resumo, Treinos, Dieta e Evolução. Uma aba nova entra em quatro lugares, no mesmo PR: a rota em
[`App.tsx`](../../apps/client/src/App.tsx), atrás de `HEALTH_ENABLED`, com o nome dela em `sectionNames`, no cabeçalho; o item
do menu em [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts); o endereço em `HEALTH_TABS`, de
[`lib/health.ts`](../../apps/client/src/lib/health.ts); e o passo do tour em
[`HealthTour.tsx`](../../apps/client/src/components/health/HealthTour.tsx), que abre a aba de cada passo e sempre termina no Resumo.

## Regras das telas

- O Resumo faz uma consulta, `GET /health/summary`. O menu lateral faz outra, do treino em andamento. O dia de hoje é o `date` da resposta, nunca o do navegador.
- Valor `null` é “sem registro”. Não vira zero, e uma soma com alimento que não informa um nutriente avisa que é parcial.
- Plano, tendência e médias vêm da API. O plano e a pesagem têm rotas de prévia, então a tela não repete a fórmula.
- Peso, medidas e refeições vão no corpo do pedido. Não entram em URL, `localStorage`, console ou telemetria. O navegador
  guarda só `oriens.health.tour.v1`, que diz se o tour já foi fechado.
- Passar da meta usa `now`, sem `destructive` nem texto que culpa.
- As consultas da Saúde têm a chave `healthKey(userId, …)`, e toda escrita invalida a família inteira. A exceção são as
  séries do treino ao vivo, que só atualizam a sessão; sair dele atualiza o Resumo.
- Um formulário que bate com outra mudança relê o registro e manda só o que a pessoa tocou nele, inclusive as fotos. O resto
  segue a API, também na tela.

O tour é o [`GuidedTour`](../../apps/client/src/components/common/GuidedTour.tsx), o mesmo de Hábitos. Cada passo aponta
um elemento com `data-tour`, e [`lib/tour.ts`](../../apps/client/src/lib/tour.ts) guarda uma chave por tela.

## Treino ao vivo

A tela `/health/workouts/live/:id` fica fora do menu do app. Aberto, o treino é a sessão; encerrado, é o resultado.

- **Séries.** [`set-saver.ts`](../../apps/client/src/lib/set-saver.ts) manda a série inteira com a versão dela, um pedido por
  vez para cada série, e a última edição vale. O que falhou fica na tela com “Tentar de novo” e volta a ser enviado quando a
  conexão volta, mesmo fora da tela do treino. Um 409 mostra os dois valores, e a pessoa escolhe.
- **Só em memória.** A fila, o exercício aberto e o descanso ficam em
  [`live-session.ts`](../../apps/client/src/lib/live-session.ts) e acabam ao trocar de conta. Nada vai para o navegador; com
  algo por salvar, ele pergunta antes de fechar a página.
- **Encerrar** espera todas as séries. Se uma não foi salva, o treino continua aberto e a tela diz qual é.
- **Corrigir depois de encerrar.** Os números do resultado são os da API. A correção não salva ou em conflito fica avisada no
  alto da tela, com o caminho até a série. “Voltar ao Resumo” salva antes de sair ou pergunta; sair pelo navegador avisa na
  tela seguinte. Corrigir ou remover atualiza a Saúde inteira.
- **Descanso** conta pelo instante em que termina. O toque que marca a série o inicia sem esperar a rede, e uma página
  recarregada não inventa outro.
- **Recordes** vêm do `record` da resposta. `WEIGHT` comemora, `ESTIMATED_ONE_REP_MAX` é um aviso curto, e `FIRST` ou exercício
  sem `bestBefore` não dizem nada. Cada série comemora uma vez.
- **Um treino por vez.** Com outro em andamento, [`useStartWorkout`](../../apps/client/src/hooks/useStartWorkout.ts) pergunta
  e só então troca, em um pedido. O treino livre vazio dá lugar sem perguntar e, ao sair dele, não fica no histórico.

## Dieta

A tela `/health/nutrition` abre hoje; outro dia vai em `?date=`. Um dia que ainda não chegou só troca de cardápio, e uma data
impossível mostra como voltar para hoje.

- **Gravação.** Toda mudança do dia passa pela fila de [`diet-writer.ts`](../../apps/client/src/lib/diet-writer.ts), um
  pedido por vez em cada dia, com a versão que a resposta anterior deixou: a da refeição para o check e os itens, a do dia
  para trocar o cardápio. A tela responde antes da rede.
- **O que falhou** sai do total e fica avisado, com a refeição, até a pessoa repetir ou descartar. A fila fica só em memória e
  vale fora da tela: a conexão que volta repete sozinha, e fechar a página pergunta antes. Um 409 mostra o dia como está e só
  grava por cima se a pessoa pedir.
- **A última escolha vale.** Se a pessoa muda de ideia com a mudança anterior a caminho e esta falha, ela sai da fila sem aviso e
  nunca é enviada depois. A nova relê o dia antes de ir. Se a anterior bateu em um 409, é a nova que pede a confirmação.
- **Resposta perdida.** Antes de repetir, a fila relê o dia e vê se a mudança já chegou. Item e água repetem a mesma
  `Idempotency-Key`.
- **Leitura antiga** não desfaz uma gravação: a versão do dia só cresce, e o cache fica com a maior.
- **Contas.** A prévia de [`lib/diet.ts`](../../apps/client/src/lib/diet.ts) parte sempre da base do alimento, em decimal
  exato e com meio para cima, como a API. As calorias só são arredondadas para inteiro ao mostrar. Nutriente que a fonte não informa fica “—”, e a soma avisa que é parcial.
- **Porções.** O item do dia e do cardápio é uma cópia: muda a quantidade na porção que tem, e outra porção entra por
  “Trocar”. Na refeição salva a porção pode mudar, e a quantidade volta à usual da nova. Se a porção salva não existe mais, a tela pede outra, sem escolher sozinha, e mantém a quantidade.
- **Busca.** Ao digitar, só o que está no Oriens. O Open Food Facts entra na pausa ou no Enter, e o aviso de resultado
  parcial fica discreto. O termo não vai para o endereço da página.
- **Crédito.** Toda lista com dado de fonte mostra [`FoodCredits`](../../apps/client/src/components/health/diet/FoodCredits.tsx)
  com o `attributions` da resposta, e a origem aparece em cada item.
- **Foto da refeição.** Vai depois da refeição salva. Se ela falha, a refeição fica, e repetir só envia a foto. A remoção
  vale só para a foto que a pessoa viu: [`photo-change.ts`](../../apps/client/src/lib/photo-change.ts) decide isso aqui e no
  exercício próprio.

## Evolução

A tela `/health/evolution` lê `GET /health/evolution` e `GET /health/weights`. Só o período vai no endereço, em `?period=`.

- **Períodos.** Contam até o `date` da API e incluem os dois extremos. Um ano tem 365 ou 366 dias, o limite da rota. Cada período
  tem a sua resposta: ao trocar, a tela carrega em vez de mostrar os números do anterior.
- **Três faixas.** Peso, calorias e volume usam as mesmas datas, cada um com a sua escala, e um dia em foco nas três. O gráfico é um
  `slider`: as setas, Home e End mudam o dia, e o texto dele diz os valores. A linha da meta usa o `goalKcal` de cada dia.
- **Ausência.** Dia sem registro interrompe a linha de calorias, e dia isolado vira ponto. Zero só aparece se foi registrado. Hoje
  ainda está em andamento, então a faixa diz quanto resta, e a média deixa o dia de fora.
- **Síntese.** [`lib/evolution.ts`](../../apps/client/src/lib/evolution.ts) monta o texto por regras, com um teste por regra. Ela
  não aponta causa nem projeta. Com menos da metade dos dias registrados, diz que são poucos registros.
- **Exercícios.** O recorde casa com o exercício por `source` e `id`, porque o nome pode mudar ou se repetir. Sem carga não há
  1RM. No exercício feito ora com carga, ora sem, o treino sem carga só entra na tabela. Se nunca teve carga, o gráfico mostra as
  repetições.
- **Séries por músculo** são o `equivalentSets` da API: a série direta vale 1, e a que só ajuda vale meia.
- **Mapa de 52 semanas.** Lê o ano à parte, e no celular só quando a aba Ritmo abre. O tom é o volume do dia em quartos do dia de
  maior volume. Treino sem carga fica no primeiro tom. As médias por semana contam desde o primeiro treino, e a tela diz a data.
- **Corrigir pesagem** manda o que a pessoa tocou, com a versão que a API tem agora. Em um 409 o que foi digitado fica.
- **Editar metas** reabre os primeiros passos preenchidos e mostra o plano antes de salvar. Não registra pesagem. Vale a última escolha
  de calorias: as salvas à mão, as digitadas agora ou a sugestão. Uma pesagem nova não muda as metas.
- **Virada do dia.** Um diálogo aberto fica como está, e a pesagem é gravada na data que ele mostra.

## Mídia dos exercícios

- Toda demonstração do catálogo mostra o crédito de `attribution`, com os links da obra e da licença (CC BY 4.0). Use
  `MediaCredit`, de [`ExerciseMedia.tsx`](../../apps/client/src/components/health/library/ExerciseMedia.tsx).
- O fundo branco da arte fica como veio; no tema escuro, só o brilho baixa por CSS.
- O link da foto da pessoa vale 5 minutos, também o da refeição. A tela o lê de novo antes disso ou quando a imagem falha.
- A foto é reduzida a 800 px no navegador antes do envio, o que também tira a localização gravada pela câmera.
- As fotos de exercício do protótipo não têm licença: não entram no app nem em capturas.

## Boneco anatômico

Os contornos de [`body-front.ts`](../../apps/client/src/components/health/body/body-front.ts) e
[`body-back.ts`](../../apps/client/src/components/health/body/body-back.ts) são de terceiros.

| Item | Valor |
|---|---|
| Fonte | [react-native-body-highlighter](https://github.com/HichamELBSI/react-native-body-highlighter) 3.2.0, commit `15df9e2dbc621450001960bed5a30e6a75357faa` |
| Licença | MIT, Copyright (c) 2022 ELABBASSI Hicham |
| Conferida em | 31/12/2026, no pacote publicado no npm: os 89 contornos da frente e os 70 das costas são iguais |
| Mudanças | sem as cores da fonte; cada região foi ligada a um dos 10 grupos da Saúde |

O [aviso da licença](../../apps/client/src/components/health/body/LICENSE) fica ao lado do código e um comentário o
repete no JavaScript publicado. Mantenha os dois ao editar ou mover os arquivos.
