import * as React from "react";

import { cn } from "@/lib/utils";

/**
 * Fundo da opção escolhida, que desliza de uma para a outra. Vai como primeiro filho de um grupo `relative`
 * (`TabsList`, `ToggleGroup`) e segue o `data-state` do Radix, sem estado próprio.
 */
function SlidingIndicator({ className }: { className?: string }) {
  const ref = React.useRef<HTMLSpanElement>(null);

  React.useLayoutEffect(() => {
    const pill = ref.current;
    const track = pill?.parentElement;
    if (!pill || !track) return;
    let active: HTMLElement | null = null;
    let lastBox = "";

    const place = () => {
      const next = track.querySelector<HTMLElement>('[data-state="active"], [data-state="on"]');
      const chosen = next !== active;
      if (chosen) {
        if (active) sizes.unobserve(active);
        if (next) sizes.observe(next);
        active = next;
      }
      if (!next?.offsetWidth) {
        lastBox = "";
        track.removeAttribute("data-slide");
        return;
      }
      let x = 0;
      let y = 0;
      for (let el: HTMLElement | null = next; el && el !== track; el = el.offsetParent as HTMLElement | null) {
        x += el.offsetLeft;
        y += el.offsetTop;
      }
      const box = [x, y, next.offsetWidth, next.offsetHeight].join();
      if (box === lastBox) return;
      // Desliza só quando a escolha muda; na primeira medida ou quando o layout muda, vai direto ao lugar
      const snap = !lastBox || !chosen;
      lastBox = box;
      pill.toggleAttribute("data-snap", snap);
      pill.style.transform = `translate(${x}px, ${y}px)`;
      pill.style.width = `${next.offsetWidth}px`;
      pill.style.height = `${next.offsetHeight}px`;
      track.setAttribute("data-slide", "ready");
      if (snap) {
        void pill.offsetWidth;
        pill.removeAttribute("data-snap");
      }
    };

    const sizes = new ResizeObserver(place);
    const states = new MutationObserver(place);
    sizes.observe(track);
    states.observe(track, { subtree: true, childList: true, attributes: true, attributeFilter: ["data-state"] });
    place();
    return () => {
      sizes.disconnect();
      states.disconnect();
      track.removeAttribute("data-slide");
    };
  }, []);

  return <span ref={ref} aria-hidden className={cn("t-slide-pill", className)} />;
}

export { SlidingIndicator };
