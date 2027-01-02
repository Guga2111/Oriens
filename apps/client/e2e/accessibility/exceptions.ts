export interface AccessibilityException {
  rule: string;
  screen: string;
  /** CSS selector of the accepted elements: the same rule on any other element of the screen still fails. */
  elements: string;
  /** Playwright projects where it occurs; omitted, it must occur in all of them. */
  projects?: string[];
  reason: string;
}

export const exceptions: AccessibilityException[] = [
  { rule: "aria-hidden-focus", screen: "menu: ações do hábito", elements: "[data-aria-hidden]",
    reason: "O menu modal do Radix esconde a página e prende o foco nele, então nada escondido recebe foco. Um menu não modal mudaria a interação." },
];
