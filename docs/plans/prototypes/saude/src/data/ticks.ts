/** Marcas redondas que cobrem os valores, com no máximo `max` linhas */
export function niceTicks(values: number[], steps: number[], max: number) {
  const lo = Math.min(...values);
  const hi = Math.max(...values);
  const range = (step: number) => {
    const from = Math.floor(lo / step);
    const to = Math.max(from + 1, Math.ceil(hi / step));
    return Array.from({ length: to - from + 1 }, (_, i) => (from + i) * step);
  };
  return range(steps.find((s) => range(s).length <= max) ?? steps[steps.length - 1]);
}

/** Cargas e 1RM usam os mesmos degraus */
export const kgTicks = (values: number[]) => niceTicks(values, [1, 2, 2.5, 5, 10, 20], 5);
