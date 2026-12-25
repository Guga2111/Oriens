# Saúde: módulo unificado de treinos, dieta brasileira e evolução física

Spec de 25/12/2026 para o novo módulo **Saúde** do projeto Oriens, registrado nos objetivos **#42** (Fatia 1, MVP), **#43** (Fatia 2) e **#44** (Fatia 3), com as tarefas ativas **#321** a **#330** e **#332** a **#336** (`#331` cancelada no Design Discovery).
Estado: escopo de produto aprovado em 25/12/2026. A aprovação encerra a etapa de descoberta/brainstorming e libera a divisão de tarefas e a prototipação visual (desktop e mobile); nenhuma linha de código de produção, migração ou dependência foi escrita nesta etapa.

O módulo aparece no app como **Saúde** (ícone `Barbell` no rail). Ele reúne em um só lugar **musculação**, **dieta adaptada ao Brasil (calorias e macros)** e **acompanhamento de peso corporal com tendência**, conectados por um **boneco anatômico de fadiga muscular na Home** e por uma visão unificada de evolução que cruza treino, alimentação e peso sob uma experiência **anti-culpa** e de **baixa fricção**.

## O que já funciona

O Oriens ainda não possui módulo de treino, dieta ou peso corporal. O módulo reaproveita a fundação já consolidada na `main` (commit `1efab35`):

- **Posse e autorização.** [`WorkOwner`](../../apps/api/src/main/java/com/oriens/oriens_api/security/WorkOwner.java) resolve o dono no controller. Toda consulta e mutação filtra pelo dono, e recurso alheio responde **404** ([segurança](../conventions/backend/security.md)).
- **Concorrência e idempotência.** `@Version` com `If-Match`, locks ordenados quando uma operação lê e decide sobre múltiplos registros e `Idempotency-Key` nas criações, seguindo [`WorkCreationService`](../../apps/api/src/main/java/com/oriens/oriens_api/service/WorkCreationService.java) ([persistência](../conventions/backend/persistence.md)).
- **Arquitetura de módulo com fontes externas.** O módulo **Lazer** ([spec do Lazer](2026-12-07-entertainment-design.md)) já consolidou o padrão de pacote isolado por domínio (`domain`, `application`, `adapter/<fonte>`, `web`), cache Caffeine em memória, snapshot local e degradação graciosa quando uma API externa falha.
- **API v1 e erros padronizados.** Rotas versionadas sob `/api/v1` e erros em Problem Details (`RFC 9457`), com contrato OpenAPI gerado a partir do código ([contratos HTTP](../conventions/backend/http.md)).
- **Fuso do produto.** [`ProductClockConfiguration`](../../apps/api/src/main/java/com/oriens/oriens_api/configuration/ProductClockConfiguration.java) fixa `America/Recife` ([ADR 011](../decisions/011-fuso-do-produto.md)).
- **Shell e UI.** Contextos do rail em [`app-contexts.ts`](../../apps/client/src/components/layout/app-contexts.ts), ícones Phosphor com `weight: 'fill'` em [`AppContextRail.tsx`](../../apps/client/src/components/layout/AppContextRail.tsx), breadcrumb em [`AppHeader.tsx`](../../apps/client/src/components/common/AppHeader.tsx) e filtros/ações em [`HeaderActions.tsx`](../../apps/client/src/components/common/HeaderActions.tsx). Subpáginas entram na sidebar, nunca em abas horizontais. Componentes shadcn, tokens semânticos, Recharts, TanStack Query, react-hook-form e zod ([componentes](../conventions/frontend/components.md), [dados](../conventions/frontend/data.md)).
- **Banco.** A última migração na `main` é a `V29__picture_deletions.sql`. Hibernate roda com `ddl-auto=validate`.

## Escopo

As entregas seguem o modelo fatiado em objetivos sequenciais no Oriens.

### Fatia 1 — MVP: Treinos, Dieta BR, Peso e Boneco de Fadiga

1. **Contexto Saúde no rail** (`/health`), com ícone `Barbell` (Phosphor `fill`) e **4 itens na sidebar**:
   - **Resumo** (`/health`): painel do dia (treino de hoje, dieta anti-culpa + água, peso/tendência), **boneco anatômico de fadiga muscular** (frente/costas, interativo) e pulso cruzado da semana (7 dias).
   - **Treinos** (`/health/workouts`): fichas/rotinas (por **rotação sequencial** ou **dias fixos da semana**), modelos iniciais (PPL, Upper/Lower, Full Body), histórico de sessões, **biblioteca de exercícios com demonstração visual/vídeo do movimento + exercícios customizados** e acesso ao **modo treino ao vivo** em tela limpa (`/health/workouts/live/:sessionId`).
   - **Dieta** (`/health/nutrition`): diário alimentar navegável por data, metas de calorias/macros (P/C/G + fibra discreta), água (`+250 ml` / `+500 ml`), busca unificada BR (**Meus alimentos/combos → TACO/TBCA local → Open Food Facts BR**), recentes/favoritos já abertos, porções brasileiras + gramas, **refeições-modelo (combos)**, copiar refeição/dia anterior, **lançamento rápido de macros (Quick-Add)** e cadastro de alimentos customizados.
   - **Evolução** (`/health/evolution`): gráfico mestre cruzado (peso de tendência × média calórica/proteína × volume/força semanal), síntese determinística do período, progresso por exercício (1RM estimado, carga máxima, volume e PRs), volume semanal por grupo muscular e histórico editável de pesagens/meta física.
2. **Modo Treino ao Vivo padrão-ouro:** pré-preenchimento a partir da última execução (`Anterior: 70kg × 10`), marcação em 1 toque, tipos de série (`W` aquecimento, trabalho, `F` falha), **timer de descanso flutuante** automático (`-15s` / `+15s` / `Pular`), **RIR opcional** por série, substituição rápida de exercício no meio do treino, nota fixa por exercício, **PR em tempo real**, **Screen Wake Lock** no celular e salvamento contínuo no servidor para não perder a sessão em andamento.
3. **UX anti-culpa e Tendência de Peso:** nenhum indicador punitivo em vermelho para excedente calórico ou oscilação diária na balança; cálculo automático de **Peso de Tendência (EWMA)** com destaque visual sobre as pesagens diárias.

### Fatia 2 — Progressão de Treino, Cardio e Medidas Corporais

- **Regras de progressão automática nos treinos** (estilo openGym: progressão linear e *double progression* guiadas por histórico/RIR) + suporte a **supersets e drop sets**.
- **Cardio simples:** registro leve de sessões (modalidade, duração, distância/calorias opcionais).
- **Medidas corporais:** cintura, braço, peito, coxa e acompanhamento temporal junto ao peso.

### Fatia 3 — Captura Ultra-Rápida, Ecossistema Oriens e Preparação Mobile/PWA

- **Scanner de código de barras** via câmera no mobile/PWA (reaproveitando o `barcode` já persistido do Open Food Facts BR).
- **Entrada por texto livre / IA** (ex.: *“2 ovos mexidos, 1 pão francês e 200 ml de leite”*) e **tools no MCP do Oriens** para registrar refeição, peso ou consultar resumo/evolução.
- **Pontes leves com o Oriens:** resumo opcional do treino/dieta do dia na tela **Hoje** e vínculo opcional de meta física com **Metas**.
- **Superfície compacta para PWA / futuro wrapper móvel:** endpoint leve `/api/v1/health/today-summary` preparado para uso offline-friendly em PWA e futuros widgets/atalhos iOS.

### Fora de escopo

- **Check-in semanal adaptativo / cálculo adaptativo de gasto energético** (removido do escopo pelo dono no Design Discovery em 25/12/2026; metas seguem cálculo inicial TDEE ou edição manual, com acompanhamento pelo peso de tendência EWMA).
- **Agenda/checklist de suplementos** (removido do escopo pelo dono no Design Discovery em 25/12/2026 por não fazer sentido para o uso esperado da seção).
- Feed social, seguidores, comentários ou rankings públicos (o Oriens é ferramenta pessoal).
- Painel diário com 40+ micronutrientes na tela principal (evita sobrecarga visual estilo Cronometer).
- Sincronização nativa com Apple Health, Google Health Connect ou wearables no MVP (depende de app nativo).
- Lock Screen Widgets / Live Activities nativos dentro de um PWA puro no iOS (limitação de plataforma do Safari/iOS; exigirá wrapper nativo com WidgetKit ou Atalhos do iOS em etapa futura).
- Geração aleatória de treinos dia a dia estilo Fitbod (prioridade é consistência nas fichas e progressão rastreável).
- Receitas culinárias com modo de preparo passo a passo (combos de ingredientes cobrem o uso prático).

## Alternativas e decisão

| Tema | Decisão | Alternativas descartadas e motivo |
| --- | --- | --- |
| Arquitetura de navegação | **Abordagem 1 — Painel do Dia + 3 Pilares** (`Resumo`, `Treinos`, `Dieta`, `Evolução`) no contexto **Saúde** (ícone `Barbell`). | **6 itens na sidebar** separando catálogos de exercícios e alimentos: fragmenta a navegação mobile e amplia demais o MVP. **Diário único em timeline**: sobrecarrega uma página só no desktop e disputa destaque com o boneco de fadiga na Home. |
| Nome e ícone no rail | **Saúde** com ícone `Barbell` (halter, Phosphor `fill`). | “Fitness” limita a evolução futura (cardio, medidas, bem-estar). Ícone de coração não comunicava o peso central da musculação para o dono. |
| Metas de dieta e peso | **Macros + meta (calculada por TDEE/objetivo ou manual) + peso de tendência EWMA.** | **Gasto energético adaptativo e check-in semanal:** removidos pelo dono durante o Design Discovery (25/12/2026) por não fazerem sentido para o fluxo esperado da seção. |
| Base de alimentos BR | **Híbrida:** TACO/TBCA local no PostgreSQL (pratos BR) + adapter **Open Food Facts BR** sob demanda com cache/snapshot + itens pessoais do usuário. | Só API externa americana (USDA): ruim para alimentação brasileira cotidiana (feijão carioca, tapioca, pão francês, cuscuz). Só Open Food Facts: fraco em alimentos in natura/preparados de prato. |
| Biblioteca de exercícios | **Catálogo aberto curado com demonstração visual do movimento** + criação livre de exercícios customizados (com músculo primário obrigatório). | Só lista de texto sem demonstração: fere requisito inegociável do produto. Depender de vídeos privados/sem licença clara: risco jurídico e de links quebrados. |
| Integração com o resto do Oriens | **Autocontido no MVP** (como Lazer), com pontes leves para `Hoje`, `Metas` e `MCP` na Fatia 3. | Acoplar em `Hoje` e `Hábitos` no MVP: aumenta acoplamento entre domínios antes de validar o fluxo próprio de Saúde. |
| Arquitetura backend | Pacote isolado `health/` em *ports & adapters* (seguindo `entertainment/`). | Espalhar em camadas globais (`controller/`, `service/`…): mistura adapters externos (Open Food Facts, catálogo) com o núcleo de trabalho/finanças. |

## Regras e exemplos

### 1. UX anti-culpa (dieta e peso)

- Ultrapassar a meta calórica ou de um macro **nunca** usa cor semântica de erro (`destructive`/vermelho) nem copy punitiva. O excedente usa indicador neutro/âmbar informativo (ex.: `2.380 / 2.200 kcal · +180 kcal`).
- Dias sem nenhum registro alimentar **não contam como `0 kcal`** nas médias semanais/mensais da tela **Evolução** — apenas dias com registro válido entram na média, evitando distorcer a leitura real de ingestão.
- Se a API do Open Food Facts BR falhar ou estiver lenta, a busca continua devolvendo instantaneamente os **alimentos pessoais** e a **base local BR (TACO/TBCA)**, com aviso discreto de resultado parcial.

### 2. Treinos, séries efetivas, PR e boneco anatômico de fadiga

- **Tipos de série:** `WARMUP` (aquecimento), `WORKING` (trabalho) e `FAILURE` (falha). Apenas `WORKING` e `FAILURE` contam para **volume total (`carga × reps`)**, **séries efetivas por músculo**, **PR** e **fadiga muscular**.
- **1RM estimado (Epley):** `1RM = carga × (1 + reps / 30)` para `reps >= 2` (para `1 rep`, `1RM = carga`).
  - *Exemplo:* `80 kg × 8 reps` → `80 × (1 + 8/30) = 101,3 kg` de 1RM estimado.
- **Boneco anatômico de fadiga (regra determinística e explicável):**
  - Grupos musculares canônicos: `CHEST`, `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `QUADS`, `HAMSTRINGS`, `GLUTES`, `CALVES`, `CORE`.
  - Cada exercício define **1 músculo primário** (peso `1,0`) e **0..N secundários** (peso `0,5`).
  - Cada série efetiva adiciona carga de fadiga ao(s) músculo(s). A janela de recuperação total escala conforme o volume acumulado na sessão: `janela_horas = clamp(36 + 3 × series_equivalentes, 36, 72)`.
  - A recuperação atual em `t` horas após a última sessão daquele músculo é `recuperacao = clamp(t / janela_horas, 0, 1)` (combinando sessões sobrepostas das últimas 72h pelo maior nível de fadiga remanescente).
  - **Faixas visuais no boneco:**
    - `0% – 35%` recuperado → **Fatigado**
    - `36% – 79%` recuperado → **Em recuperação**
    - `80% – 100%` recuperado → **Pronto**
  - *Exemplo sintético:* ontem às 18h você fez `4` séries de Supino Reto (primário `CHEST`, secundários `SHOULDERS` e `TRICEPS`) + `4` séries de Supino Inclinado + `4` séries de Crucifixo (`CHEST`).
    - `CHEST` recebeu `12` séries equivalentes → `janela = min(72, 36 + 36) = 72h`. Após `18h` (hoje ao meio-dia), `recuperacao = 18 / 72 = 25%` → **Fatigado**.
    - `TRICEPS` recebeu `4` séries equivalentes (`8 × 0,5`) → `janela = 36 + 12 = 48h`. Após `18h`, `recuperacao = 18 / 48 = 37,5%` → **Em recuperação**.
    - `QUADS` sem treino há 4 dias → `100%` → **Pronto**.

### 3. Dieta, snapshot nutricional e peso de tendência (EWMA)

- **Snapshot no registro:** cada item registrado numa refeição grava a quantidade, a unidade usada e o **snapshot calculado** de `kcal`, `protein_g`, `carbs_g`, `fat_g` e `fiber_g` naquele instante. Alterar ou excluir o alimento customizado/combo posteriormente não altera o histórico.
  - *Exemplo:* registrar `150g` de *Peito de frango grelhado (TACO: 159 kcal, 32g P, 0g C, 2,5g G por 100g)* grava `238,5 kcal · 48,0g P · 0g C · 3,8g G`.
- **Peso de tendência (EWMA — suavização exponencial diária):**
  - Para a primeira pesagem `w_0`, `trend_0 = w_0`.
  - Para cada nova pesagem `w_t` após `Δd` dias desde a pesagem anterior (`Δd >= 1`), aplica-se fator ajustado ao intervalo `α = 1 - (1 - 0,1)^Δd` e `trend_t = trend_{t-1} + α × (w_t - trend_{t-1})`.
  - *Exemplo conferível:* `trend` anterior = `80,0 kg`; no dia seguinte (`Δd = 1`, `α = 0,1`), após jantar salgado a balança marca `80,8 kg` → `trend = 80,0 + 0,1 × (80,8 - 80,0) = 80,08 kg`. A oscilação de `+800g` de água aparece suavizada como `+80g` na tendência.
  - O **ritmo semanal** exibido na Home e na Evolução compara `trend(hoje)` com `trend(há 7 dias)` (quando houver ao menos 2 pesagens na janela; caso contrário exibe estado informativo sem projeção artificial).

## Dados, segurança e consistência

- **Posse rigorosa:** todo dado pessoal (`health_profile`, `health_workout_routine`, `health_workout_session`, `health_workout_set`, `health_custom_exercise`, `health_food_custom`, `health_meal_combo`, `health_nutrition_entry`, `health_water_log`, `health_weight_log`) pertence a `user_id`, validado via `WorkOwner`. Acesso ou referência cruzada a recurso alheio retorna **404**.
- **Catálogos compartilhados vs. privados:** catálogo base de exercícios (`health_exercise_catalog`) e catálogo base/snapshot de alimentos (`health_food_catalog`, TACO/TBCA + snapshot Open Food Facts) são somente leitura para usuários finais; itens customizados pertencem ao dono e nunca vazam entre contas.
- **Sem N+1:** tela `Resumo`, `Dieta` do dia, `Treinos` (fichas + última execução de cada exercício) e `Evolução` carregam vínculos em lote por intervalo de datas ou lista de IDs.
- **Concorrência e idempotência:**
  - Criações críticas (iniciar sessão de treino, registrar pesagem, registrar refeição/combo, criar ficha) aceitam `Idempotency-Key`.
  - Edições de ficha, sessão, meta e itens usam `@Version` com `If-Match`.
  - Uma única sessão de treino `IN_PROGRESS` por usuário é garantida por índice único parcial no PostgreSQL, evitando duplicidade por duplo clique no celular.
- **Migrações Flyway:** aditivas a partir de `V30__health_*.sql` (Hibernate em `ddl-auto=validate`), com rollback seguro por exclusão de tabelas novas ainda sem acoplamento com módulos existentes.
- **Privacidade e dados pessoais:** peso, dieta e treino são dados sensíveis de saúde; não entram em logs de aplicação, seguem a exclusão completa de conta (como no PR #208) e deverão atualizar o [inventário de dados pessoais](../data-inventory.md) na implementação.
- **Fuso e datas:** todas as datas de diário alimentar, água, pesagem e janela de fadiga usam `America/Recife` (`ProductClockConfiguration.ZONE`).

## Decisões que exigem aprovação

| Decisão | Proposta | Estado |
| --- | --- | --- |
| Novo contexto visual no rail | Adicionar **Saúde** (`/health`) com ícone `Barbell` (Phosphor `fill`) e 4 itens na sidebar (`Resumo`, `Treinos`, `Dieta`, `Evolução`) | Aprovada no brainstorm em 25/12/2026; protótipo a validar na #321 e implementação na #327 |
| Novo schema Flyway (`health_*`) | Criar tabelas isoladas a partir de `V30` para catálogo/treinos/dieta/peso + índice único parcial para sessão ativa | Pendente de aprovação na #322 (fundação); as tabelas seguintes, na #323, #324, #325 e #326 |
| Contrato público `/api/v1/health/**` | Novo conjunto de endpoints sob `/api/v1/health/**` com Problem Details, `If-Match` e `Idempotency-Key` | Pendente de aprovação na #322 (contrato base); as rotas seguintes, na #323, #324, #325 e #326 |
| Fonte licenciada de exercícios e mídias | Validar na tarefa de catálogo uma base aberta com licença permissiva (ex.: `free-exercise-db` + mídia otimizada/self-hosted ou CDN licenciada) | Pendente de verificação técnica e aprovação na #323 |
| Base nutricional brasileira (TACO/TBCA + Open Food Facts BR) | Validar empacotamento/licença da carga inicial TACO (UNICAMP) / TBCA (USP) no PostgreSQL + adapter Open Food Facts BR (`br.openfoodfacts.org`) | Pendente de verificação técnica e aprovação na #325 |

## Referências

- **openGym** (`https://opengym.ch/`) — consultado para rotinas rotativas/semanais, pré-preenchimento de carga, timer de descanso, PR automático, exercícios customizados com demonstração visual, regras de progressão e mapa muscular de fadiga.
- **openNutrition** (`https://opennutrition.ch/`) — consultado para fluxo rápido de registro alimentar e revisão cruzando treino e dieta *(check-in adaptativo e suplementos foram descartados do escopo no Design Discovery em 25/12/2026)*.
- **MacroFactor / MacroFactor Workouts** — consultado para UX anti-culpa, algoritmo de peso de tendência (EWMA) e progressão baseada em regras transparentes.
- **Strong / Hevy / RP Hypertrophy / Cronometer** — consultados para ergonomia de baixa fricção no treino ao vivo, volume semanal por músculo e alerta contra densidade visual excessiva no registro diário.
- **TACO (UNICAMP), TBCA (USP), Open Food Facts BR e USDA FoodData Central** — consultados para estratégia híbrida de base nutricional brasileira.
- **Referências internas do Oriens:** [spec do Lazer](2026-12-07-entertainment-design.md), [spec de Metas e Hábitos](2026-12-06-goals-habits-design.md), [estrutura do cliente](../conventions/frontend/structure.md), [tokens de design](../conventions/frontend/design-tokens.md) e [segurança da API](../conventions/backend/security.md).

## Entregas no Oriens

Os 3 objetivos e as tarefas foram registrados no projeto Oriens pelo MCP em 25/12/2026 (15 tarefas ativas após a remoção da `#331` e de suplementos da `#333` durante o Design Discovery). O objetivo #42 reaproveita o pedido original “Seção Fitness/Saude/Gym”. Cada tarefa abre a descrição com o bloco “Leitura obrigatória”, que aponta para `docs/plans/2026-12-25-health-design.md` na branch `docs/health-spec` (ou `main` após merge). As tarefas com UI das Fatias 2 e 3 exigem validação visual própria, porque o protótipo da #321 cobre somente o MVP.

### Objetivo #42 — Saúde — Fatia 1 (MVP): Treinos, Dieta BR, Peso e Boneco de Fadiga

| Ref | Tarefa | Resultado verificável e aceite resumido | Dependências |
| --- | --- | --- | --- |
| #321 | Protótipo visual navegável desktop + mobile (`saude.html`) | Protótipo navegável em `docs/plans/prototypes/saude.html` cobrindo desktop (`1440px`) e mobile (`390px`), temas claro e escuro, para `Resumo` (com boneco anatômico de fadiga frente/costas), `Treinos` (fichas, biblioteca com modal de demonstração e **modo treino ao vivo**), `Dieta` (diário anti-culpa, busca BR, combos e Quick-Add) e `Evolução` (gráfico mestre cruzado, PRs e volume por músculo). **Portão de aprovação visual antes da UI.** | Etapa inicial |
| #322 | Fundação Saúde: perfil físico, metas e peso de tendência EWMA | Pacote isolado `health/` (*ports & adapters*), migração `V30__health_foundation.sql`, perfil/metas (`health_profile`), pesagens (`health_weight_log`), cálculo determinístico de **peso de tendência EWMA** e ritmo semanal, rotas `/api/v1/health/profile` e `/api/v1/health/weights`, posse `WorkOwner` (404), `@Version`/`If-Match`, `Idempotency-Key`, testes PostgreSQL, exclusão completa de conta e atualização de [inventário de dados pessoais](../data-inventory.md). | Etapa inicial (após aprovar schema/contrato) |
| #323 | Catálogo de exercícios com demonstração visual e exercícios customizados | Fonte aberta licenciada definida e validada, migração `health_exercise_catalog` e `health_custom_exercise` (músculo primário obrigatório + secundários), carga idempotente, busca/filtros por músculo e equipamento, CRUD de exercícios customizados (com link/mídia opcional) e testes PostgreSQL (404 entre usuários). | #322 |
| #324 | Fichas/rotinas, treino ao vivo, PR automático e motor de fadiga muscular | Migrações de rotinas (rotação sequencial ou dias fixos + templates PPL/UL/FB), sessões (índice único parcial garantindo 1 sessão `IN_PROGRESS` por usuário) e séries (`WARMUP`/`WORKING`/`FAILURE`, carga, reps, RIR opcional); última execução em lote (sem N+1); 1RM (Epley) + PR automático; serviço determinístico do **boneco de fadiga muscular** (`0–35%`, `36–79%`, `80–100%`) validado com os exemplos desta spec. | #323 |
| #325 | Base nutricional BR (TACO/TBCA local + Open Food Facts BR) e combos | Migração `health_food_catalog`, carga local idempotente da tabela brasileira (com porções caseiras BR), porta `FoodCatalogProvider` + adapter `OpenFoodFactsBrProvider` com cache Caffeine, snapshot e degradação graciosa (testes offline com fixtures), CRUD de `health_food_custom` e `health_meal_combo`, e busca unificada ranqueada (`Meus → TACO/TBCA → Open Food Facts BR`). | #322 |
| #326 | Diário alimentar, água e APIs agregadas de Resumo e Evolução | Migração `health_nutrition_entry` (snapshot imutável de kcal/macros) e `health_water_log`; CRUD diário, lançar combo, copiar refeição/dia anterior, Quick-Add de macros e água; endpoints em lote `/api/v1/health/summary` (hoje + fadiga + pulso 7d) e `/api/v1/health/evolution` (peso × dieta ignorando dias sem log × força/volume + PRs + séries por músculo), sem N+1 e cobertos por testes PostgreSQL. | #324, #325 |
| #327 | UI: Contexto Saúde (`Barbell`), Resumo e Boneco Anatômico de Fadiga | Novo contexto **Saúde** no rail (`app-contexts.ts`, ícone `Barbell` Phosphor `fill`, 4 itens na sidebar); tela **Resumo** (`/health`) em paridade com o protótipo (cards Hoje com UX anti-culpa, **boneco anatômico SVG interativo frente/costas** em claro/escuro, `+ Pesar`, água `+250/+500 ml` e pulso 7d); estados vazio/loading/erro, teclado/ARIA e regressão visual Playwright (desktop + mobile). | #321, #326 |
| #328 | UI: Treinos, Biblioteca com Demonstração e Modo Treino ao Vivo | Tela **Treinos** (`/health/workouts`) com fichas, histórico e biblioteca com drawer/modal de demonstração visual + cadastro de exercício customizado; tela focada **Modo Treino ao Vivo** (`/health/workouts/live/:sessionId`) com última carga, 1 toque por série, W/T/F, RIR opcional, timer flutuante (`-15s/+15s/Pular`), substituição rápida, PR em tempo real, Screen Wake Lock, recuperação de sessão aberta e regressão visual Playwright. | #327 |
| #329 | UI: Dieta (Diário Anti-Culpa, Busca BR, Combos e Quick-Add) | Tela **Dieta** (`/health/nutrition`) com seletor de data, barra fixa anti-culpa de calorias/macros + água, slots BR editáveis, fluxo `+ Adicionar` (recentes/favoritos já abertos, busca BR com porções caseiras e preview ao vivo), combos, copiar refeição/dia, Quick-Add, alimento customizado e regressão visual Playwright (desktop + mobile). | #327 |
| #330 | UI: Evolução Unificada (Treino × Dieta × Peso, PRs e Volume) | Tela **Evolução** (`/health/evolution`) com períodos (`14d/30d/90d/6m/1a`), gráfico mestre cruzado (peso de tendência × média calórica/proteína × força/volume), síntese determinística, progresso por exercício/1RM/PRs, barras de séries efetivas por músculo, histórico editável de peso + meta física e suíte E2E/visual encerrando o MVP. | #328, #329 |

### Objetivo #43 — Saúde — Fatia 2: Progressão de Treino, Cardio e Medidas Corporais

| Ref | Tarefa | Resultado verificável e aceite resumido | Dependências |
| --- | --- | --- | --- |
| #332 | Progressão automática nos treinos, supersets e drop sets (API + UI) | Regras de progressão linear e *double progression* por rotina/exercício (usando histórico e RIR), sugestões no modo treino ao vivo e agrupamento de séries em **supersets** e **drop sets**. | Objetivo #42 (Fatia 1, MVP) na `main` |
| #333 | Cardio simples e medidas corporais (API + UI) | Migração, API (`WorkOwner`, 404) e UI para registro leve de **cardio** em `Treinos` e **medidas corporais** (cintura, braço, peito, coxa) em `Evolução`, com testes e regressão visual. | Objetivo #42 (Fatia 1, MVP) na `main` |

*(Nota de escopo: a tarefa `#331`, originalmente prevista para gasto energético adaptativo e check-in semanal, foi cancelada (`CANCELLED`) em 25/12/2026 durante o Design Discovery, junto com a remoção de suplementos da `#333`.)*

### Objetivo #44 — Saúde — Fatia 3: Captura Ultra-Rápida, Ecossistema Oriens e Preparação PWA

| Ref | Tarefa | Resultado verificável e aceite resumido | Dependências |
| --- | --- | --- | --- |
| #334 | Scanner de código de barras pela câmera (mobile/PWA) | Leitura EAN-13/UPC via câmera no fluxo `+ Refeição`, consultando `barcode` local + Open Food Facts BR com fallback imediato para cadastro customizado. | Objetivo #43 (Fatia 2) na `main` |
| #335 | Entrada rápida por texto estruturado e tools de Saúde no MCP | Novos escopos e tools MCP para **Saúde** (leitura de resumo/evolução + registro de refeição/peso/água com `Idempotency-Key` e consentimento explícito em Integrações) + entrada rápida por texto estruturado. | Objetivo #43 (Fatia 2) na `main` |
| #336 | Pontes opcionais com Hoje/Metas e endpoint compacto para PWA | Resumo opcional de Saúde na tela **Hoje**, vínculo opcional de meta física em **Metas** e endpoint compacto `/api/v1/health/today-summary` (baixo payload, preparado para PWA e futuros widgets/atalhos iOS). | #334, #335 |

## Fluxo de entrega

- Branch base e alvo dos PRs: `main`. Cada tarefa parte da `main` e abre PR contra ela, com merge por squash ([política de merge](../guides/merge-policy.md)).
- Branch da tarefa: `<tipo>/health-<tarefa>-<resumo>`.
- Antes de abrir o PR, rodar `code-review` e `security-review` sobre o diff contra a `main` e registrar o resultado na descrição ([fluxo de revisão](../guides/pull-request-review.md)).
- Portões de aprovação: validação do protótipo visual desktop/mobile antes do código de UI, e aprovação formal das decisões pendentes da tabela acima (schema, contratos, licenças de catálogo de exercícios e base BR).
- Encerramento: cada PR completo vai para a `main` por squash; funcionalidades ainda incompletas entram atrás de flag de ambiente ou em fatias completas por PR.

## Validação e evidência

- **Documentação:** `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` ([validação](../README.md#validação)).
- **Verificação mínima suficiente por camada** ([setup e testes](../guides/setup.md)):
  - **API:** testes de integração em PostgreSQL (Testcontainers) cobrindo posse `WorkOwner` (404 entre usuários), ausência de N+1, concorrência (`If-Match` e sessão única ativa), `Idempotency-Key`, cálculo de 1RM/PR, algoritmo de fadiga muscular, snapshot nutricional e peso de tendência EWMA.
  - **Cliente:** testes unitários (Vitest) para cálculos puros de UI/formulários, typecheck/lint/build com Bun e **regressão visual + E2E Playwright** cobrindo desktop (`1440px`) e mobile (`390px`) em modo claro e escuro para `Resumo` (incluindo boneco de fadiga), `Treinos` (incluindo modo ao vivo), `Dieta` e `Evolução`.
- **Evidência:** registrar comandos, resultados e capturas em `docs/plans/2026-12-25-health-evidence.md` ao longo da entrega.
