import { motion } from "framer-motion";
import { cn } from "@/lib/utils";

export const EASE_OUT = [0.22, 1, 0.36, 1] as const;
const CONFETTI_COLORS = ["bg-primary", "bg-now", "bg-positive", "bg-chart-4"];

/** Trajetórias fixas: o ângulo dourado espalha as peças sem depender de sorteio a cada render */
const CONFETTI = Array.from({ length: 44 }, (_, i) => {
  const angle = (i * 137.5 * Math.PI) / 180;
  const reach = 110 + ((i * 47) % 130);
  return {
    x: Math.cos(angle) * reach,
    y: Math.sin(angle) * reach - 50,
    fall: 150 + ((i * 31) % 120),
    spin: (i % 2 ? 1 : -1) * (200 + ((i * 53) % 360)),
    delay: (i % 6) * 0.018,
    color: CONFETTI_COLORS[i % CONFETTI_COLORS.length],
    shape: i % 3 === 0 ? "size-2 rounded-full" : i % 3 === 1 ? "h-3 w-1.5 rounded-sm" : "h-1.5 w-3 rounded-sm",
  };
});

/** Ondas, raios e confete que saem do centro do elemento pai, `delay` segundos depois de montar */
export function Burst({ delay }: { delay: number }) {
  return (
    <div className="pointer-events-none absolute inset-0" aria-hidden>
      {[0, 0.14, 0.28].map((wave) => (
        <motion.span
          key={wave}
          className="absolute left-1/2 top-1/2 -ml-12 -mt-12 size-24 rounded-full border-2 border-primary"
          initial={{ scale: 0.6, opacity: 0 }}
          animate={{ scale: 3.4, opacity: [0, 0.55, 0] }}
          transition={{ delay: delay + wave, duration: 1.1, ease: "easeOut" }}
        />
      ))}
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} className="absolute left-1/2 top-1/2 h-0 w-0" style={{ transform: `rotate(${i * 30}deg)` }}>
          <motion.span
            className="absolute -left-0.5 h-6 w-1 origin-bottom rounded-full bg-now"
            initial={{ y: -48, scaleY: 0, opacity: 0 }}
            animate={{ y: [-48, -84, -104], scaleY: [0, 1, 0], opacity: [0, 1, 0] }}
            transition={{ delay: delay + 0.04, duration: 0.75, ease: "easeOut" }}
          />
        </span>
      ))}
      {CONFETTI.map((c, i) => (
        <motion.span
          key={i}
          className={cn("absolute left-1/2 top-1/2", c.shape, c.color)}
          initial={{ x: 0, y: 0, scale: 0, opacity: 0, rotate: 0 }}
          animate={{ x: [0, c.x, c.x * 1.12], y: [0, c.y, c.y + c.fall], scale: [0, 1, 0.8], opacity: [0, 1, 0], rotate: c.spin }}
          transition={{
            delay: delay + 0.06 + c.delay,
            duration: 2.1,
            times: [0, 0.32, 1],
            ease: ["easeOut", "easeIn"],
            rotate: { duration: 2.1, delay: delay + 0.06 + c.delay, ease: "linear" },
          }}
        />
      ))}
    </div>
  );
}
