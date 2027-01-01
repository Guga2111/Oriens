import { useEffect, useState } from 'react';

const supported = () => 'wakeLock' in navigator;

/** Keeps the screen on while the workout is open. Without support, or when the device refuses, the workout goes on the same. */
export function useWakeLock() {
  const [wanted, setWanted] = useState(true);
  const [held, setHeld] = useState(false);
  useEffect(() => {
    if (!wanted || !supported()) return;
    let active = true;
    let lock: WakeLockSentinel | null = null;
    const ask = async () => {
      // The browser drops the lock with the tab hidden, so it is asked again on return.
      if (document.visibilityState !== 'visible' || (lock && !lock.released)) return;
      try {
        const next = await navigator.wakeLock.request('screen');
        if (!active) { void next.release(); return; }
        lock = next;
        setHeld(true);
        next.addEventListener('release', () => { if (active) setHeld(false); });
      } catch {
        if (active) setHeld(false);
      }
    };
    void ask();
    document.addEventListener('visibilitychange', ask);
    return () => {
      active = false;
      document.removeEventListener('visibilitychange', ask);
      setHeld(false);
      void lock?.release();
    };
  }, [wanted]);
  return { supported: supported(), wanted, held, setWanted };
}
