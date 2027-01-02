# Dívida conhecida

Consulte o registro da camada afetada para evitar repetir padrões legados.

## API

Código anterior aos padrões acima. **Não use como modelo.** Corrigir exige tarefa própria (com testes de
IDOR), porque muda contrato com o front.

| Onde | Problema | Risco |
|---|---|---|
| `AccountDeletion` | O único administrador pode excluir a própria conta e deixar o sistema sem administrador. A troca de papel já recusa esse caso (`409 LAST_ADMIN`, tarefa #341) | Médio |
| `UserServiceImpl`, escritas de perfil | `User` não tem `@Version`, e telefone, preferências e avatar regravam a linha inteira. Uma troca de papel concluída entre a leitura e a gravação é desfeita, o que pode devolver ou retirar o papel de administrador | Médio |
| `SupportTicketServiceImpl` | `getDashboardStats` carrega todos os chamados para calcular contagens em Java | Médio |
| `UserCommands.Register` | Sem senha mínima. É regra de autenticação e depende de decisão do dono | Baixo |
| `apps/api/dependency-check-suppressions.xml` | Quatro CVEs reais (CVE-2026-71290, CVE-2026-64607, CVE-2026-54399, CVE-2026-54428) em `httpclient5` 5.5.1, `httpcore5` 5.3.6 e `httpcore5-h2` 5.3.6 (seis entradas), embutidos no `docker-java-transport-zerodep` 3.7.1 que o Testcontainers usa só em teste, aceitos por decisão de Security ([#115](https://github.com/Guga2111/Oriens/pull/115#issuecomment-7333464436)) até 2027-01-31. Dono: Geralt; revisão em 2027-01-15. Remover quando o docker-java ou o Testcontainers trouxer `httpclient5` ≥ 5.6.4 e `httpcore5` corrigido | Baixo (só teste, socket local) |
| CI `test-api` e `postgres-tests.sh` | A lista das classes `McpP2/P3/P4PostgresTest` fica em dois lugares (exclusão em `checks.yml:45`, inclusão no script). Corrigir na próxima mudança de workflow, que depende do CEO | Baixo |

**Resolvido em 2027-01-01** (tarefa #341): rebaixar o único administrador responde `409 LAST_ADMIN`, também com dois
pedidos simultâneos (`LastAdminPostgresTest`); o cadastro valida o e-mail e usa a regra E.164 do `PATCH /user/{id}`; e
`ProjectServiceImpl` e `ProjectService` saíram, com os DTOs, exceções e consultas que só eles usavam.

**Resolvido em 2026-12-24** (tarefa #178, G2): `GlobalExceptionHandler` e `ErrorResponse` saíram, e todo erro
responde Problem Details por `WorkExceptionHandler` ([ADR 017](../decisions/017-erros-em-problem-details.md)),
inclusive a falha de armazenamento do avatar. `ApiProblemPostgresTest` cobre o contrato num Tomcat real.

**Resolvido em 2026-12-01** (tarefa #179, PRs #102 a #104): nenhum controller devolve ou recebe entidade JPA
nem `Page`; `ControllerContractTest` falha se isso voltar. Duas **quebras intencionais de contrato**, aprovadas
pelo COO, porque expunham dados pessoais e tarefas de outros usuários: os itens de `GET /notifications/user/{id}`
perderam `user` (o usuário inteiro, com e-mail, telefone, role e preferências), e as respostas de usuário
(`GET /user/{id}`, `GET /user?email=`, `PATCH /user/{id}`, `GET /user/admin/all-users` e a troca de role)
perderam `tasks` (todas as tarefas do usuário; na lista de admin, as de todos). Os demais campos mantêm nome,
valor e ordem. Nenhum consumidor do client ou do MCP lia esses campos. `spring.jpa.open-in-view=false` em todos
os perfis, com `OpenInViewPostgresTest` chamando as rotas GET do contrato sem sessão aberta.

**Resolvido em 2026-11-16** (branch `fix/security-and-ui-conventions`): IDOR em `UserController`
(perfil, preferências, avatar, exclusão e busca por e-mail), `NotificationController` e `SupportController`,
e as ações de admin de suporte sem `@PreAuthorize`. As rotas agora passam por `WorkOwner` (404 para recurso
alheio) e por `WorkExceptionHandler`, com testes em `UserControllerOwnershipTest` e
`NotificationSupportAccessTest`. Use esses testes como modelo.

**Resolvido em 2026-11-19** (branch `fix/avatar-upload-allowlist`): upload de avatar e de imagem de projeto
passam por `ImageUploads` (só JPG/PNG/GIF/WebP, conferidos pela assinatura do conteúdo; SVG/HTML recusados
com 422), e `/profile-pictures/**` e `/projects-pictures/**` só servem essas extensões, de modo que arquivos
gravados antes da correção deixam de ser servidos. `System.out.println` removido do `MvcConfig`. Testes em
`ImageUploadsTest` e `ProfilePictureUploadTest`.


**Resolvido em 2026-11-25** (branch `fix/mcp-p3-product-date`): entre 00h e 03h UTC, quatro testes de finanças do `McpP3PostgresTest` falhavam no CI. Os testes calculavam hoje com `LocalDate.now()`, no fuso da JVM (UTC nos runners), enquanto o domínio usa o fuso do produto. Agora usam `LocalDate.now(ProductClockConfiguration.ZONE)`. Em teste que compara datas com o domínio, use o fuso do produto, nunca o da JVM.

**Resolvido em 2026-12-26** (tarefa #213): os testes desligavam os jobs com uma propriedade que não existe no
Spring Boot, e os `@Scheduled` rodavam nos contextos de teste. `SchedulingConfiguration` liga os jobs por padrão, e
os testes os desligam em um lugar só ([jobs agendados nos testes](backend/tests.md#jobs-agendados)).

## Cliente

Levantamento de 2026-11-16 (fora de `components/ui/`). Não copie estes padrões; ao tocar no arquivo por
outro motivo, não amplie o problema.

| Onde | Problema |
|---|---|
| `components/layout/AppSidebar.tsx` (`#ccc`), `components/projects/CreateProjectDialog.tsx` (`#808080`) | Cor padrão de dado como literal → constante nomeada em `lib/` |
| Vários (`max-w-[1120px]`, `max-w-[640px]`, `min-[1100px]:`, `min-w-[8rem]`, `xl:grid-cols-[…]`…) | Medidas arbitrárias repetidas → tokens |
| 19 usos de `style={{…}}` | Revisar quais são estáticos |
| `services/settingsService.ts`, `TaskRow`, `FinancialPage`, `SignLoginPage`, contextos | `console.error` deixado no código |
| `components/statistics/ActivityStreak.tsx` | `title=""` usado como tooltip → `Tooltip` |
| `@playwright/test` fixo em 1.65.0, sem `^` | Subir exige trocar a imagem e o digest em `.github/workflows/visual.yml` e no [guia visual](../guides/visual-regression.md), e conferir ou regerar as baselines no mesmo PR: com a imagem antiga, o `test-visual` falha inteiro por falta do navegador (PR #217). Depende do dono, por mudar workflow (tarefa #343) |
| `@vitejs/plugin-react-swc` | Sem plugins SWC em uso, ele recomenda no terminal trocar para `@vitejs/plugin-react`, mais rápido no Vite 8. É só um aviso. A troca é dependência nova e depende do dono (tarefa #344) |
| `@radix-ui/*` retidos nas versões do lock de 2027-01-02 (`react-dialog` 1.1.14, `react-dismissable-layer` 1.1.10) | Desde o `react-dialog` 1.1.17, o clique fora só fecha o painel depois do clique e desfaz o que ele fez: abrir outra tarefa, navegar pelo menu lateral ou reabrir o menu do celular ([radix-ui/primitives#4494](https://github.com/radix-ui/primitives/issues/4494), sem versão corrigida). Suba todos juntos, pois duas cópias do `dismissable-layer` quebram o `Esc` em camadas. A correção proposta na issue mantém o adiamento com o painel aberto e pode resolver só o menu, então quem libera são os testes. Condição: versão corrigida e verdes os testes de [`project-board.spec.ts`](../../apps/client/e2e/visual/project-board.spec.ts) (“com a tarefa aberta, clicar em…”) e de [`area-menu.spec.ts`](../../apps/client/e2e/visual/area-menu.spec.ts) (“o menu reabre logo depois de fechar”). O `ToggleGroup` novo também troca o papel `group` por `radiogroup`, e há testes que buscam `group` (tarefa #343) |
| Contraste dos dias do mês vizinho no [`Calendar`](../../apps/client/src/components/ui/calendar.tsx) | Ficam a 50% de opacidade e não atingem 4,5:1. Exceção em [`exceptions.ts`](../../apps/client/e2e/accessibility/exceptions.ts). Corrigir muda o tom em todos os calendários: pede decisão de visual. |
| `react-hooks/set-state-in-effect`: 8 avisos em 8 arquivos (2027-01-02), listados em [`eslint.config.js`](../../apps/client/eslint.config.js). No resto do cliente a regra é erro | Busca manual em efeito, a trocar por TanStack Query: `NotificationBell`, `RecurringManagementDialog`, `TagManagementDialog` e `FinancialEntriesPage`. Preferências da conta lidas do `localStorage`: `SettingsContext`. Script externo: `useGoogleMapsScript`. Medição do alvo na tela: `GuidedTour`. Sem uso: `carousel`. Ao corrigir um, tire-o da lista (tarefa #345) |
| `tsconfig.app.json` | `strict: false`, `noImplicitAny: false` |
| `src/__tests__/` (10 arquivos, 33 erros em 2026-12-01) | Fixtures fora dos tipos; por isso o `tsc` do `lint` exclui os testes |
| `api/schema.ts` (`Schema<'X'>`) | O contrato não marca `nullable`, e o `Required` apaga o `\| null` em `Streak`, `TaskDeletion.previousPlannedDate`, `ProjectActivityView` e `MovementInput.description`; vale ao ligar `strictNullChecks` |
| `docs/contracts/openapi.json` | Records homônimos colapsam num schema só (`Summary`, `Patch`, `Input`); não use esses nomes como alias no cliente |
| `src/__tests__/task-labels.test.tsx`, `project-detail-a9-dialogs.test.tsx` | Instáveis sob carga (timeout de 5 s) |
| Provas de navegador opcionais (`P5_BROWSER_PROOF`, `LABEL_BROWSER_PROOF`, `MCP_P3_BROWSER_PROOF`) | Desatualizadas pela UI: a tarefa abre no painel de detalhes, sem `#task-planned`, e o Financeiro lista lançamentos fora do resumo. Entram pela sessão em cookie (#196, PR5); `task-labels` e `statistics` ainda fixam o Brave do macOS |

**Resolvido em 2026-11-16** (branch `fix/security-and-ui-conventions`): regras de [ESLint](frontend/design-tokens.md#cores-só-tokens-semânticos); migração de
todos os `<button>`, `<input>`, `<select>`, `<label>` e `<table>` crus para shadcn (restam só as duas exceções
documentadas no [guia shadcn](frontend/components.md#quando-o-componente-não-existe)); `<a href="/terms">` → `Link`; cor padrão de tag em `DEFAULT_TAG_COLOR`; `console.error`
removido de `services/api.ts`.

## Exceções de complexidade

O [limite por função](clean-code.md#complexidade-ciclomática) é 20. A exceção vale
para a função inventariada. Remova a entrada ou diretiva quando a função atingir
o limite. Toda nova exceção exige justificativa e revisão de código.

### API

A equipe mantenedora da API é dona das sete exceções. A
[lista verificada pelo Maven](../../apps/api/src/test/resources/complexity-baseline.tsv)
registra o teto e identifica cada método por arquivo e assinatura. A exceção de
`FinancialEntryServiceImpl` cobre apenas a primeira lambda de `write`.

| Função | Teto da exceção |
|---|---:|
| `McpScopes.validate` | 22 |
| `McpWorkTools.validate` | 42 |
| `McpWorkTools.mutate` | 58 |
| `FinancialEntryServiceImpl.write`, primeira lambda | 24 |
| `ProjectWorkService.patchTask` | 56 |
| `TaskAttachmentService.mediaType` | 22 |
| `TaskDescriptionCodec.Validation.node` | 24 |

### Cliente

A equipe mantenedora do cliente é dona das 19 exceções. Cada diretiva do ESLint
cobre a linha de declaração da função. A pontuação registra a medição de origem
e serve de referência para a revisão de alterações na função.

| Arquivo | Função | Pontuação de origem |
|---|---|---:|
| [ActivityStreak.tsx](../../apps/client/src/components/statistics/ActivityStreak.tsx) | `ActivityStreak` | 24 |
| [BoardSettings.tsx](../../apps/client/src/components/projects/BoardSettings.tsx) | `BoardSettings` | 27 |
| [BoardTask.tsx](../../apps/client/src/components/projects/BoardTask.tsx) | `BoardTask` | 21 |
| [CreateEntryDialog.tsx](../../apps/client/src/components/financial/CreateEntryDialog.tsx) | `CreateEntryDialog` | 36 |
| [CreateProjectDialog.tsx](../../apps/client/src/components/projects/CreateProjectDialog.tsx) | `CreateProjectDialog` | 27 |
| [DashboardPage.tsx](../../apps/client/src/pages/DashboardPage.tsx) | `DashboardPage` | 39 |
| [descriptionBlocks.tsx](../../apps/client/src/components/tasks/description/descriptionBlocks.tsx) | `MediaBlock` | 23 |
| [EditEntryDialog.tsx](../../apps/client/src/components/financial/EditEntryDialog.tsx) | `EditEntryDialog` | 38 |
| [FinancialInvestmentsPage.tsx](../../apps/client/src/pages/FinancialInvestmentsPage.tsx) | `FinancialInvestmentsPage` | 22 |
| [HabitAnalysis.tsx](../../apps/client/src/components/statistics/HabitAnalysis.tsx) | `HabitEditor` | 41 |
| [MovementDialog.tsx](../../apps/client/src/components/financial/investments/MovementDialog.tsx) | `MovementForm` | 26 |
| [ObjectiveDetails.tsx](../../apps/client/src/components/projects/ObjectiveDetails.tsx) | `ObjectiveDetails` | 28 |
| [ProjectCard.tsx](../../apps/client/src/components/projects/ProjectCard.tsx) | `ProjectCard` | 51 |
| [ProjectDetailPage.tsx](../../apps/client/src/pages/ProjectDetailPage.tsx) | `ProjectDetail` | 59 |
| [ProjectObjectives.tsx](../../apps/client/src/components/projects/ProjectObjectives.tsx) | `ProjectObjectives` | 25 |
| [TaskDescriptionSection.tsx](../../apps/client/src/components/tasks/description/TaskDescriptionSection.tsx) | `TaskDescriptionSection` | 33 |
| [TaskEditor.tsx](../../apps/client/src/components/tasks/TaskEditor.tsx) | `TaskEditorForm` | 89 |
| [TaskEditor.tsx](../../apps/client/src/components/tasks/TaskEditor.tsx) | `TaskEditorForm.save` | 36 |
| [TimelineGroup.tsx](../../apps/client/src/components/projects/timeline/TimelineGroup.tsx) | `TimelineGroup` | 27 |
