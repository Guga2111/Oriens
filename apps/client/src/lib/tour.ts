/** Whether the guided tour of a screen was already closed in this browser. Without storage it counts as seen. */
export function isTourSeen(key: string): boolean {
  try {
    return window.localStorage.getItem(key) === 'seen';
  } catch {
    return true;
  }
}

export function markTourSeen(key: string) {
  try {
    window.localStorage.setItem(key, 'seen');
  } catch {
    // Ignore storage quota / private mode failures.
  }
}

/** The tour of Saúde goes through its tabs, so they share one key. */
export const HEALTH_TOUR_KEY = 'oriens.health.tour.v1';
