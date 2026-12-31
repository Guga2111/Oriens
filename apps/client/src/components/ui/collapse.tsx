import * as React from "react";

/**
 * Conteúdo que abre e fecha com altura animada, para uma linha com gatilho próprio. Fechado, sai do DOM. O gatilho
 * declara `aria-expanded`. Para um grupo de seções com título, use `Accordion`.
 */
function Collapse({ open, className, children }: { open: boolean; className?: string; children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  const [present, setPresent] = React.useState(open);
  // O que já nasce aberto não anima
  const [animate, setAnimate] = React.useState(false);

  if (open && !present) {
    setPresent(true);
    setAnimate(true);
  }

  React.useLayoutEffect(() => {
    if (open || !present) return;
    setAnimate(true);
  }, [open, present]);

  React.useLayoutEffect(() => {
    const element = ref.current;
    if (open || !animate || !element) return;
    // Movimento reduzido: sem animação, não há fim a esperar
    if (["", "none"].includes(getComputedStyle(element).animationName)) setPresent(false);
  }, [open, animate]);

  if (!present) return null;
  return (
    <div
      ref={ref}
      className="t-collapse"
      data-state={open ? "open" : "closed"}
      data-animate={animate || undefined}
      onAnimationEnd={(event) => {
        if (event.target !== event.currentTarget) return;
        setAnimate(false);
        if (!open) setPresent(false);
      }}
    >
      <div className={className}>{children}</div>
    </div>
  );
}

export { Collapse };
