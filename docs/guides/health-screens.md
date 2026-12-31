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

## Entregar uma aba

Só existem o Resumo e a pesagem. Uma aba nova entra em quatro lugares, no mesmo PR:

1. a rota em [`App.tsx`](../../apps/client/src/App.tsx), atrás de `HEALTH_ENABLED`, e o nome dela em `sectionNames`, no cabeçalho;
2. o item do menu em [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts);
3. o endereço em `HEALTH_TABS`, de [`lib/health.ts`](../../apps/client/src/lib/health.ts). Enquanto ele é `null`,
   nenhum botão do Resumo leva à aba: Iniciar, Continuar, Repetir, o diário e a evolução aparecem sozinhos quando ele existe;
4. o passo do tour em [`HealthSummaryPage.tsx`](../../apps/client/src/pages/HealthSummaryPage.tsx).

## Regras das telas

- O Resumo faz uma consulta, `GET /health/summary`. O dia de hoje é o `date` da resposta, nunca o do navegador.
- Valor `null` é “sem registro”. Não vira zero, e uma soma com alimento que não informa um nutriente avisa que é parcial.
- Plano, tendência e médias vêm da API. O plano e a pesagem têm rotas de prévia, então a tela não repete a fórmula.
- Peso, medidas e refeições vão no corpo do pedido. Não entram em URL, `localStorage`, console ou telemetria. O navegador
  guarda só `oriens.health.tour.v1`, que diz se o tour já foi fechado.
- Passar da meta usa `now`, sem `destructive` nem texto que culpa.
- As consultas da Saúde têm a chave `healthKey(userId, …)`, e toda escrita invalida a família inteira.

O tour é o [`GuidedTour`](../../apps/client/src/components/common/GuidedTour.tsx), o mesmo de Hábitos. Cada passo aponta
um elemento com `data-tour`, e [`lib/tour.ts`](../../apps/client/src/lib/tour.ts) guarda uma chave por tela.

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
