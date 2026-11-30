# Estatísticas — implementação e evidências

Esta é a validação original da reformulação. A evolução posterior de sequência
com chama vermelha e suas novas provas está em [streak](../streak/README.md).

Validado em 15/11/2026. O [desenho aprovado](../../plans/2026-11-15-statistics-design.md)
contém o diagnóstico, as alternativas e a tabela completa de definições das métricas.

## Resultado

Calendário anual navegável com intensidade auditável, decomposição por tarefa/hábito,
seleção acessível e registros do dia. Planejamento compara a mesma população prevista
com sua conclusão e separa pendências atuais por projeto. Hábitos são um domínio
implementado: cadastro, frequência por dia da semana, vigência, execução/desmarcação,
pausa, edição prospectiva e arquivamento. Financeiro agrega todo o intervalo no servidor,
com receitas/despesas comparadas, resultado, categorias e lançamentos paginados.

| Métrica | Definição operacional |
|---|---|
| Realizações por dia | Tarefas atualmente concluídas por `completedAt` + execuções válidas de hábitos; nunca gastos |
| Dias com registros | Dias do intervalo com pelo menos uma realização; cobertura parcial explicitada |
| Conclusão do planejamento | Não canceladas previstas no intervalo e concluídas até seu fim / não canceladas previstas no mesmo intervalo |
| Hábitos | Execuções / ocorrências previstas pela frequência vigente, vigência e pausas; dias não programados ficam fora |
| Atrasadas hoje | Tarefas abertas com prazo anterior a hoje; estoque atual, independente do período histórico |
| Financeiro registrado | Receitas positivas, módulo das despesas negativas e diferença; não é saldo de conta |

Comparação com intervalo anterior de igual duração; hoje em andamento explicitado.
Taxas variam em pontos percentuais; contagens e resultado financeiro, em unidades
absolutas. Denominador inexistente gera indisponibilidade. BRL com centavos exatos,
`BigDecimal` no backend e strings decimais/`BigInt` na agregação do frontend.

## Provas executadas

| Verificação | Resultado |
|---|---|
| `npm test` no frontend | 26 arquivos, **120 testes passaram** |
| `npx tsc --noEmit` | Passou |
| ESLint dos arquivos TypeScript alterados/novos | Passou |
| `VITE_API_BASE_URL=/api npm run build` | Build de produção passou |
| `python3 oriens-api/ops/projects-refactor/test_statistics.py --browser` | Migração, repetição, preflight, rollback e seal passaram em PostgreSQL descartável |
| Suítes Java desse runner | StatisticsPostgresTest: 8/8; WorkApiPostgresTest: 15 passaram, 2 opcionais ignorados |
| Navegador contra API HTTP real e PostgreSQL | [Resultado](live-browser-results.json): consultas em lote, filtros, paginação, hábitos, teclado, toque e três larguras |
| Navegador com falhas/vazio controlados | [Resultado](browser-results.json): falha parcial preserva outros domínios, ausência não vira taxa zero |
| Controles adicionais no build de produção | [Resultado](controls-results.json): faixa personalizada, janela anual independente, consulta de data, foco, tabela e categorias |
| `inspect.mjs --app`, produção | Claro: 0 FAIL/0 WARN; escuro: 0 FAIL/1 WARN |
| `lint.mjs --app` | 0 FAIL; dois avisos de código explicados abaixo |
| `git diff --check` | Passou |

Não foi executada a suíte genérica completa do Maven. Os dois testes Java ignorados
são provas de navegador preexistentes de P5 e labels, habilitadas por variáveis próprias;
a prova de navegador de Estatísticas foi executada. O build conserva avisos sobre
Browserslist antigo, `duration-[120ms]` e chunk grande já presentes no projeto.

Casos cobertos: reconciliação entre totais/séries/evidências; filtros combinados;
população do planejamento; reabertura/reconclusão/exclusão; bordas inclusivas e fuso;
contagens zero e taxa sem denominador; valor de um centavo; totais além de uma página;
acesso/leitura/escrita entre usuários; frequência histórica; pausas; dias não previstos;
idempotência, versão concorrente e rollback; recorrência ancorada no fim do mês;
execução concorrente do gerador; ocorrência excluída que não reaparece; ativação sem
fabricar passado; invalidação de cache e preservação após falha de atualização.

## Capturas e reprodução

Antes: código do commit `58da631` (apenas o desenho havia sido adicionado), compilado
em diretório temporário. Depois: build de produção desta implementação. Os dois usam
a mesma conta e conjunto **sintético**, gerado pelo [servidor de prova](fixture-server.mjs):
190 dias de tarefas, três hábitos, 65 dias de lançamentos e seis categorias; relógio
fixo em 15/11/2026 às 12h de Recife. Os contratos antigos foram adaptados à sua
semântica original. Os valores das telas de prova não foram inseridos no produto.
O teste HTTP real usa outro banco descartável e relógio de 13/11/2026, deliberadamente
distinto das capturas estáveis. Nenhuma captura representa dados pessoais ou produção.

| Tema | Antes | Depois |
|---|---|---|
| Claro | [1440](before/light/desktop-fold.jpg) · [768](before/light/tablet-fold.jpg) · [390](before/light/mobile-fold.jpg) | [1440](after/light/desktop-fold.jpg) · [768](after/light/tablet-fold.jpg) · [390](after/light/mobile-fold.jpg) |
| Escuro | [1440](before/dark/desktop-fold.jpg) · [768](before/dark/tablet-fold.jpg) · [390](before/dark/mobile-fold.jpg) | [1440](after/dark/desktop-fold.jpg) · [768](after/dark/tablet-fold.jpg) · [390](after/dark/mobile-fold.jpg) |

As imagens `*-page-01.jpg` em cada pasta são folhas com a continuação da página;
foram abertas junto com todas as capturas acima. Medições completas:
[claro](after/light/report.json), [escuro](after/dark/report.json),
[antes claro](before/light/report.json), [antes escuro](before/dark/report.json).

Scripts [browser-proof.mjs](browser-proof.mjs) e [controls-proof.mjs](controls-proof.mjs)
recebem a URL do servidor como primeiro argumento. O runner PostgreSQL provisiona
e remove somente seu container exclusivo. Para reproduzir o inspector com o servidor
da fixture em 4217:

```sh
node /Users/luisgosampaio/.agents/skills/design-taste-frontend/scripts/inspect.mjs --app 'http://127.0.0.1:4217/stats?theme=light' --out docs/screenshots/statistics/after/light --allow palette-cream
```

## Continuação

- [Revisão visual e acessibilidade](review.md)
