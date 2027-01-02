import { useEffect, useState } from 'react';

/** The instant, each second while `active`. The clocks read it instead of adding intervals, so a sleeping tab loses nothing. */
export function useNow(active = true): number {
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    if (!active) return;
    const update = () => setNow(Date.now());
    update();
    const timer = window.setInterval(update, 1000);
    document.addEventListener('visibilitychange', update);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', update); };
  }, [active]);
  return now;
}
