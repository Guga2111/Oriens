import type { CSSProperties } from "react";

export const prefersReducedMotion = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

/** Duração de um token de `styles/motion.css`, em ms. O build troca `250ms` por `.25s`, então lê as duas unidades.
 *  Zero quando a folha não foi carregada, como nos testes. */
export const motionMs = (token: `--motion-${string}`) => {
  const value = getComputedStyle(document.documentElement).getPropertyValue(token).trim();
  return (parseFloat(value) || 0) * (value.endsWith("ms") ? 1 : 1000);
};

/** Liga uma animação de uma vez só; chamar de novo no meio dela recomeça do início. */
export function playOnce(element: HTMLElement, className: string) {
  element.classList.remove(className);
  void element.offsetWidth;
  element.classList.add(className);
  const end = (event: AnimationEvent) => {
    // O fim da animação de um filho também chega aqui
    if (event.target !== element) return;
    element.classList.remove(className);
    element.removeEventListener("animationend", end);
  };
  element.addEventListener("animationend", end);
}

/** Balança um campo recusado. A mensagem de erro continua sendo o que explica o problema. */
export const shake = (element: HTMLElement) => playOnce(element, "t-shake");

/** Quando uma parte da comemoração começa, para as classes de `styles/motion.css` que leem `--delay`. */
export const after = (ms: number) => ({ "--delay": `${ms}ms` }) as CSSProperties;
