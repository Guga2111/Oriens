import * as React from "react";

import { cn } from "@/lib/utils";

/** Quando o conteúdo muda de altura, o cartão acompanha em vez de saltar. Mudança de largura não anima. */
function CardResize({ className, children, ...props }: React.ComponentProps<"div">) {
  const outerRef = React.useRef<HTMLDivElement>(null);
  const innerRef = React.useRef<HTMLDivElement>(null);

  React.useLayoutEffect(() => {
    const outer = outerRef.current;
    const inner = innerRef.current;
    if (!outer || !inner) return;
    let last = { width: inner.offsetWidth, height: inner.offsetHeight };

    const settle = () => {
      outer.removeAttribute("data-resizing");
      outer.style.height = "";
    };
    const observer = new ResizeObserver(() => {
      const next = { width: inner.offsetWidth, height: inner.offsetHeight };
      const from = outer.hasAttribute("data-resizing") ? outer.offsetHeight : last.height;
      const animate = last.width === next.width && last.height > 0 && next.height > 0 && from !== next.height;
      const changed = last.height !== next.height;
      last = next;
      if (!changed) return;
      settle();
      if (!animate) return;
      outer.style.height = `${from}px`;
      void outer.offsetHeight;
      outer.setAttribute("data-resizing", "");
      // Com movimento reduzido não há transição, e nada avisaria o fim dela
      if (parseFloat(getComputedStyle(outer).transitionDuration) > 0) outer.style.height = `${next.height}px`;
      else settle();
    });
    const onEnd = (event: TransitionEvent) => event.target === outer && settle();
    observer.observe(inner);
    outer.addEventListener("transitionend", onEnd);
    return () => {
      observer.disconnect();
      outer.removeEventListener("transitionend", onEnd);
    };
  }, []);

  return (
    <div ref={outerRef} className={cn("t-resize", className)} {...props}>
      <div ref={innerRef} className="flow-root">
        {children}
      </div>
    </div>
  );
}

export { CardResize };
