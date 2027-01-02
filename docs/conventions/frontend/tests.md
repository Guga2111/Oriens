# Acessibilidade e testes do cliente

Use Vitest, Testing Library e Playwright. Consulte os [comandos de execução](../../guides/setup.md#cliente).

## Acessibilidade

Mínimo para todo componente:
- Operável só com teclado; foco visível (`ring-ring`); ordem de foco lógica; `Esc` fecha sobreposições.
- Todo controle com nome acessível (`Label` associado, `aria-label` em botão só de ícone, `sr-only` quando
  necessário).
- Contraste AA entre os pares de tokens nos dois temas, incluindo os estados interativos.
- Sem informação só por cor (status com texto/ícone além da cor).
- Atualizações assíncronas relevantes com `role="status"`/`aria-live`; erros com `role="alert"`.
- Respeite `prefers-reduced-motion` em animações próprias.

## Testes

- **Vitest + Testing Library** em `src/__tests__/`: teste comportamento visível (papel, nome acessível, texto),
  não detalhes de implementação. Prefira `getByRole('button', { name: … })` a `getByTestId`.
- Toda regra em `lib/` tem teste unitário.
- Componente com estado de carregando/vazio/erro tem teste dos três.
- Bug corrigido ganha teste que falhava antes.
- **Playwright** (`e2e/`) para fluxos ponta a ponta críticos (criar/editar/concluir tarefa, projeto, financeiro).
  `e2e/smoke.spec.ts` roda em todo PR no [ambiente efêmero](../../guides/e2e-environment.md): mantenha-o curto.
  Cenário que só precisa de conta isolada abre a sessão com `openSession`; login pela tela gasta o limite do Nginx.
- Rode `bun run lint && bun run test` antes de abrir PR.

## Verificação automática de acessibilidade

[`e2e/accessibility/`](../../../apps/client/e2e/accessibility/screens.spec.ts) abre as telas principais com a API
simulada da regressão visual e roda o axe com as regras WCAG 2.0, 2.1 e 2.2, níveis A e AA. Cada tela é analisada
com dados: tema claro em 390, 768 e 1440 px, e escuro só em 1440 px, para o job `a11y` do CI não atrasar o `test-visual`.

```sh
bun run playwright install chromium   # só na primeira vez
bun run test:a11y
bun run test:a11y --project=390-light -g "hábitos"
```

Não precisa de Docker nem da API: nada é comparado por imagem. Tela nova importante entra em `screens`, com um
`open` que só termina quando os dados dela aparecem.

**Ler uma falha.** "Violações novas" traz a regra, o seletor, o HTML do elemento e o link da explicação. Reproduza
com `--project` e `-g` e corrija na origem: rótulo, nome acessível, ARIA ou foco. No CI, o artefato
`playwright-a11y` tem o relatório e a captura da tela.

**Exceções.** Ficam em [`exceptions.ts`](../../../apps/client/e2e/accessibility/exceptions.ts), por regra, tela e
elemento, com motivo; nunca desligue uma regra para todas as telas. Só cabem quando corrigir muda cor, token,
tamanho, layout ou interação, e o dono precisa decidir. "Exceções que não ocorrem mais" pede para apagar a linha.

**O que o axe não cobre.** Ele não usa o teclado, não ouve o leitor de tela e não julga se um rótulo faz sentido.
Também não testa estados que a tela não mostrou, como hover, foco e erro, nem mede contraste sobre imagem ou
gradiente. Confira esses pontos à mão, com a lista de [Acessibilidade](#acessibilidade).

Use a [regressão visual](../../guides/visual-regression.md) para comparar
a renderização em temas e viewports fixos. Os [exemplos do design system](design-system-examples.md#reproduzir-em-claro-e-escuro)
indicam os cenários de referência para ações, formulários e o quadro.
