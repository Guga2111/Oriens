Parte de [Projetos — evidências visuais P3](README.md).

## Medidas, exceções e comparação

Gate final: **14 relatórios, 42 combinações de viewport, 0 FAIL e 21 WARN agrupados**, com as exceções pontuais descritas abaixo.

O inspetor verifica sete estados nos dois temas em 1440, 768 e 390 px; o QA
acrescenta 360/1024, fuso Pacific/Auckland e reduced-motion. Fonte Inter carregada,
títulos 24 px, sem overflow horizontal de página ou erros JavaScript no roteiro.
Campos e Salvar do editor móvel foram medidos com pelo menos 44 px de altura.
As capturas editor-bottom/settings-bottom mostram o fim dos corpos roláveis.

| Antes | Depois |
| --- | --- |
| Cards com objetivos por índice e percentual genérico | Modo, contagens explícitas e próximo passo vindos do servidor |
| Objetivo sem identidade durável no cliente | ID e versão em cada operação |
| PUT integral de projeto/tarefa | PATCH específico, sem substituir coleções ou reposicionar edição de texto |
| Sem quadro/editor de desenvolvimento | Quadro, objetivos vinculados, configuração e editor compartilhado |
| Controles móveis empurravam tarefas para baixo | Menu do projeto, filtros em Drawer e seletor de coluna |
| Horário/data exigidos no formulário antigo | Planejamento/horário/prazo opcionais e independentes |
| Ícone nativo de data escuro sobre fundo escuro | color-scheme do tema aplicado aos controles nativos |

A paleta Horizonte justifica somente palette-cream, determinada pela SPEC.
Nos três modais, e apenas neles, covered-text/heavy-shadow são dispensados: um
modal real cobre o título da página de fundo e usa a sombra de superfície flutuante
permitida pela skill. O inspetor instalado trata o título inerte e essa sombra
como se fossem conteúdo de página. As capturas confirmam os modais abertos; não
foi medida apenas a página subjacente. Contraste e legibilidade não têm dispensa.

WARNs foram avaliados por região:

- icon-chips: botões neutros reais de menu, calendário e conclusão manual, com
  nome/foco/estado; não são ícones decorativos repetidos em indicadores.
- ragged-row: tarefas de Kanban têm textos/datas diferentes; igualar alturas
  adicionaria vazio. No simples, lista principal e resumo/calendário são regiões
  com papéis distintos e alinhadas pelo topo, não cards de métricas pares.
- tabular: alerta do calendário do simples, cujas datas ocupam células de largura
  fixa. A página usa tabular-nums para suas contagens; não há colunas financeiras.
- heavy-borders: algumas separações herdadas de Horizonte chegam a cerca de
  1,45:1. Mantidas como ressalva de densidade, sem adicionar sombras em repouso.
- panel-void: o card simples pode ficar menor que seu vizinho de desenvolvimento;
  apenas as ações permanecem no rodapé comum. O próximo passo fica junto às
  contagens, sem ser empurrado para o fim de um painel vazio.

## Crítica final APP SCREENS

1. **Pergunta e primeira leitura:** nome/modo e próximo passo orientam Projetos;
   o quadro ocupa a região principal do desenvolvimento. Simples conserva a lista
   de objetivos. Não há hero, saudação ornamental ou estatística de produtividade.
2. **Geometria e densidade:** margens compartilhadas, duas colunas de cards com
   medida suficiente, uma em conta/filtro com card único. Sete colunas rolam dentro
   do quadro; no celular apenas a escolhida aparece. O editor mantém rodapé fixo
   com Salvar/Cancelar e corpo rolável até 90dvh.
3. **Cor:** identidade creme/bordô preservada. Vermelho fica em pendências reais;
   contagens de atenção zeradas foram retiradas. Datas nativas seguem o tema.
4. **Contagens:** Site pessoal tem seis tarefas, cinco não canceladas e uma
   concluída: 1/5, com uma cancelada separada. Objetivos continuam 0/2, sem inferir
   conclusão a partir das tarefas. Filtros mudam contagens visíveis, não o geral.
5. **Zeros e ausências:** quadro vazio mantém colunas e Adicionar; zero objetivos
   não recebe percentual. Sem objetivo, planejamento, horário ou prazo são estados
   válidos. Criar no quadro não injeta uma data/horário artificiais.
6. **Rótulos e controles:** significado aparece separado do nome da coluna;
   planejamento e prazo têm rótulos/remover próprios. A remoção mostra estado de
   destino e quantidades antes da confirmação. Menus fornecem alternativa ao drag.
7. **Telefone:** shell recolhido, uma coluna por vez, filtros secundários recolhidos,
   alvos do editor com 44 px e sem corte de identidade. Criar/mover/cancelar
   rascunho funciona por teclado. Nomes longos quebram sem rolar a página de lado.

Principais correções das rodadas: excesso de controles acima das tarefas móveis;
sinais de atenção com zeros; contraste dos ícones nativos e altura dos controles.
A avaliação segue as sete perguntas de APP SCREENS, sem nota/caps de landing page.
Capturas foram examinadas em folhas de contato e ampliadas nas regiões de leitura,
editor e telefone; a área cinza das folhas do inspetor é externa ao produto.

Limites: navegador com API sintética, API real em teste PostgreSQL separado,
sem prova ponta a ponta do produto completo ou busca externa Google Maps com
credenciais reais. Hoje/semana e liberação operacional continuam P5/P6.
