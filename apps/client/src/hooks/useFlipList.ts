import { useLayoutEffect, useRef } from "react";
import { playOnce } from "@/lib/motion";

/**
 * Faz os filhos de uma lista ou `TableBody` deslizarem até o novo lugar quando `order` muda. As linhas precisam de
 * `key` estável: é o mesmo elemento que se move.
 */
export function useFlipList<T extends HTMLElement>(order: string) {
  const listRef = useRef<T>(null);
  const tops = useRef(new WeakMap<Element, number>());
  const lastOrder = useRef(order);

  useLayoutEffect(() => {
    const moved = lastOrder.current !== order;
    lastOrder.current = order;
    for (const row of Array.from(listRef.current?.children ?? []) as HTMLElement[]) {
      const before = tops.current.get(row);
      const top = row.offsetTop;
      tops.current.set(row, top);
      if (!moved || before === undefined || before === top) continue;
      row.style.setProperty("--flip-y", `${before - top}px`);
      playOnce(row, "t-flip");
    }
  });

  return listRef;
}
