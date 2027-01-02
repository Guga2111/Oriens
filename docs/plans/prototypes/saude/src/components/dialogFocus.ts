/**
 * Foco inicial dos modais: leva o foco ao título (tabIndex -1), que o leitor de tela anuncia.
 * Focar um input acenderia o anel mesmo em aberturas por mouse, pois campos de texto sempre
 * casam com :focus-visible; no título, o anel só aparece em aberturas por teclado.
 */
export function focusDialogTitle(e: Event) {
  const title = (e.currentTarget as HTMLElement | null)?.querySelector<HTMLElement>("[data-dialog-title]");
  if (!title) return;
  e.preventDefault();
  // O sheet ainda está fora da tela ao receber o foco: sem isto o navegador rolaria o app até ele
  title.focus({ preventScroll: true });
}

export const dialogTitleProps = {
  tabIndex: -1,
  "data-dialog-title": "",
} as const;

export const dialogTitleFocusCls =
  "rounded-sm focus:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-card";
