# Saúde: módulo unificado de treinos, dieta brasileira e evolução física

Spec de 25/12/2026 para o novo módulo **Saúde** do projeto Oriens, registrado nos objetivos **#42** (Fatia 1, MVP), **#43** (Fatia 2) e **#44** (Fatia 3), com as tarefas ativas **#321** a **#330** e **#332** a **#336** (`#331` cancelada no Design Discovery).
Estado: escopo de produto aprovado em 25/12/2026. A aprovação encerra a etapa de descoberta/brainstorming e libera a divisão de tarefas e a prototipação visual (desktop e mobile); nenhuma linha de código de produção, migração ou dependência foi escrita nesta etapa.
Protótipo visual: aprovado pelo dono em 28/12/2026 (tarefa #321), com [capturas em desktop e celular, claro e escuro](../screenshots/health/). A aprovação vale para a aparência e a navegação.
Schema, contratos, fórmula e fotos: aprovados pelo dono em 28/12/2026, conforme esta spec. A fonte de exercícios e mídias teve a licença confirmada em 31/12/2026 (#323). A base de alimentos teve as fontes e licenças definidas em 31/12/2026 (#325): TACO e Open Food Facts, sem a TBCA. O estado de cada item está na tabela de [decisões](#decisões-que-exigem-aprovação).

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
   - **Dieta** (`/health/nutrition`): **cardápios fixos por dia da semana, com check por refeição** (o dia já abre montado; a pessoa confirma o que comeu e, se algo mudou, tira, troca ou adiciona alimentos só naquele dia), navegação por data, metas de calorias/macros (P/C/G + fibra discreta), água (`+250 ml` / `+500 ml`), busca unificada BR (**Meus alimentos e refeições → TACO local → Open Food Facts BR**), recentes/favoritos já abertos, porções brasileiras + gramas, **refeições salvas pela pessoa, com foto opcional**, **lançamento rápido de macros (Quick-Add)** e cadastro de alimentos customizados.
   - **Evolução** (`/health/evolution`): gráfico principal em três faixas com o mesmo eixo de datas (peso de tendência e balança, calorias contra a meta e volume de treino), cada uma com a própria escala, síntese determinística do período, progresso por exercício (1RM estimado, carga máxima, volume e PRs), volume semanal por grupo muscular e histórico editável de pesagens/meta física.
2. **Modo Treino ao Vivo padrão-ouro:** pré-preenchimento a partir da última execução (`Anterior: 70kg × 10`), marcação em 1 toque, tipos de série (`A` aquecimento, trabalho, `F` falha), **timer de descanso flutuante** automático (`-15s` / `+15s` / `Pular`), **RIR opcional** por série, substituição rápida de exercício no meio do treino, nota fixa por exercício, **PR em tempo real, com comemoração animada em tela cheia quando a carga supera o recorde do exercício**, **Screen Wake Lock** no celular e salvamento contínuo no servidor para não perder a sessão em andamento.
3. **UX anti-culpa e Tendência de Peso:** nenhum indicador punitivo em vermelho para excedente calórico ou oscilação diária na balança; cálculo automático de **Peso de Tendência (EWMA)** com destaque visual sobre as pesagens diárias.

### Fatia 2 — Progressão de Treino, Cardio e Medidas Corporais

- **Regras de progressão automática nos treinos** (estilo openGym: progressão linear e *double progression* guiadas por histórico/RIR) + suporte a **supersets e drop sets**.
- **Cardio simples:** registro leve de sessões (modalidade, duração, distância/calorias opcionais).
- **Medidas corporais:** cintura, braço, peito, coxa e acompanhamento temporal junto ao peso.
- **Proposta em avaliação:** [regras de contagem com exemplos](2026-12-25-health-slice2-rules.md).

### Fatia 3 — Captura Ultra-Rápida, Ecossistema Oriens e Preparação Mobile/PWA

- **Scanner de código de barras** via câmera no mobile/PWA (reaproveitando o `barcode` já persistido do Open Food Facts BR).
- **Entrada por texto livre / IA** (ex.: *“2 ovos mexidos, 1 pão francês e 200 ml de leite”*) e **tools no MCP do Oriens** para registrar refeição, peso ou consultar resumo/evolução.
- **Pontes leves com o Oriens:** resumo opcional do treino/dieta do dia na tela **Hoje** e vínculo opcional de meta física com **Metas**.
- **Superfície compacta para PWA / futuro wrapper móvel:** endpoint leve `/api/v1/health/today-summary` preparado para uso offline-friendly em PWA e futuros widgets/atalhos iOS.

### Fora de escopo

- **Nova central de notificações do header:** o menu atual será removido e refeito pelo dono em entrega própria. A Saúde só informa quais refeições ficaram sem marcar e não grava avisos no menu antigo.
- **Check-in semanal adaptativo / cálculo adaptativo de gasto energético** (removido do escopo pelo dono no Design Discovery em 25/12/2026; metas seguem cálculo inicial TDEE ou edição manual, com acompanhamento pelo peso de tendência EWMA).
- **Agenda/checklist de suplementos** (removido do escopo pelo dono no Design Discovery em 25/12/2026 por não fazer sentido para o uso esperado da seção).
- Feed social, seguidores, comentários ou rankings públicos (o Oriens é ferramenta pessoal).
- Painel diário com 40+ micronutrientes na tela principal (evita sobrecarga visual estilo Cronometer).
- Sincronização nativa com Apple Health, Google Health Connect ou wearables no MVP (depende de app nativo).
- Lock Screen Widgets / Live Activities nativos dentro de um PWA puro no iOS (limitação de plataforma do Safari/iOS; exigirá wrapper nativo com WidgetKit ou Atalhos do iOS em etapa futura).
- Geração aleatória de treinos dia a dia estilo Fitbod (prioridade é consistência nas fichas e progressão rastreável).
- Receitas culinárias com modo de preparo passo a passo (refeições salvas com seus alimentos cobrem o uso prático).

## Alternativas e decisão

| Tema | Decisão | Alternativas descartadas e motivo |
| --- | --- | --- |
| Arquitetura de navegação | **Abordagem 1 — Painel do Dia + 3 Pilares** (`Resumo`, `Treinos`, `Dieta`, `Evolução`) no contexto **Saúde** (ícone `Barbell`). | **6 itens na sidebar** separando catálogos de exercícios e alimentos: fragmenta a navegação mobile e amplia demais o MVP. **Diário único em timeline**: sobrecarrega uma página só no desktop e disputa destaque com o boneco de fadiga na Home. |
| Nome e ícone no rail | **Saúde** com ícone `Barbell` (halter, Phosphor `fill`). | “Fitness” limita a evolução futura (cardio, medidas, bem-estar). Ícone de coração não comunicava o peso central da musculação para o dono. |
| Metas de dieta e peso | **Macros + meta (calculada por TDEE/objetivo ou manual) + peso de tendência EWMA.** | **Gasto energético adaptativo e check-in semanal:** removidos pelo dono durante o Design Discovery (25/12/2026) por não fazerem sentido para o fluxo esperado da seção. |
| Registro da dieta | **Cardápios fixos por dia da semana + check por refeição**, com ajuste só do dia. Decisão do dono em 27/12/2026. | **Diário digitado alimento por alimento:** atrito alto demais na correria do dia a dia. **Cardápio único:** fim de semana e descanso virariam ajuste manual. **Escolher o cardápio toda manhã:** acrescenta um passo diário. **Check por alimento:** toques demais. **Contar refeição esquecida como comida:** o histórico registraria o que ninguém confirmou. |
| Base de alimentos BR | **Híbrida:** TACO local no PostgreSQL (pratos BR) + adapter **Open Food Facts BR** sob demanda com cache/snapshot + itens pessoais do usuário. | Só API externa americana (USDA): ruim para alimentação brasileira cotidiana (feijão carioca, tapioca, pão francês, cuscuz). Só Open Food Facts: fraco em alimentos in natura/preparados de prato. |
| Biblioteca de exercícios | **Catálogo aberto curado com demonstração visual do movimento** + criação livre de exercícios customizados (com músculo primário obrigatório). | Só lista de texto sem demonstração: fere requisito inegociável do produto. Depender de vídeos privados/sem licença clara: risco jurídico e de links quebrados. |
| Integração com o resto do Oriens | **Autocontido no MVP** (como Lazer), com pontes leves para `Hoje`, `Metas` e `MCP` na Fatia 3. | Acoplar em `Hoje` e `Hábitos` no MVP: aumenta acoplamento entre domínios antes de validar o fluxo próprio de Saúde. |
| Arquitetura backend | Pacote isolado `health/` em *ports & adapters* (seguindo `entertainment/`). | Espalhar em camadas globais (`controller/`, `service/`…): mistura adapters externos (Open Food Facts, catálogo) com o núcleo de trabalho/finanças. |

## Regras e exemplos

- **Primeiros passos (decisão do dono em 27/12/2026):** no primeiro acesso a Saúde, quatro passos curtos pedem *sexo, data de nascimento (roda de dia, mês e ano), altura e peso de hoje* → *rotina de atividade* → *objetivo (perder, manter ou ganhar), peso desejado e ritmo semanal* → *plano calculado, com calorias editáveis*. O peso informado vira a primeira pesagem (`trend_0`). “Agora não” fecha sem perguntar de novo. Tudo pode ser editado em **Evolução → Editar metas**.
  - **Cálculo:** Mifflin-St Jeor × atividade (`1,2` · `1,375` · `1,55` · `1,725`) = gasto diário; ajuste de `ritmo × 7.700 / 7` kcal por dia; gasto e calorias arredondados para `10 kcal`. Proteína `2 g/kg`, gordura `0,8 g/kg` (peso limitado ao equivalente ao IMC 25), carboidrato com o restante, fibra `14 g` por `1.000 kcal` e água `35 ml/kg`, em passos de `500 ml`.
  - **Idade:** anos completos na data de hoje em `America/Recife`; quem ainda não fez aniversário no ano tem um a menos.
  - **Limites:** a partir de 18 anos; ritmo até `1%` do peso por semana; meta a partir do IMC `18,5`; mínimo de `1.200 kcal` (feminino) ou `1.500 kcal` (masculino). Quando o mínimo prevalece, a tela avisa que o ritmo será menor.
  - *Exemplo:* homem, `30 anos`, `178 cm`, `90,5 kg`, atividade moderada, meta `84 kg` a `0,25 kg/semana` → gasto `2.900 kcal`, meta `2.630 kcal`, `158 g` P, `358 g` C, `63 g` G, água `3 L`, cerca de `27 semanas`.
  - **Sem ajuste automático:** novas pesagens não mudam as metas; elas só são recalculadas quando a pessoa edita o perfil.
- **Tour pelas abas:** ao salvar os primeiros passos, um tour de 5 passos percorre Resumo, Treinos, Dieta (metas e check) e Evolução, trocando de aba e destacando a área explicada. Pode ser pulado, fechado com `Esc` e reaberto pelo botão de ajuda no header. Na implementação, estender o `GuidedTour` de Hábitos em um componente compartilhado, em vez de manter dois.
### 1. UX anti-culpa (dieta e peso)

- Ultrapassar a meta calórica ou de um macro **nunca** usa cor semântica de erro (`destructive`/vermelho) nem copy punitiva. O excedente usa indicador neutro/âmbar informativo (ex.: `2.380 / 2.200 kcal · +180 kcal`).
- Dias sem nenhum registro alimentar **não contam como `0 kcal`** nas médias semanais/mensais da tela **Evolução** — apenas dias com registro válido entram na média, evitando distorcer a leitura real de ingestão.
- Se a API do Open Food Facts BR falhar ou estiver lenta, a busca continua devolvendo instantaneamente os **alimentos pessoais** e a **base local BR (TACO)**, com aviso discreto de resultado parcial.

### 2. Treinos, séries efetivas, PR e boneco anatômico de fadiga

- **Tipos de série:** `WARMUP` (aquecimento), `WORKING` (trabalho) e `FAILURE` (falha). Apenas `WORKING` e `FAILURE` contam para **volume total (`carga × reps`)**, **séries efetivas por músculo**, **PR** e **fadiga muscular**.
- **1RM estimado (Epley):** `1RM = carga × (1 + reps / 30)` para `reps >= 2` (para `1 rep`, `1RM = carga`).
  - *Exemplo:* `80 kg × 8 reps` → `80 × (1 + 8/30) = 101,3 kg` de 1RM estimado.
- **Treino livre (ajuste pedido pelo dono em 27/12/2026):** abre sem nenhum exercício e a pessoa escolhe um ou mais na hora, na ordem em que vai fazer. Em qualquer sessão ao vivo dá para adicionar, trocar ou tirar exercícios, sem alterar a ficha. Sair do treino livre ainda vazio não deixa sessão nem histórico.
- **Uma sessão por vez (27/12/2026):** começar outro treino com um em andamento pede confirmação. As séries feitas são salvas como sessão encerrada; se nenhuma foi feita, a sessão é descartada, sem histórico. O mesmo vale para encerrar um treino sem séries concluídas.
- **Estado do treino nas telas:** a sessão do dia aparece como *Hoje*, *Em andamento* (com séries feitas e o total) ou *Feito* no Resumo e em Treinos, e o botão principal acompanha (*Iniciar*, *Continuar* ou *Repetir*). Concluir uma sessão entra no histórico na hora e avança a rotação sequencial.
- **Fim do treino:** ao finalizar, cada série feita acende um segmento de um anel, que termina no check com o volume total. A abertura some sozinha em menos de 4 segundos ou com um toque, `Enter` ou `Esc`, toca uma vez por treino terminado e dá lugar ao resultado. Com `prefers-reduced-motion`, o resultado aparece direto.
- **Movimento:** a Saúde usa a camada de movimento do design system (seção “Ícones e movimento” do guia de tokens), sem CSS de animação nas telas. O trilho do treino ao vivo mostra os exercícios como etapas: o círculo vira check e a linha até o próximo enche.
- **Demonstração:** o botão da demonstração leva ao exercício mostrado. Ele vai até o exercício se já estiver na sessão, adiciona-o à sessão em andamento ou abre um treino livre com ele.
- **PR por série:** uma série efetiva marca PR quando supera o recorde de **carga** ou de **1RM estimado** do exercício. O recorde considera o histórico e as séries já concluídas na sessão, então repetir a mesma marca não gera outro PR.
  - **Recorde de carga:** abre a comemoração animada em tela cheia com a carga nova, as repetições e o ganho sobre o recorde anterior. Ela some sozinha em 5 segundos, fecha com toque ou `Esc`, não pausa o descanso e respeita `prefers-reduced-motion`.
  - **Só 1RM estimado:** mostra o aviso curto, sem a tela cheia.
  - A primeira vez em um exercício, sem recorde para superar, não comemora.
  - *Exemplo:* recorde de `77,5 kg`; concluir `80 kg × 9` comemora `+2,5 kg`. Concluir outra série de `80 kg` na mesma sessão não comemora de novo.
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

- **Cardápio fixo:** a pessoa cria um ou mais cardápios (ex.: *Dia de treino*, *Descanso*, *Fim de semana*), cada um com alimentos e porções por refeição e os dias da semana em que vale. Cada dia da semana pertence a no máximo um cardápio; escolher um dia já usado o transfere, com aviso antes de salvar. Dia sem cardápio continua aceitando registro avulso.
- **Dia montado a partir do cardápio:** cada data recebe uma cópia do cardápio do seu dia da semana. Dá para trocar o cardápio só daquela data; refeições já respondidas ficam como estão.
- **Estados da refeição:** `PENDING` (prevista, sem resposta), `EATEN` (check dado) e `SKIPPED` (“Não comi”). **Somente `EATEN` entra em calorias, macros e médias.** Desmarcar devolve para `PENDING`.
  - *Exemplo:* café (`353 kcal`) e almoço (`657 kcal`) marcados, lanche (`528 kcal`) sem check → o dia soma `1.010 kcal`. Ao marcar o lanche, passa a `1.538 kcal`.
- **Ajuste do dia:** tirar, trocar, adicionar ou mudar a porção altera só aquela data, nunca o cardápio, e identifica a refeição como “Ajustada”. Remover todos os alimentos equivale a “Não comi”. Adicionar em refeição vazia ou pulada já conta como comido.
- **Edição do cardápio:** vale de hoje em diante e, hoje, só nas refeições pendentes e sem ajuste. Datas passadas preservam o cardápio vigente naquele dia, inclusive nas refeições sem resposta.
- **Refeição sem check:** não conta e pode ser marcada depois, voltando à data. Passado o horário da refeição, ela aparece no aviso do header, agrupada por data; tocar abre o dia. O aviso some quando a refeição é marcada ou recebe “Não comi”, sem tom de cobrança.
- **Refeição salva (substitui os combos prontos, decisão do dono em 27/12/2026):** a pessoa cria, edita e exclui as próprias refeições, com nome, foto opcional e pelo menos um alimento com porção. Calorias e macros são a soma dos alimentos. Ela aparece em **Adicionar → Refeições** e na busca do editor de cardápios, e entra no dia ou no cardápio como um item só.
  - *Exemplo:* “Marmita de frango” com `150 g` de frango (`239 kcal`) e `100 g` de arroz (`128 kcal`) é lançada como `367 kcal`.
  - **Foto:** JPG, PNG ou WebP, da câmera ou da galeria. É dado pessoal: arquivo privado, acesso só do dono e remoção junto da conta. Reaproveitar a validação por assinatura de `ImageUploads` e o padrão de link assinado dos anexos de tarefa. Trocar ou excluir a foto não apaga a imagem ainda usada por um dia já registrado.
- **Snapshot no registro:** cada item registrado numa refeição grava a quantidade, a unidade usada e o **snapshot calculado** de `kcal`, `protein_g`, `carbs_g`, `fat_g` e `fiber_g` naquele instante. Alterar ou excluir o alimento customizado ou a refeição salva posteriormente não altera o histórico.
  - *Exemplo:* registrar `150g` de *Peito de frango grelhado (TACO: 159 kcal, 32g P, 0g C, 2,5g G por 100g)* grava `238,5 kcal · 48,0g P · 0g C · 3,8g G`.
- **Peso de tendência (EWMA — suavização exponencial diária):**
  - Para a primeira pesagem `w_0`, `trend_0 = w_0`.
  - Para cada nova pesagem `w_t` após `Δd` dias desde a pesagem anterior (`Δd >= 1`), aplica-se fator ajustado ao intervalo `α = 1 - (1 - 0,1)^Δd` e `trend_t = trend_{t-1} + α × (w_t - trend_{t-1})`.
  - *Exemplo conferível:* `trend` anterior = `80,0 kg`; no dia seguinte (`Δd = 1`, `α = 0,1`), após jantar salgado a balança marca `80,8 kg` → `trend = 80,0 + 0,1 × (80,8 - 80,0) = 80,08 kg`. A oscilação de `+800g` de água aparece suavizada como `+80g` na tendência.
  - **Biblioteca de exercícios (escolha do dono em 27/12/2026):** filtro pelo corpo (frente e costas) sincronizado com a lista de músculos. O músculo escolhido separa os exercícios em **foco** (primário) e **apoio** (secundário). Segue o padrão de Minha lista: busca no cabeçalho, tabela no computador e lista no celular, onde os músculos são chips em uma linha rolável.
  - **Fotos do exercício customizado (pedido do dono em 27/12/2026):** até duas fotos opcionais e privadas, início e fim do movimento (JPG, PNG ou WebP). Com duas, a demonstração alterna os quadros; com uma, fica parada; sem foto, a miniatura usa um marcador neutro. No produto, os arquivos ficam em armazenamento privado servido pela API, com posse validada.
  - **Registrar pesagem (escolha do dono em 27/12/2026):** o diálogo abre no último peso, com uma régua de `0,1 kg` por marca para arrastar e o número grande editável por digitação. Mostra a diferença para a última pesagem e o efeito na tendência antes de salvar; a observação é opcional e fica recolhida. Aceita de `30` a `250 kg`.
  - **Uma pesagem por dia (27/12/2026):** pesar de novo no mesmo dia corrige a pesagem daquele dia. A tendência é recalculada a partir do dia anterior, sem contar o dia duas vezes.
  - O **ritmo semanal** exibido na Home e na Evolução compara `trend(hoje)` com `trend(há 7 dias)` (quando houver ao menos 2 pesagens na janela; caso contrário exibe estado informativo sem projeção artificial).
- **Metas do dia (Resumo, 27/12/2026):** treino (séries feitas sobre as previstas), proteína e água formam a parte das metas cumprida. Dia de descanso não conta contra a pessoa: a média usa só proteína e água. Os números do dia vêm dos mesmos registros da Dieta.

## Dados, segurança e consistência

- **Posse rigorosa:** todo dado pessoal (`health_profile`, `health_workout_routine`, `health_routine_workout`, `health_routine_exercise`, `health_workout_session`, `health_session_exercise`, `health_workout_set`, `health_exercise_note`, `health_custom_exercise`, `health_food_custom`, `health_saved_meal`, `health_saved_meal_item`, `health_meal_plan`, `health_meal_plan_item`, `health_meal_day`, `health_nutrition_entry`, `health_water_log`, `health_daily_goal`, `health_weight_log`) pertence a `user_id`, validado via `WorkOwner`. Acesso ou referência cruzada a recurso alheio retorna **404**.
- **Catálogos compartilhados vs. privados:** catálogo base de exercícios (`health_exercise_catalog`) e bases de alimentos (`health_food_catalog`, com a TACO, e `health_food_open_food_facts`, com o snapshot do Open Food Facts, em tabelas separadas) são somente leitura para usuários finais; itens customizados pertencem ao dono e nunca vazam entre contas.
- **Sem N+1:** tela `Resumo`, `Dieta` do dia, `Treinos` (fichas + última execução de cada exercício) e `Evolução` carregam vínculos em lote por intervalo de datas ou lista de IDs.
- **Concorrência e idempotência:**
  - Criações críticas (iniciar sessão de treino, registrar pesagem, registrar refeição, criar refeição salva, criar cardápio, criar ficha) aceitam `Idempotency-Key`.
  - Marcar refeição é idempotente: repetir o check não duplica itens nem calorias.
  - A regra de um cardápio por dia da semana é garantida por restrição única por usuário no PostgreSQL.
  - Edições de ficha, cardápio, sessão, meta e itens usam `@Version` com `If-Match`.
  - Uma única sessão de treino `IN_PROGRESS` por usuário é garantida por índice único parcial no PostgreSQL, evitando duplicidade por duplo clique no celular.
- **Migrações Flyway:** aditivas a partir de `V30__health_*.sql` (Hibernate em `ddl-auto=validate`), com rollback seguro por exclusão de tabelas novas ainda sem acoplamento com módulos existentes.
- **Privacidade e dados pessoais:** peso, dieta e treino são dados sensíveis de saúde; não entram em logs de aplicação, seguem a exclusão completa de conta (como no PR #208) e deverão atualizar o [inventário de dados pessoais](../data-inventory.md) na implementação.
- **Fuso e datas:** todas as datas de diário alimentar, água, pesagem e janela de fadiga usam `America/Recife` (`ProductClockConfiguration.ZONE`).

### Contrato da fundação (#322)

- **Primeiros passos:** `GET /api/v1/health/profile` responde sempre 200, com `status`:
  - `NOT_STARTED`: nunca respondeu. O convite abre sozinho. A versão é `0`, e `profile` e `plan` são nulos.
  - `DISMISSED`: escolheu “Agora não” (`PUT /profile/invite-dismissal`, que pode ser repetido e nunca apaga um perfil). O convite não abre sozinho.
  - `COMPLETE`: há perfil e plano.
- **Salvar o perfil:** `PUT /profile` recebe o perfil inteiro e exige `If-Match` com a versão lida, inclusive `"0"` na primeira vez. Com `weightKg`, o valor vira a pesagem de hoje e a base do plano. Sem ele, a base é a tendência atual; sem nenhuma pesagem, o peso é obrigatório.
- **Prévia do plano (#327):** `POST /profile/plan-preview` recebe o mesmo corpo do `PUT`, com a mesma validação, e responde o `HealthPlan` que salvar daria naquele momento. Não grava nada e não usa versão.
- **Metas estáveis:** o plano é calculado com o peso e o dia da última edição. Nem pesagem nem aniversário mudam as metas.
- **Pesagens:** `GET /weights` recebe `startDate` e `endDate` (até 366 dias; 90 por padrão) e traz as pesagens do período, a mais recente (`latest`, cuja tendência é a atual) e o ritmo semanal. `POST /weights` aceita um dia passado em `weighedOn`. Se o dia já tem pesagem, corrige essa e mantém a observação quando nenhuma é enviada. `PUT` e `DELETE /weights/{id}` exigem `If-Match`; o dia não muda.
- **Prévia da pesagem (#327):** `POST /weights/preview` recebe o mesmo corpo do `POST /weights` e responde a tendência que salvar daria ao dia (`trendKg`) e a pesagem anterior a ele (`previous`, nula quando não há). Corrigir a pesagem de hoje parte do dia anterior. Não grava nada.
- **Duas gravações no mesmo dia, ao mesmo tempo:** acontecem uma depois da outra e fica uma pesagem só, com o valor da última. A chave única por usuário e dia garante isso no banco.
- **Ritmo semanal:** a janela vai de 7 dias atrás até hoje, com os dois dias incluídos. Além das 2 pesagens nela, precisa existir tendência há 7 dias. Quem começou há menos tempo recebe `INSUFFICIENT_DATA`, pois não há com o que comparar.

### Contrato do catálogo de exercícios (#323)

- **Biblioteca:** `GET /api/v1/health/exercises` junta o catálogo (`source: CATALOG`) e os exercícios da conta (`CUSTOM`) em uma lista paginada (`page`, `size` até 100), por nome. `q` procura todas as palavras, sem acento nem caixa, no nome, nos apelidos, no músculo primário e no equipamento.
- **Foco e apoio:** `muscle` traz primeiro quem tem o músculo como primário e depois quem o usa como secundário. `role=PRIMARY` ou `role=SECONDARY` fica com um dos dois. `equipment` filtra o equipamento.
- **Grupos:** `CHEST`, `BACK`, `SHOULDERS`, `BICEPS`, `TRICEPS`, `QUADS`, `HAMSTRINGS`, `GLUTES`, `CALVES`, `CORE`. **Equipamentos:** `BARBELL`, `DUMBBELL`, `MACHINE`, `CABLE`, `KETTLEBELL`, `BAND`, `BODYWEIGHT`, `OTHER`.
- **Exercício do catálogo:** `GET /exercises/catalog/{id}` traz animação, quadro parado, passos, dicas e `attribution`, que a tela da demonstração **precisa** mostrar, com os links. As URLs de mídia são relativas a `/api/v1` e pedem sessão.
- **Exercício customizado:** `POST /exercises/custom` (`Idempotency-Key`), `GET`, `PUT` e `DELETE /exercises/custom/{id}` (`If-Match` nas escritas). O `PUT` recebe o exercício inteiro, menos as fotos: campo opcional ausente é apagado. O primário é obrigatório e não pode se repetir entre os secundários. O link precisa ser `https` completo, sem usuário e senha.
- **Fotos:** `PUT /exercises/custom/{id}/photos/{START|END}` (multipart, campo `file`) põe ou troca, e `DELETE` remove. As duas exigem `If-Match` e devolvem o exercício com a versão nova. Cada foto traz um link assinado de 5 minutos; quando vence, a tela relê o exercício.
- **Miniatura:** `thumbnailUrl` é o quadro parado do catálogo ou a foto do início (na falta dela, a do fim). É nula sem foto.
- **IDs:** catálogo e customizado têm numeração própria. Quem guardar um exercício (#324) precisa guardar também a origem.
- **Exclusão de um exercício já treinado:** segue a tabela de histórico do [contrato de treinos](#contrato-de-treinos-324).

### Contrato de treinos (#324)

Rotas em `/api/v1/health/workouts`. Um exercício é sempre citado por `{source, id}`, e o banco guarda a origem junto do ID. O exercício customizado de outra conta responde 404, na ficha e na sessão.

- **Fichas:** `GET` e `POST /routines` (`Idempotency-Key`), `GET`, `PUT` e `DELETE /routines/{id}` (`If-Match` nas escritas) e `PUT /routines/{id}/activation`, que pode ser repetido. A lista traz, em lote, a última execução de cada exercício e a última vez de cada treino.
  - O `PUT` recebe a ficha inteira. O treino que vem com `id` continua o mesmo na rotação; o que não vem sai da ficha.
  - Há uma ficha ativa por conta. Criar uma ficha a torna ativa. Excluir a ativa passa o lugar para a mais nova das outras.
  - Limites: 20 fichas por conta, 14 treinos por ficha, 30 exercícios por treino, 20 séries por exercício. Um exercício aparece uma vez em cada treino.
- **Próximo treino (`next`):** na rotação (`SEQUENTIAL`), é o seguinte ao da última sessão salva. Em dias fixos (`FIXED_DAYS`), é o próximo dia com treino em `America/Recife`, e o treino já feito hoje fica para a próxima data.
- **Modelos:** `GET /routine-templates` traz PPL (rotação), Upper/Lower e Full Body (dias fixos). Nada é salvo até a pessoa enviar o modelo como ficha.
- **Começar:** `POST /sessions` (`Idempotency-Key`) com `workoutId`, ou sem ele para o treino livre, que abre vazio. Com outra sessão em andamento, responde 409 `SESSION_IN_PROGRESS`. Depois da confirmação, a tela reenvia com `replacesSessionId`, e a troca acontece em uma transação só.
- **Continuar:** `GET /sessions/current` responde sempre 200, com `session` nula quando não há treino em andamento.
- **Séries planejadas:** já vêm com a carga e as repetições da mesma série na última execução. Sem histórico, a carga é nula e as repetições são o mínimo da ficha. Um exercício escolhido na hora entra com 3 séries de 10.
- **Gravar uma série:** `PUT /sessions/{id}/sets/{setId}` recebe a série inteira, com `done`, e o `If-Match` **da série**. Reenviar o mesmo conteúdo responde 200 com o estado atual, mesmo com a versão antiga: toque repetido e rede instável não duplicam série nem PR, nem geram conflito. Conteúdo diferente sobre versão antiga responde 409. `POST .../exercises/{id}/sets` adiciona uma série e exige `Idempotency-Key`.
- **Adicionar, trocar e tirar exercícios:** muda só a sessão, nunca a ficha. Na troca, as séries feitas ficam no exercício original, e o novo entra logo depois com as que faltavam. Sem série feita, o novo ocupa o lugar.
- **Encerrar:** `POST /sessions/{id}/finish` (`If-Match`) guarda as séries feitas e apaga o que não foi feito. Sem série feita, `outcome` é `DISCARDED` e a sessão some. Reenviar depois de salvar responde o mesmo; depois de descartar, responde 404. A tela deve esperar as séries pendentes antes de encerrar. A sessão trocada por outra termina no horário da última série feita.
- **Corrigir o histórico:** em sessão encerrada dá para corrigir, adicionar e excluir séries e tirar exercícios, mas não adicionar, trocar nem desmarcar. A última série não sai (`SESSION_NEEDS_A_SET`): para isso existe `DELETE /sessions/{id}`.
- **Nota fixa:** `PUT /api/v1/health/exercises/catalog/{id}/note` e `PUT /api/v1/health/exercises/custom/{id}/note`, com `If-Match` (`"0"` na primeira nota do catálogo). É uma por exercício e aparece em toda ficha e sessão.

**PR.** Nada é guardado: 1RM, volume, PR, fadiga e última execução são calculados das séries a cada leitura, em lote. Corrigir ou excluir uma série refaz os PRs dela e das seguintes. Por isso, a tela relê a sessão depois de uma correção: a resposta traz só a série gravada. `record` traz `type`, o valor novo e `previousKg`:

- `FIRST`: a primeira série efetiva com carga do exercício. `previousKg` é nulo e a tela não comemora.
- `WEIGHT`: superou o recorde de carga, mesmo que tenha superado também o de 1RM.
- `ESTIMATED_ONE_REP_MAX`: superou só o 1RM, comparado já arredondado a uma casa.

Série com carga zero (peso do corpo) conta para séries e fadiga, mas não cria nem supera recorde. O “primeiro” vale para a série: na sessão de estreia, uma segunda série mais pesada supera a primeira e é PR.

**Fadiga.** `GET /recovery` traz os 10 grupos, com a sessão que explica o resultado. As séries de um grupo se somam dentro da sessão, e o tempo conta da última série efetiva dele nela. Entre sessões, vale a menor recuperação. As séries feitas do treino em andamento já contam.

- **Arredondamento entre faixas:** o percentual tem uma casa, com metade para cima, e a faixa usa esse valor arredondado para inteiro, também com metade para cima. `35,4%` é Fatigado, `35,5%` é Em recuperação, `79,4%` é Em recuperação e `79,5%` é Pronto. Não há buraco entre as faixas.

**Histórico.** Cada sessão copia o nome do treino e, de cada exercício, o nome, os músculos e o equipamento.

| O que muda | Fichas | Sessões, volume, PR e fadiga |
| --- | --- | --- |
| Editar um exercício customizado | Mostram o exercício novo | Não mudam. A edição vale para as próximas sessões, e os recordes continuam no mesmo exercício |
| Excluir um exercício customizado | O exercício sai de todas | Não mudam, e o treino em andamento segue com ele. Se alguma sessão o usou, a linha fica só como identidade (`deleted_at`), sem nota, link nem fotos, fora da busca e das escolhas. Sem uso, é apagada |
| Editar ou excluir uma ficha | — | Não mudam. A sessão só perde o vínculo com o treino que saiu |
| Corrigir ou excluir uma série ou sessão | A rotação e a última execução acompanham | São recalculados |

### Contrato de progressão, supersets e drop sets (#332)

Acrescenta campos às rotas da #324. As contas seguem as [regras da Fatia 2](2026-12-25-health-slice2-rules.md). Na escrita, campo ausente quer dizer “sem o recurso”, também em uma edição: um cliente antigo que salva a ficha inteira tira a configuração dela.

- **Ficha:** cada exercício aceita `progression` (`rule` `LINEAR` ou `DOUBLE`, `stepKg` e `minRir`, com o padrão quando ausentes), `dropSet` (`sets` `LAST` ou `ALL`, e `drops`, de 1 a 3) e `superset`, um número. Vizinhos com o mesmo número são um superset. Número repetido em outro lugar ou em um exercício só responde 400. A resposta renumera a partir de 1.
- **Cópia na sessão:** progressão, séries planejadas e superset são copiados ao começar. O `dropSet` vira reduções nas séries por fazer. Exercício adicionado ou trocado durante o treino não tem progressão.
- **Sugestão:** cada exercício da sessão traz `suggestion`, nula sem progressão. `outcome` é `PROGRESS`, `HOLD` ou `NO_HISTORY`, e `sets` tem carga e repetições de cada série planejada. `reason` traz `code` (`NO_HISTORY`, `MISSING_SETS`, `BELOW_TARGET`, `LOW_RIR`, `TARGET_REACHED`, `NO_LOAD`), `plannedSets`, `doneSets`, `targetReps`, `minRir` e `setNumbers`, as séries que seguraram a carga, contadas a partir de 1 entre as efetivas de `last`. É calculada na leitura, com o que foi feito antes da sessão, e nunca entra em uma série. Usar é gravar as séries; ignorar fica na tela.
  - Quando mais de um motivo segura a carga, vale a ordem: séries que faltaram, repetições, RIR.
  - Na regra dupla, quem já passou do topo da faixa não recebe um pedido menor. Sem carga, o RIR não muda nada.
- **Ordem e supersets da sessão:** `PUT /sessions/{id}/exercises` (`If-Match` da sessão) recebe todos os exercícios, na ordem nova, com `id` e `superset`. Só vale para o treino em andamento e não muda a ficha. Reenviar o que já está salvo responde 200, mesmo com a versão antiga.
  - Na troca, o novo fica no superset do original. Um superset que fica com um exercício deixa de existir, seja por remoção, pelo fim do treino ou por exclusão do exercício customizado.
  - A ordem da volta e o descanso são da tela, pelas regras 2 a 5 de superset.
- **Drop set:** `drops` traz as reduções da série, `{weightKg, reps}`, na leitura e no `PUT` e `POST` de séries. Carga, repetições e RIR da série são da primeira etapa. A gravação é uma só, com o `If-Match` da série e o reenvio da #324. Mais de 3 reduções, redução que não é mais leve, aquecimento com redução e série feita com redução incompleta respondem 400.
  - **Onde ficam:** em uma coluna JSON da série. As etapas nunca são lidas nem gravadas sem ela, e assim têm a mesma versão, sem consulta a mais nem tabela nova.
  - `volumeKg` soma as etapas em todo lugar. Séries efetivas, fadiga e séries por músculo contam 1. `record`, 1RM e carga máxima usam a primeira etapa. `last.sets` e os pontos da Evolução trazem `drops`.
  - De uma etapa de 0 kg não há para onde reduzir, então a série é preenchida sem as que faltam.

**O que mudar se o dono decidir outra coisa:** o passo e o RIR mínimo padrão são constantes de `Progression`, e quantas séries vale um drop set é `WorkoutSet.effectiveSets`.

**Volta para a versão anterior:** a `V35` só acrescenta colunas anuláveis ou com padrão. A API anterior grava sobre ela, mas ignora as reduções no volume, e salvar uma ficha por ela apaga a configuração. O que ela deixar fora das regras é lido sem erro: superset sem vizinho é nenhum, e redução incompleta soma zero.

### Contrato de alimentos e refeições salvas (#325)

- **Busca:** `GET /api/v1/health/foods?q=` (2 a 100 caracteres) devolve `meals`, com as refeições salvas, e `foods`, nesta ordem: da pessoa (`CUSTOM`), TACO (`TACO`) e Open Food Facts (`OPEN_FOOD_FACTS`). Procura todas as palavras, sem acento, caixa, plural simples nem “de/da/do”. Em cada origem, vem primeiro quem começa com uma das palavras. `q` também aceita um código de barras. Vêm até 10 refeições, 20 alimentos da pessoa, 30 da TACO e 20 do Open Food Facts.
- **Resultado parcial:** com o Open Food Facts fora, lento ou no limite, vêm os dados locais, `partial: true` e `notice` com o aviso. A espera máxima é de 2 segundos.
- **Enquanto a pessoa digita:** use `external=false`, que responde só com o que já está no Oriens. A fonte proíbe busca a cada tecla e bloqueia quem abusa. A chamada completa sai quando a pessoa para ou confirma.
- **Cálculo:** `nutrition` vale para `baseAmount` de `unit` (`100 G`, `100 ML` ou `1 PORTION`). Uma quantidade tem `nutrition × quantity × portion.amount / baseAmount`, com uma casa e metade para cima. A tela arredonda as calorias para inteiro só ao mostrar.
- **Valor ausente:** nutriente nulo é desconhecido, nunca zero. O total soma o que se sabe, e `missing` diz quais nutrientes ficaram incompletos.
- **Porções:** cada uma traz `origin` (`ANVISA`, `ORIENS`, `OPEN_FOOD_FACTS` ou `OWN`), separada da origem dos nutrientes. Lista vazia quer dizer só gramas ou mililitros.
- **Recentes e mais usados (#329):** `GET /foods/recent` devolve `meals`, `foods` e `attributions` no mesmo formato da busca, para escolher sem digitar. Vêm até 20 alimentos e 6 refeições salvas: metade das vagas para os últimos registrados, o resto para os mais usados, sem repetir. Contam os itens das refeições marcadas como comidas no último ano, pelo que a pessoa escolheu. Lançamento rápido e item cuja origem foi excluída ficam fora. As vagas que sobram vão para os alimentos e as refeições mais novos da pessoa. Não há tabela nem botão de favorito, e nada é gravado.
- **Alimento da pessoa:** `GET` (lista paginada) e `POST /foods/custom` (`Idempotency-Key`), `GET`, `PUT` e `DELETE /foods/custom/{id}` (`If-Match`). Os valores são de **uma porção**, descrita em texto livre. As calorias são obrigatórias; os macros não. Ele é medido só em porções.
- **Refeição salva:** `GET` (lista paginada) e `POST /meals` (`Idempotency-Key`), `GET`, `PUT` e `DELETE /meals/{id}` (`If-Match`). Aceita de 1 a 40 alimentos, cada um com `source`, `foodId`, `quantity` e o nome de uma das porções; sem `portion`, a quantidade é em gramas ou mililitros.
- **Base de cada alimento da refeição (#329):** cada item traz `baseAmount` e `baseNutrition`, com o sentido que têm no dia e no cardápio, e os valores do alimento como ele está agora. O editor calcula outra quantidade a partir deles. `portions` traz as porções que o alimento tem agora: a porção guardada no item pode não estar mais entre elas, e salvar assim responde 400.
- **A refeição acompanha o alimento:** mudar um alimento da pessoa muda as calorias da refeição salva. O dia registrado guarda cópia (#326). Excluir um alimento que está em uma refeição responde `422 FOOD_IN_USE`, com o nome dela.
- **Foto:** `PUT /meals/{id}/photo` (multipart, campo `file`) põe ou troca, e `DELETE` remove, com `If-Match`. O link assinado vale 5 minutos.
- **Foto no dia registrado (#326):** a tabela do dia guarda `photo_id` e `photo_type` copiados da refeição, com `user_id`, e entra em `MealPhotoFiles.TABLES`. Com isso, a troca, a exclusão, a limpeza e o link passam a respeitar o dia. Quando o próprio dia deixar de usar a foto, chame `MealPhotoFiles.releaseAfterCommit` depois do flush, com a conta travada.
- **Crédito:** `attributions` traz título, autor, licença e links de cada fonte presente na resposta. A tela **precisa** mostrar.

### Contrato de cardápio, diário, água, Resumo e Evolução (#326)

Cardápio, diário e água ficam em `/api/v1/health/diet`. Resumo e Evolução ficam em `GET /api/v1/health/summary` e `GET /api/v1/health/evolution`. Nenhum `GET` grava.

**Itens.** Um item vem de uma de três formas, no cardápio e no dia: `itemId`, para manter um que já está lá, com outra `quantity` se vier; `source` com `originId`, para um alimento (`CUSTOM`, `TACO`, `OPEN_FOOD_FACTS`) ou uma refeição salva (`SAVED_MEAL`, em refeições inteiras); ou `QUICK` com `nutrition`, só no dia. O item guarda nome, marca, origem, unidade, porção, quantidade, calorias, macros, fibra, os nutrientes que faltam (`missing`), as fontes a creditar e os valores de `baseAmount`. Uma quantidade nova parte sempre desses valores, nunca de um número já arredondado.

- **O cardápio também guarda cópia.** Mudar ou excluir um alimento ou uma refeição salva não muda cardápio nem dia. A exclusão não é barrada pelo cardápio: o item fica, com os valores que tinha e `originId` nulo. Para atualizar, a pessoa escolhe o alimento de novo. `FOOD_IN_USE` continua valendo só para alimento dentro de refeição salva.
- **Crédito:** `attributions` traz as fontes de tudo o que aparece na resposta, também as de dentro de uma refeição salva.
- **Totais:** `intake.nutrition` é nulo quando não há o que somar. `intake.missing` diz quais nutrientes estão incompletos.

**Cardápios.** `GET` e `POST /plans` (`Idempotency-Key`), `GET`, `PUT` e `DELETE /plans/{id}` (`If-Match`). O `PUT` recebe o cardápio inteiro. São até 20 por conta e 40 itens por refeição.

- **Dias da semana:** o dia escolhido sai do cardápio que o tinha, na mesma transação, e a versão desse outro cardápio muda. Um índice único por dia da semana garante a regra no banco. A tela avisa antes de salvar.
- **Refeições e horários:** `BREAKFAST` até 9h, `LUNCH` até 14h, `SNACK` até 17h30, `DINNER` até 21h30 e `SUPPER` até 23h59, como no protótipo.
- **Datas passadas:** ao mudar um cardápio que já valia antes de hoje, a versão que valeu até ontem fica guardada em uma linha própria (`revision_of`). Um cardápio excluído só termina. Assim, cada data passada mostra o cardápio que tinha, também nas refeições sem resposta.

**Dia.** `GET /days/{date}` traz as cinco refeições, o total do que foi comido, a meta, a água e o crédito. Toda escrita devolve o dia inteiro.

- **Versões:** cada refeição tem a sua, que começa em `0` e vai no `If-Match` de `PUT .../meals/{meal}` e `PUT .../meals/{meal}/status`. Toda mudança na resposta, no cardápio do dia ou nos alimentos sobe a versão da refeição uma vez, também quando só os alimentos mudam. A versão do dia, soma das cinco, vai no `If-Match` de `PUT .../plan`.
- **Resposta (`status`):** enviar a resposta que a refeição já tem não muda nada, com qualquer versão. Marcar uma refeição sem alimento responde 422 `MEAL_EMPTY`. Ao desmarcar, a refeição sem ajuste volta a seguir o cardápio, e a ajustada mantém os alimentos. Uma refeição ajustada que ficou vazia também volta ao cardápio.
- **Ajuste:** o `PUT` da refeição recebe todos os itens. Lista vazia vira “Não comi”. `POST .../items` (`Idempotency-Key`) acrescenta um. Em refeição vazia ou pulada, o que entra já conta como comido.
- **Trocar o cardápio do dia:** as refeições pendentes, também as ajustadas, passam para o novo; as respondidas ficam. Escolher o do dia da semana desfaz a troca. Vale também para dias futuros. Em um dia anterior ao começo do cardápio, o dia recebe uma cópia das cinco refeições. Editar ou excluir o cardápio não muda essa cópia, e desmarcar a mantém. Só a refeição que a pessoa esvaziou recebe, ao ser desmarcada, uma cópia nova do cardápio como ele está.
- **Futuro:** responder, ajustar ou registrar água em dia futuro responde 422 `DATE_IN_FUTURE`.
- **Refeições sem check:** `GET /pending-meals` traz as refeições previstas dos últimos 30 dias cujo horário passou, por data, da mais recente para a mais antiga.
- **Água:** `POST /days/{date}/water` (`Idempotency-Key`, de 1 a 5.000 ml) e `DELETE /water/{id}`. O registro nunca muda, então não tem versão. `totalMl` é nulo sem registro.

**Histórico das metas.** `health_daily_goal` guarda o resultado do plano (calorias, proteína, carboidrato, gordura, fibra e água) e o dia, em `America/Recife`, em que passou a valer. O `PUT /profile` grava na mesma transação; duas edições no mesmo dia deixam uma linha, a última. Cada dia usa a meta em vigor nele, e os dias antes da primeira não têm meta. Um perfil completo de antes do histórico vale desde o dia em que foi calculado (`plannedOn`), e a primeira edição grava essa linha.

**Resumo.** `days` traz os últimos 7 dias, e o último é hoje, com comida, água, tendência, meta, treinos e `progress`. Vêm também a fadiga, o próximo treino, a última pesagem, o ritmo semanal e a média.

- **Metas do dia:** `scorePercent` é a média de treino, proteína e água, cada um até 100%. Sem registro, proteína e água valem zero na média, mas o percentual delas vem nulo. O treino só entra quando há sessão no dia ou quando um treino de dias fixos está previsto para hoje. Na rotação, que não tem data, e nos dias passados sem treino, ele não conta contra a pessoa.

**Evolução.** Aceita até 366 dias, 90 por padrão, e termina no máximo hoje. `points` tem todos os dias do período, então todas as séries usam as mesmas datas. Vêm também metas, média, peso, sessões, séries por músculo, evolução por exercício e PRs. Cada item de `records` traz `source` e `id` do exercício, os mesmos de `exercises[].exercise` (#330), porque o nome é o que ele tinha naquele dia. Só treinos encerrados entram, no dia em que começaram.

- **Média:** usa só dias encerrados com refeição marcada, então hoje fica fora, como no protótipo. Cada nutriente usa os dias que o informam, e `missing` aponta os incompletos.

## Decisões que exigem aprovação

| Decisão | Proposta | Estado |
| --- | --- | --- |
| Novo contexto visual no rail | Adicionar **Saúde** (`/health`) com ícone `Barbell` (Phosphor `fill`) e 4 itens na sidebar (`Resumo`, `Treinos`, `Dieta`, `Evolução`) | Aprovada no brainstorm em 25/12/2026 e no protótipo em 28/12/2026 (#321); implementação na #327 |
| Novo schema Flyway (`health_*`) | Criar tabelas isoladas a partir de `V30` para catálogo/treinos/dieta/peso + índice único parcial para sessão ativa | Aprovado pelo dono em 28/12/2026, conforme esta spec, para as tarefas #322 a #330 |
| Contrato público `/api/v1/health/**` | Novo conjunto de endpoints sob `/api/v1/health/**` com Problem Details, `If-Match` e `Idempotency-Key` | Aprovado pelo dono em 28/12/2026, conforme esta spec, para as tarefas #322 a #330 |
| Primeiros passos e tour | Campos do perfil em `health_profile` (sexo, data de nascimento, altura, atividade, objetivo, meta, ritmo e calorias manuais) e registro de que o convite já foi visto | Fluxo pedido pelo dono em 27/12/2026; fórmula, limites e schema aprovados em 28/12/2026, conforme esta spec |
| Rosa e azul na escolha do sexo | Usar `--label-blue`, que já existe, e criar `--label-pink` (claro e escuro) no design system | Pedido pelo dono em 27/12/2026; no protótipo o rosa é local. Token `--label-pink` aprovado em 28/12/2026; criação na #327 |
| Dieta por cardápio fixo com check | Tabelas `health_meal_plan`, `health_meal_plan_item` e `health_meal_day` (cardápio, situação e ajuste por refeição e data), com vigência que preserve as datas passadas | Fluxo aprovado pelo dono em 27/12/2026; schema e rotas aprovados em 28/12/2026, conforme esta spec; implementação na #326 |
| Refeições salvas com foto | Tabelas `health_saved_meal` e `health_saved_meal_item`, com arquivo de imagem privado no volume de uploads | Fluxo aprovado pelo dono em 27/12/2026; schema, rotas e foto aprovados em 28/12/2026, conforme esta spec. Definido na #325 em 31/12/2026: o mesmo limite e a mesma validação de `ImageUploads` (2 MB), como nas fotos de exercício |
| Fotos do exercício customizado | Até duas imagens privadas por exercício em `health_custom_exercise`, no volume de uploads | Pedido do dono em 27/12/2026; schema, rotas e fotos aprovados em 28/12/2026, conforme esta spec. Definido na #323 em 31/12/2026: o mesmo limite e a mesma validação de `ImageUploads` (2 MB), sem limite novo. A foto existe enquanto o exercício existir e sai na troca, na remoção e na exclusão da conta |
| Aviso de refeição sem check | Consulta somente leitura das refeições pendentes, consumida pela nova central de notificações | Fluxo aprovado em 27/12/2026; depende da central refeita, ainda sem tarefa |
| Fonte licenciada de exercícios e mídias | [Open Exercises Dataset](https://github.com/laurentwu/open-exercises-dataset), de Laurent Wu, no commit `02e4fd1`: 165 exercícios traduzidos e animações reduzidas, servidos pelo Oriens, com crédito na API | **Licença CC BY 4.0 confirmada em 31/12/2026** (#323), com texto, origem das imagens e crédito no [guia do catálogo](../guides/exercise-catalog.md). As imagens do `free-exercise-db` estão vetadas |
| Base nutricional brasileira (TACO + Open Food Facts BR) | Carga da TACO (UNICAMP) no PostgreSQL, porções da IN Anvisa 75/2020 e do protótipo, e adapter do Open Food Facts com snapshot em tabela própria | **Aprovada em 31/12/2026 (#325).** TACO liberada com citação da fonte. Open Food Facts aprovado pelo dono só para os dados (ODbL), sem imagens, separado das outras fontes e com crédito visível. **TBCA proibida.** [Licenças e condições](../guides/food-catalog.md#licenças) |
| Fatia 2: visual (#332 e #333) | Ficha com progressão, superset e drop set; sugestão no treino ao vivo; histórico; cardio em Treinos; medidas em Evolução, com nova aba no celular. Capturas `43-*` em `docs/screenshots/health/` | **Aguardando aprovação do dono** |
| Fatia 2: regras de contagem | [Regras e exemplos](2026-12-25-health-slice2-rules.md) de superset, drop set, progressão, cardio e medidas. Nenhum número já registrado muda | **Aguardando aprovação do dono** |
| Fatia 2: RIR mínimo para subir a carga | Padrão 1, ajustável por exercício; falha vale RIR 0 ([regras](2026-12-25-health-slice2-rules.md#decisões-do-dono)) | **Aguardando aprovação do dono** |
| Fatia 2: contagem do drop set | 1 série efetiva, volume de todas as etapas e recorde só da primeira | **Aguardando aprovação do dono** |
| Fatia 2: cardio nos dias treinados | Não contar no Resumo nem no mapa de 52 semanas | **Aguardando aprovação do dono** |
| Fatia 2: modalidades de cardio | Lista fixa de 9, com “Outro” e sem texto livre | **Aguardando aprovação do dono** |
| Fatia 2: braço e coxa | Uma medida de cada, sem separar os lados | **Aguardando aprovação do dono** |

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
| #321 | Protótipo visual navegável desktop + mobile (`prototypes/saude/`) | Protótipo navegável em `docs/plans/prototypes/saude/` cobrindo desktop (`1440px`) e mobile (`390px`), temas claro e escuro, para `Resumo` (com boneco anatômico de fadiga frente/costas), `Treinos` (fichas, biblioteca com modal de demonstração e **modo treino ao vivo**), `Dieta` (cardápios fixos com check por refeição, ajuste do dia, busca BR, refeições salvas com foto e Quick-Add) e `Evolução` (gráfico mestre cruzado, PRs e volume por músculo). **Portão de aprovação visual antes da UI.** | Etapa inicial |
| #322 | Fundação Saúde: perfil físico, metas e peso de tendência EWMA | Pacote isolado `health/` (*ports & adapters*), migração `V30__health_foundation.sql`, perfil/metas (`health_profile`) com o cálculo e os limites dos primeiros passos, pesagens (`health_weight_log`), cálculo determinístico de **peso de tendência EWMA** e ritmo semanal, rotas `/api/v1/health/profile` e `/api/v1/health/weights`, posse `WorkOwner` (404), `@Version`/`If-Match`, `Idempotency-Key`, testes PostgreSQL, exclusão completa de conta e atualização de [inventário de dados pessoais](../data-inventory.md). | Etapa inicial (após aprovar schema/contrato) |
| #323 | Catálogo de exercícios com demonstração visual e exercícios customizados | Fonte aberta licenciada definida e validada, migração `health_exercise_catalog` e `health_custom_exercise` (músculo primário obrigatório + secundários), carga idempotente, busca/filtros por músculo e equipamento, CRUD de exercícios customizados (com link opcional e até duas fotos privadas, início e fim) e testes PostgreSQL (404 entre usuários). | #322 |
| #324 | Fichas/rotinas, treino ao vivo, PR automático e motor de fadiga muscular | Migrações de rotinas (rotação sequencial ou dias fixos + templates PPL/UL/FB), sessões (índice único parcial garantindo 1 sessão `IN_PROGRESS` por usuário) e séries (`WARMUP`/`WORKING`/`FAILURE`, carga, reps, RIR opcional); última execução em lote (sem N+1); 1RM (Epley) + PR automático por carga e por 1RM, com o recorde anterior na resposta; serviço determinístico do **boneco de fadiga muscular** (`0–35%`, `36–79%`, `80–100%`) validado com os exemplos desta spec. | #323 |
| #325 | Base nutricional BR (TACO local + Open Food Facts BR) e refeições salvas | Migração `health_food_catalog`, carga local idempotente da tabela brasileira (com porções caseiras BR), porta `FoodCatalogProvider` + adapter `OpenFoodFactsBrProvider` com cache Caffeine, snapshot e degradação graciosa (testes offline com fixtures), CRUD de `health_food_custom` e de `health_saved_meal` com alimentos e foto privada opcional, e busca unificada ranqueada (`Meus → TACO → Open Food Facts BR`). | #322 |
| #326 | Diário alimentar, água e APIs agregadas de Resumo e Evolução | Migrações `health_meal_plan`, `health_meal_plan_item`, `health_meal_day`, `health_nutrition_entry` (snapshot imutável de kcal/macros) e `health_water_log`; CRUD de cardápios por dia da semana, dia montado a partir do cardápio, check/“Não comi”, ajuste e troca só do dia, consulta de refeições sem check, lançar refeição salva, Quick-Add de macros e água; endpoints em lote `/api/v1/health/summary` (hoje + fadiga + pulso 7d) e `/api/v1/health/evolution` (peso × dieta ignorando dias sem log × força/volume + PRs + séries por músculo), sem N+1 e cobertos por testes PostgreSQL. | #324, #325 |
| #327 | UI: Contexto Saúde (`Barbell`), Resumo e Boneco Anatômico de Fadiga | Novo contexto **Saúde** no rail (`app-contexts.ts`, ícone `Barbell` Phosphor `fill`, 4 itens na sidebar); tela **Resumo** (`/health`) em paridade com o protótipo (cards Hoje com UX anti-culpa, **boneco anatômico SVG interativo frente/costas** em claro/escuro, `+ Pesar`, água `+250/+500 ml` e pulso 7d); **primeiros passos** e **tour pelas abas** (o tour só inclui as abas já entregues); estados vazio/loading/erro, teclado/ARIA e regressão visual Playwright (desktop + mobile). | #321, #326 |
| #328 | UI: Treinos, Biblioteca com Demonstração e Modo Treino ao Vivo | Tela **Treinos** (`/health/workouts`) com fichas, histórico e biblioteca com drawer/modal de demonstração visual + cadastro de exercício customizado; tela focada **Modo Treino ao Vivo** (`/health/workouts/live/:sessionId`) com última carga, 1 toque por série, W/T/F, RIR opcional, timer flutuante (`-15s/+15s/Pular`), substituição rápida, PR em tempo real com comemoração animada no recorde de carga, Screen Wake Lock, recuperação de sessão aberta e regressão visual Playwright. | #327 |
| #329 | UI: Dieta (Cardápios Fixos com Check, Busca BR, Refeições Salvas e Quick-Add) | Tela **Dieta** (`/health/nutrition`) com seletor de data, topo anti-culpa de calorias/macros + água, refeições do cardápio com check em 1 toque, “Não comi”, trocar/tirar/adicionar só no dia, editor de cardápios por dia da semana, fluxo `+ Adicionar` (recentes/favoritos já abertos, busca BR com porções caseiras e preview ao vivo), criar e editar refeições com foto, Quick-Add, alimento customizado e regressão visual Playwright (desktop + mobile). | #327 |
| #330 | UI: Evolução Unificada (Treino × Dieta × Peso, PRs e Volume) | Tela **Evolução** (`/health/evolution`) com períodos (`14d/30d/90d/6m/1a`), gráfico principal em três faixas alinhadas (peso, calorias contra a meta e volume), com o mesmo dia em foco nas três, síntese determinística, progresso por exercício/1RM/PRs, barras de séries efetivas por músculo, histórico editável de peso + meta física, **Editar metas** e suíte E2E/visual encerrando o MVP. | #328, #329 |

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
- Portões de aprovação: protótipo visual desktop/mobile, aprovado em 28/12/2026, schema, contratos, fórmula e fotos, aprovados em 28/12/2026, licença do catálogo de exercícios, confirmada em 31/12/2026, e licença da base BR, confirmada em 31/12/2026.
- Encerramento: cada PR completo vai para a `main` por squash; funcionalidades ainda incompletas entram atrás de flag de ambiente ou em fatias completas por PR.

## Validação e evidência

- **Documentação:** `python3 -B scripts/check-docs-links.py` e `python3 -B -m unittest discover -s scripts/tests -p 'test_check_docs_links.py' -v` ([validação](../README.md#validação)).
- **Verificação mínima suficiente por camada** ([setup e testes](../guides/setup.md)):
  - **API:** testes de integração em PostgreSQL (Testcontainers) cobrindo posse `WorkOwner` (404 entre usuários), ausência de N+1, concorrência (`If-Match` e sessão única ativa), `Idempotency-Key`, cálculo de 1RM/PR, algoritmo de fadiga muscular, cardápio por dia da semana (check, ajuste e preservação de datas passadas), snapshot nutricional e peso de tendência EWMA.
  - **Cliente:** testes unitários (Vitest) para cálculos puros de UI/formulários, typecheck/lint/build com Bun e **regressão visual + E2E Playwright** cobrindo desktop (`1440px`) e mobile (`390px`) em modo claro e escuro para `Resumo` (incluindo boneco de fadiga), `Treinos` (incluindo modo ao vivo), `Dieta` e `Evolução`.
- **Evidência:** registrar comandos, resultados e capturas em `docs/plans/2026-12-25-health-evidence.md` ao longo da entrega.
