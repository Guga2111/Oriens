export interface AccessibilityException {
  rule: string;
  screen: string;
  /** CSS selector of the accepted elements: the same rule on any other element of the screen still fails. */
  elements: string;
  /** Playwright projects where it occurs; omitted, it must occur in all of them. */
  projects?: string[];
  /** Set when the font rendering of one system decides whether axe reports it. */
  platform?: NodeJS.Platform;
  reason: string;
}

const DARK = ["desktop-dark"];
const DESTRUCTIVE = "No escuro, --destructive-foreground sobre --destructive dá 2,49:1. Corrigir muda um token de cor.";

export const exceptions: AccessibilityException[] = [
  { rule: "color-contrast", screen: "configurações", elements: "button.bg-destructive", projects: DARK, reason: DESTRUCTIVE },
  { rule: "color-contrast", screen: "diálogo: conectar via MCP", elements: "button.bg-destructive", projects: DARK,
    reason: `${DESTRUCTIVE} É o botão de Configurações, atrás do diálogo.` },
  { rule: "color-contrast", screen: "diálogo: gerenciar conexão MCP", elements: "button.bg-destructive", projects: DARK,
    reason: `${DESTRUCTIVE} É o botão de Configurações, atrás do diálogo.` },
  { rule: "color-contrast", screen: "admin: suporte", elements: ".bg-destructive", projects: DARK,
    reason: `${DESTRUCTIVE} É o selo de prioridade.` },
  { rule: "color-contrast", screen: "lazer", elements: ".text-negative", projects: ["768-light"], platform: "darwin",
    reason: "A 768 px o selo de variação não cabe no indicador e é cortado pelo vizinho; no macOS o axe mede contra a borda. Corrigir muda o layout." },
  { rule: "target-size", screen: "hábitos", elements: "button.size-5",
    reason: "Os dias da faixa de 14 dias têm 20 px, abaixo dos 24 px do critério 2.5.8. Corrigir muda tamanho e layout." },
  { rule: "link-in-text-block", screen: "cadastro", elements: 'a[href="/terms"]',
    reason: "O link dos Termos só se distingue do texto pela cor. Corrigir exige sublinhado, que muda o visual." },
  { rule: "aria-hidden-focus", screen: "menu: ações do hábito", elements: "[data-aria-hidden]",
    reason: "O menu modal do Radix esconde a página e prende o foco nele, então nada escondido recebe foco. Um menu não modal mudaria a interação." },
];
