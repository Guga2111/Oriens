Parte de [Estatísticas — implementação e evidências](README.md).

## Revisão visual e acessibilidade

Direção `achromatic-ledger`, seed **1359349889**, sem redraw; preservados Inter e
tokens creme/vinho/amarelo. A identidade existente prevalece sobre a neutralidade
da direção. O elemento principal é a distribuição anual da atividade. Sem imagens
decorativas, novas bibliotecas, gradientes ou animações de entrada.

Correções das rodadas: largura intrínseca/centralização do shell corrigidas com
largura explícita e rolagem interna; contraste e tamanho das legendas melhorados;
cabeçalhos alinhados com `gap`, evitando margem vertical em composição horizontal;
planejamento anterior passou a mostrar sua população e acesso aos registros;
rótulo final do eixo financeiro ganhou margem; lookup de data devolve foco à célula.

ROUND 3 — leitura final das capturas

- Seen in one second: período, dias com registros e distribuição anual.
- Idea: partir da constância e aprofundar cada domínio com evidência.
- Live thing: calendário selecionável e execução de hábitos persistida na API.
- Layout words: resumo em linha / calendário amplo / planejamento e matriz / barras financeiras e ranking.
- Scores (julgamento, não teste): design 8 · usability 8 · creativity 7 · content 8 → **7,8**.
- Caps: nenhum FAIL; regras de fotografia/movimento de páginas públicas não se aplicam a app screens.
- Três limites visíveis restantes: heatmap ocupa grande parte da primeira dobra móvel;
  matriz exige rolagem horizontal; financeiro fica abaixo da primeira dobra desktop.
  São consequências da janela anual, alvos táteis e separação por domínio; não há
  estouro horizontal da página, controle fictício ou dado cortado sem alternativa textual.

Respostas à crítica de app screens: (1) o resumo e o calendário respondem constância;
(2) bordas compartilhadas e painéis com altura natural; (3) cor aplicada aos dados,
estado e ações, preservando a marca; (4) 30/40 = 75%, contra 30/30 = 100% resulta
−25 pp; hábitos 24+9+3 = 36 e 30+12+5 = 47, 76,6%; receitas 7.410,00 menos despesas
3.829,85 = 3.580,15; categorias expandidas e registros reconciliam; (5) zero, lacuna
e indisponibilidade têm estados distintos; (6) legenda corresponde aos tokens,
receitas/despesas têm nomes e tabela; (7) navegação recolhe e painéis empilham no celular.

Teclado (setas/Enter/Espaço/Escape), foco visível/devolvido e toque foram exercitados
no navegador. Os gráficos têm tabelas e a grade tem nomes com data completa,
decomposição e cobertura. O inspector não apontou falha de contraste; isso não
substitui auditoria formal WCAG nem teste com leitor de tela, que não foi executado.

Exceções explícitas: `palette-cream` mantém a marca. O aviso `colour-sprawl` no
escuro móvel mede 26% de cor, proveniente de células de dados de 44px, não decoração.
Os dois avisos do lint são `01` usado como dia do mês e travessão usado para dado
ausente; não são numeração decorativa ou frase de marketing.

## Referências e limites de dados

[shadcn.io](https://www.shadcn.io/) foi consultado separadamente de shadcn/ui.
[Heatmap solicitado](https://www.shadcn.io/charts/heatmap-default) não abriu diretamente;
o índice aponta [exemplo](https://www.shadcn.io/examples/heatmap-default).
[Heatmap](https://www.shadcn.io/charts/heatmap) e
[galeria](https://www.shadcn.io/heatmap-chart-examples) orientaram semanas, meses,
legenda e navegação; a implementação pequena usa os primitives locais, sem TanStack Charts.
[Barras comparativas](https://www.shadcn.io/charts/recharts/bar-multiple), verificadas
também no [índice atual](https://www.shadcn.io/charts/bar-multiple), orientaram séries
lado a lado. [Barras horizontais](https://www.shadcn.io/charts/recharts/bar-horizontal)
orientaram ranking, acrescido de valores impressos e acesso à evidência.
[Date picker](https://www.shadcn.io/ui/radix/date-picker) orientou seleção de faixa;
apesar do caminho, a referência atual usa Ark, então foi composta com Calendar e
Popover locais, conforme [DayPicker v8](https://daypicker.dev/v8/using-daypicker/selection-modes).

Não foi copiado código externo do shadcn.io, cujo acesso e licença não se confundem
com o [MIT do shadcn/ui](https://github.com/shadcn-ui/ui/blob/main/LICENSE.md).
Preservados React 18, Recharts 2.15.4, Tailwind 3 e dependências existentes.

Histórico de tarefas continua recontável: reabrir/excluir retira conclusões e reagendar
altera o planejamento anterior. Não existem snapshots antigos para recuperar. Hábitos
têm histórico somente desde cadastro; ausência anterior ao marco de cobertura não
significa zero. Financeiro representa lançamentos registrados, sem confirmação de
pagamento ou saldo inicial. Recorrência não preenche lacunas anteriores à ativação.

**A migração não foi aplicada a bancos existentes.** Antes de executar este código em
um ambiente com dados, seguir o [runbook](../../../ops/projects-refactor/STATISTICS.md)
com alvo explícito, backup e preflight. Não houve deploy nesta entrega.
