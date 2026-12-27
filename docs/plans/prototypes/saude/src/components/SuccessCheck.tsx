import { useEffect, useRef, useState } from "react";

/* ══ Transitions.dev — Success check ═══════════════════════
   Receita oficial Jakubantalik/transitions.dev
   (transitions/success-check.md):
   fade + rotate(80deg -> 0) + blur(10px -> 0) + spring Y-bob
   (40px -> 0, aqui com ease-out suave) + SVG stroke-draw
   com 80ms de atraso. */

const SUCCESS_CHECK_STYLES = `
.t-success-check {
  --check-opacity-dur: 500ms;
  --check-rotate-dur: 500ms;
  --check-rotate-from: 80deg;
  --check-bob-dur: 500ms;
  --check-y-amount: 40px;
  --check-blur-dur: 500ms;
  --check-blur-from: 10px;
  --check-path-dur: 500ms;
  --check-path-delay: 80ms;
  --check-ease-out: cubic-bezier(0.22, 1, 0.36, 1);
  --check-ease-opacity: cubic-bezier(0.22, 1, 0.36, 1);
  --check-ease-rotate: cubic-bezier(0.22, 1, 0.36, 1);
  --check-ease-bob: cubic-bezier(0.22, 1, 0.36, 1);
  --check-ease-path: cubic-bezier(0.22, 1, 0.36, 1);

  display: inline-flex;
  align-items: center;
  justify-content: center;
  transform-origin: center;
  opacity: 0;
  will-change: transform, opacity, filter;
}
.t-success-check svg {
  display: block;
  overflow: visible;
}
.t-success-check svg path.t-check-stroke {
  stroke-dasharray: 28;
  stroke-dashoffset: 28;
}
.t-success-check[data-state="in"] {
  animation:
    t-check-fade   var(--check-opacity-dur) var(--check-ease-opacity) forwards,
    t-check-rotate var(--check-rotate-dur)  var(--check-ease-rotate)  forwards,
    t-check-blur   var(--check-blur-dur)    var(--check-ease-out)     forwards,
    t-check-bob    var(--check-bob-dur)     var(--check-ease-bob)     forwards;
}
.t-success-check[data-state="in"] svg path.t-check-stroke {
  animation: t-check-draw var(--check-path-dur) var(--check-ease-path) var(--check-path-delay, 0ms) forwards;
}
@keyframes t-check-fade { from { opacity: 0; } to { opacity: 1; } }
@keyframes t-check-rotate {
  from { transform: rotate(var(--check-rotate-from)); }
  to   { transform: rotate(0deg); }
}
@keyframes t-check-blur {
  from { filter: blur(var(--check-blur-from)); }
  to   { filter: blur(0); }
}
@keyframes t-check-bob {
  from { translate: 0 var(--check-y-amount); }
  to   { translate: 0 0; }
}
@keyframes t-check-draw { to { stroke-dashoffset: 0; } }

@media (prefers-reduced-motion: reduce) {
  .t-success-check { animation: none !important; opacity: 1; }
  .t-success-check svg path.t-check-stroke { animation: none !important; stroke-dashoffset: 0 !important; }
}
`;

if (typeof document !== "undefined" && !document.getElementById("oriens-t-success-check")) {
  const s = document.createElement("style");
  s.id = "oriens-t-success-check";
  s.textContent = SUCCESS_CHECK_STYLES;
  document.head.appendChild(s);
}

export function SuccessCheck({
  size = 64,
}: {
  size?: number;
}) {
  const [state, setState] = useState<"out" | "in">("out");
  const ref = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    setState("out");
    const raf = requestAnimationFrame(() => {
      if (ref.current) void ref.current.offsetWidth;
      setState("in");
    });
    return () => cancelAnimationFrame(raf);
  }, []);

  return (
    <span
      ref={ref}
      className="t-success-check rounded-full border border-positive/35 bg-positive/15 text-positive shadow-sm"
      style={{ width: size, height: size }}
      data-state={state}
      aria-hidden="true"
    >
      <svg width={Math.round(size * 0.52)} height={Math.round(size * 0.52)} viewBox="0 0 24 24" fill="none">
        <path
          className="t-check-stroke"
          d="M4.5 12.75L9.5 17.75L19.5 6.75"
          stroke="currentColor"
          strokeWidth="2.8"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
    </span>
  );
}
