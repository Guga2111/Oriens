# Design Discovery — Módulo Saúde (#321)

Documento de descoberta visual e crítica **Unslop / Impeccable** para o módulo **Saúde** do Oriens (branch `docs/health-spec`, portão visual da tarefa **#321** antes de qualquer implementação de código de produção nas tarefas **#327–#330**).

- **Protótipo React navegável (Direção consolidada A · Caderno de Campo):** [`docs/plans/prototypes/saude/`](prototypes/saude/package.json) — React 18 + Vite + Tailwind + **componentes reais do Oriens** (`@/components/ui/*`, `HeaderActions`, `SegmentedControl`, `OriensLogo`, `apps/client/src/index.css`, `@phosphor-icons/react` `BarbellIcon` `fill`, `framer-motion` e `recharts`), sem modificar `apps/api/` ou `apps/client/`.
- **SPEC:** [`docs/plans/2026-12-25-health-design.md`](2026-12-25-health-design.md), atualizada em 27/12/2026 a pedido do dono com os cardápios fixos com check e a comemoração de PR.
- **Como rodar o protótipo localmente:**
  ```sh
  cd docs/plans/prototypes/saude
  bun install
  bun run dev   # http://127.0.0.1:4173/
  ```

> [!NOTE]
> **Transparência sobre conectores e referências:** o servidor MCP do Oriens (`oriens_*`) e conectores externos não estavam montados nesta sessão local. Todos os critérios dos objetivos **#42**, **#43** e **#44** e das tarefas **#321–#336** foram lidos diretamente na SPEC oficial ([`2026-12-25-health-design.md`](2026-12-25-health-design.md)); referências de **openGym**, **MacroFactor**, **Bevel**, **WHOOP**, **Hevy**, **transitions.dev**, **Bencho**, **BoardUI** (`npx -y boardui@latest list`), **21st.dev**, **shadcn.io** e **Impeccable / Unslop** foram consultadas via CLI e web, com todos os componentes analíticos recriados nativamente para o design system do Oriens (sem copiar código proprietário).

---

## 1. Fidelidade ao design system do Oriens e arquitetura visual curada

1. **Design system real via React + Vite (100% `Inter` + `tabular-nums`):** o protótipo em [`docs/plans/prototypes/saude/`](prototypes/saude/vite.config.ts) importa diretamente `apps/client/src/index.css` e os primitivos reais de `apps/client/src/components/ui/` (`Button`, `Card`, `Badge`, `Progress`, `Input`, `Select`, `Dialog`, `Tabs`), além de `HeaderActions`, `SegmentedControl` e `OriensLogo`. Nenhuma fonte secundária decorativa foi introduzida: todos os números de carga, macros, relógios e curvas usam `Inter` com `tabular-nums`.
2. **Shell nativo e cabeçalho unificado:** contexto **Saúde** no rail com Phosphor **`Barbell` `fill`**, sidebar recolhível (`PanelLeftClose`/`PanelLeftOpen`) com **4 itens** (`Resumo`, `Treinos`, `Dieta`, `Evolução`), breadcrumb limpo (sem prefixo redundante `"Saúde /"`) e ações portadas para o cabeçalho em altura `28px` (`h-7`).
3. **Regra Desktop × Mobile (anti-slop):**
   - **Desktop (`1440px`):** `SummaryCard` (`rounded-lg border bg-card`) aplicado seletivamente em widgets e gráficos; listas, refeições e históricos fluem abertos sobre o canvas, sem subcards aninhados nem divisores artificiais cruzados.
   - **Mobile (`390px`):** 100% aberto no canvas (sem caixas externas empilhadas) com divulgação progressiva por abas/lentes compactas para manter altura controlada e ergonomia com uma mão.
4. **Corpo anatômico esculpido estilo openGym (licença MIT):** [`MuscleBodyMap.tsx`](prototypes/saude/src/anatomy/MuscleBodyMap.tsx) usa vetores anatômicos esculpidos sob licença MIT de `react-native-body-highlighter` (`bodyFront.ts` e `bodyBack.ts`), mapeados aos **10 grupos musculares canônicos** da SPEC com paleta anti-culpa do Oriens (`--primary` = Fatigado, `--now` = Em recuperação, `--positive` suave = Pronto).
5. **Medidor de Calorias e Macros (`ContextMeter` — Bencho, MIT):** [`ContextMeter.tsx`](prototypes/saude/src/components/ContextMeter.tsx) e [`context-meter.css`](prototypes/saude/src/styles/context-meter.css) no Resumo, com odômetro com blur (`Roll`), modos **Barra** e **Grade 200 pontos (20×10)**, ripple `+ Simular jantar` e rodapé rápido de hidratação (`+250 ml` / `+500 ml`).
6. **Microinterações (`transitions.dev`):**
   - [`LiveWorkoutMorph.tsx`](prototypes/saude/src/components/LiveWorkoutMorph.tsx) (*dropdown-menu-morph*): abre o seletor de sessão **Treino ao vivo** com morph elástico.
   - [`success-check.tsx`](../../apps/client/src/components/ui/success-check.tsx) (*success-check*, no design system): celebra a conclusão de uma ação principal com o check que se desenha.

> [!WARNING]
> **Licenciamento das animações do openGym (atenção para a tarefa #323):** o código do `openGym` é AGPL v3 e os caminhos do corpo humano derivam do MIT `MuscleMap`, porém as animações em `catalogue/media/` são licenciadas da **GymVisual (`gymvisual.com`) exclusivamente para o openGym** (`NOTICE.md`). Terceiros **não podem** copiar nem fazer hotlink desses arquivos. Para produção na tarefa **#323**, utilizar o **`free-exercise-db` (Domínio Público)** já previsto na SPEC ou contratar licença própria de vídeos.

---

## 2. Telas consolidadas (Caderno de Campo · Proposta A)

Após a rodada inicial com 3 propostas (`A`, `B` e `C`), **B** e **C** foram removidas para aprofundar a direção aprovada **A (Caderno de Campo)** nas 4 telas e no Modo ao Vivo:

0. **Primeiros passos e tour (27/12/2026):**
   - [`HealthOnboarding.tsx`](prototypes/saude/src/components/HealthOnboarding.tsx) pede os dados em 4 passos e mostra o plano calculado por [`healthProfile.ts`](prototypes/saude/src/data/healthProfile.ts). O perfil fica no `localStorage`; o botão `Primeiro acesso` da barra do protótipo apaga e recomeça.
   - [`DateWheelPicker.tsx`](prototypes/saude/src/components/DateWheelPicker.tsx) gira dia, mês e ano por toque, roda do mouse, arraste ou teclado, e mostra a idade. Referência: *Date Wheel Picker* do 21st.dev.
   - [`HealthPlanSummary.tsx`](prototypes/saude/src/components/HealthPlanSummary.tsx) põe as calorias no centro do anel de macros, com ajuste de 50 em 50, e desenha o peso até o mês da meta. Referências: *Tracker Card* do 21st.dev, *Ring* e *Area chart* do shadcn.io.
   - [`GuidedTour.tsx`](prototypes/saude/src/components/GuidedTour.tsx) adapta o tour de Hábitos para trocar de aba e respeitar a moldura do celular.
   - Os gráficos continuam com histórico de exemplo, deslocado para terminar no peso informado.
1. **Resumo (`/health` — [`ResumoView.tsx`](prototypes/saude/src/views/ResumoView.tsx)):**
   - **Desktop:** 2 colunas com [`TodayWorkoutCard.tsx`](prototypes/saude/src/components/TodayWorkoutCard.tsx) (prontidão + miniaturas interativas do `free-exercise-db`), [`WeightTrendCard.tsx`](prototypes/saude/src/components/WeightTrendCard.tsx) (curva EWMA 14d interativa por ponteiro e teclado), `ContextMeter`, [`ActivityRingsPulse.tsx`](prototypes/saude/src/components/ActivityRingsPulse.tsx) (3 anéis animados + 7 dias clicáveis) e `MuscleBodyMap`.
   - **Mobile:** [`MobilePulseStrip.tsx`](prototypes/saude/src/components/MobilePulseStrip.tsx) (3 mini-anéis + tira 7 dias + toque rápido de água), `TodayWorkoutCard` e seletor vivo de 3 abas (`Ingestão · Fadiga · Peso`), mantendo a altura enxuta (~`740px`).
   - *Ajuste de escopo alinhado com a SPEC:* **Check-in semanal adaptativo** e **Suplementos** foram removidos da superfície de Resumo.
2. **Treinos (`/health/workouts` — [`TreinosView.tsx`](prototypes/saude/src/views/TreinosView.tsx)) + Modo ao Vivo ([`LiveWorkoutView.tsx`](prototypes/saude/src/views/LiveWorkoutView.tsx)):**
   - Hero visual do próximo treino com rolo horizontal de miniaturas reais do `free-exercise-db` (`4×8–10`), seletor de rotação (`Push A · Pull B · Pernas A`), gaveta recolhível para fichas secundárias, biblioteca filtrável por músculo e demonstração em **`Dialog` centralizado** ([`ExerciseDemoDialog.tsx`](prototypes/saude/src/components/ExerciseDemoDialog.tsx)) com player `16:9`, métricas, passos numerados e mapa anatômico primário/secundário.
   - **Biblioteca ([`ExerciseLibrary.tsx`](prototypes/saude/src/components/ExerciseLibrary.tsx), refeita em 27/12/2026):** corpo clicável como filtro, com exercícios de foco e de apoio. Escolhida entre três propostas; galeria de fotos e catálogo com painel lateral foram descartados. Peças do app: `HeaderSearch`, `Card`, `Table`, `ToggleGroup` e `Empty`.
   - **Novo exercício ([`CustomExerciseDialog.tsx`](prototypes/saude/src/components/CustomExerciseDialog.tsx)):** duas fotos do movimento em [`MovementPhotos.tsx`](prototypes/saude/src/components/MovementPhotos.tsx), por escolha ou arraste. Foto em pé aparece inteira na demonstração. Referência: *useImageUpload* da Origin UI, no 21st.dev.
   - Modo ao Vivo estilo openGym com barra de progresso, player inline, coluna `Anterior`, 1 toque por série (`W / Trabalho / F`), RIR opcional, timer de descanso flutuante (`-15s / +15s / Pular`), troca rápida e resumo com `SuccessCheck`.
   - Recorde de carga abre [`PrCelebration.tsx`](prototypes/saude/src/components/PrCelebration.tsx): troféu com mola, ondas, raios, confete e contagem do recorde antigo até a carga nova; some em 5 s e tem versão sem movimento.
3. **Dieta (`/health/nutrition` — [`DietaView.tsx`](prototypes/saude/src/views/DietaView.tsx)):**
   - Topo em [`NutritionSummary.tsx`](prototypes/saude/src/components/NutritionSummary.tsx): calorias restantes em destaque (`662 kcal restam` / `+180 kcal acima` em âmbar `--now`) com barra, 3 anéis de macros mostrando quanto falta de cada um, água contada em copos de 250 ml (`+250` · `+500`) e ações rápidas (`Rápido` · `Cardápios`), e `Dialog` unificado de adição (`Buscar BR`, `Refeições`, `Rápido`, `Custom`).
   - **Cardápio com check (27/12/2026, substitui o diário tabular):** o dia abre com o cardápio do dia da semana ([`mealPlans.ts`](prototypes/saude/src/data/mealPlans.ts)). [`MealRow.tsx`](prototypes/saude/src/components/MealRow.tsx) confirma a refeição em 1 toque e, aberta, permite tirar, trocar, adicionar ou marcar “Não comi”. [`MealPlansDialog.tsx`](prototypes/saude/src/components/MealPlansDialog.tsx) edita os cardápios e seus dias.
   - **Refeições salvas com foto (27/12/2026, substitui os combos prontos):** [`SavedMealsTab.tsx`](prototypes/saude/src/components/SavedMealsTab.tsx) e [`SavedMealForm.tsx`](prototypes/saude/src/components/SavedMealForm.tsx) criam, editam e excluem refeições. No protótipo elas ficam no `localStorage` do navegador, com a foto reduzida a 800 px.
   - **Aviso no header:** [`MealReminders.tsx`](prototypes/saude/src/components/MealReminders.tsx) lista refeições sem check. É provisório, até a nova central de notificações. A hora é simulada (`18:10`), então só o lanche de hoje aparece atrasado.
4. **Evolução (`/health/evolution` — [`EvolucaoView.tsx`](prototypes/saude/src/views/EvolucaoView.tsx)):**
   - **Faixa de 4 KPIs ([`EvolutionKpiStrip.tsx`](prototypes/saude/src/components/EvolutionKpiStrip.tsx)):** *Tendência EWMA*, *Média calórica + proteína*, *Volume médio* e *Meta física* com anel radial (`60%` rumo a `76,0 kg`), 4 colunas no desktop e grade 2×2 no mobile — sincronizada ao vivo com `+ Pesar`.
   - **Gráfico principal em três faixas ([`MasterCrossChart.tsx`](prototypes/saude/src/components/MasterCrossChart.tsx), refeito em 27/12/2026):** peso (tendência e balança), calorias (com a linha da meta) e volume, uma embaixo da outra, com o mesmo eixo de datas e escala própria. Substitui a versão sobreposta, em que kg, kcal e toneladas dividiam o mesmo espaço e só o peso tinha escala. Mouse, toque ou setas escolhem o mesmo dia nas três. Referências: *Composed chart* e *Line chart* do shadcn.io e *Progress Metric Card* do 21st.dev.
   - **Registrar pesagem ([`WeighDialog.tsx`](prototypes/saude/src/components/WeighDialog.tsx), refeito em 27/12/2026):** régua de balança em [`WeightRuler.tsx`](prototypes/saude/src/components/weigh/WeightRuler.tsx), por toque, arraste, roda do mouse, teclado ou digitação. Escolhida entre três propostas; teclado numérico e curva com histórico foram descartados. Referência: *Time Ruler* do 21st.dev.
   - **Força 1RM ([`StrengthAreaCard.tsx`](prototypes/saude/src/components/StrengthAreaCard.tsx)):** área com gradiente `--chart-1`, pílulas de 1 toque (`Supino · Agachamento · Puxada · Stiff`), tooltip próprio e rodapé `Início · Atual · Ganho líquido`.
   - **Carga por treino ([`ExerciseLoadCard.tsx`](prototypes/saude/src/components/ExerciseLoadCard.tsx)) e Consistência 52 semanas ([`WorkoutHeatmapCard.tsx`](prototypes/saude/src/components/WorkoutHeatmapCard.tsx)):** peso usado em cada treino, com busca de exercício e histórico paginado, e heatmap responsivo de largura total no desktop.
   - **Mobile 4 lentes (`Força · Carga · Ritmo · Pesagens`):** evita o paredão vertical mantendo todas as análises acessíveis em 1 toque.

---

## 3. Convenções mobile (auditoria de 26/12/2026)

Referências: [Drawer do shadcn/ui](https://ui.shadcn.com/docs/components/drawer), [Drawer](https://www.shadcn.io/ui/drawer), [Bottom Navigation](https://www.shadcn.io/ui/bottom-navigation) e [Number Input](https://www.shadcn.io/ui/number-input) do shadcn.io, [Vaul](https://vaul.emilkowal.ski/snap-points) e [Drawer da coss no 21st.dev](https://21st.dev/@coss.com/components/drawer).

| Padrão | Desktop | Mobile |
|---|---|---|
| Modais | `Dialog` centralizado | `Drawer` (vaul, já usado em `apps/client`) que fecha ao arrastar, no X, no fundo e com Esc |
| Escolha de sessão "Ao vivo" | Dropdown com morph | Sheet com linhas de 56 px |
| Troca de área | Rail lateral de contextos | Menu gooey no botão ☰ (`GooeyAreaMenu`); a bolha escolhida se expande até a nova área. Com movimento reduzido, a troca é direta |
| Rodapé de modal | Ações compactas à direita, com Cancelar | Ação principal em largura total (44 px), sem Cancelar |
| Adicionar alimento | Altura pelo conteúdo | Altura fixa, para as abas não mudarem de lugar |
| Listas de opções em formulário | `Select` do shadcn; busca em `Dialog` quando a lista é longa | O mesmo `Select`, com 44 px no formulário; busca em sheet quando a lista é longa |
| Campos | 14 px | 16 px, para o iOS não dar zoom ao focar |
| Header | 28 px | 28 px visíveis, com área de toque estendida |
| Alimento lançado | Toque ajusta a porção; × remove | Toque ajusta a porção; remover fica no sheet |
| Treino ao vivo | Barra do app visível | Sem a barra do app; demonstração vira miniatura ao lado do título |

O foco inicial dos sheets vai ao título com `preventScroll`: o teclado não abre sozinho e a tela não rola. O exercício ativo e o relógio do treino continuam ao minimizar.

Os controles seguem [shadcn primeiro](../conventions/frontend/components.md), no desktop e no celular. Linhas, cards e miniaturas clicáveis usam `ButtonSurface`, composto sobre o `Button`. As exceções são a célula do heatmap anual e a barra de revisão do protótipo, marcadas com `shadcn-exception`.

## 4. Auditoria Unslop, Build e Verificação Playwright

- **Build (`cd docs/plans/prototypes/saude && bun run build`):** aprovado com **0 erros TypeScript/Vite**.
- **Detector Impeccable (`impeccable detect http://127.0.0.1:4173/`):** **0 violações estruturais** (`tiny-text`, `undersized-ui-text`, `low-contrast` ou `nested-cards`), preservando integralmente a tipografia `Inter` do Oriens e a paleta anti-culpa (`--now` âmbar em excedentes e volumes abaixo da zona).
- **Playwright (`1440×900` e `390×844`, temas claro e escuro):** **0 erros e 0 avisos** no console em todas as 4 telas (`Resumo`, `Treinos`, `Dieta`, `Evolução`) e no `Modo ao Vivo`, com largura horizontal travada sem corte (`scrollWidth === clientWidth`) em `390px`.
