import { useEffect, useSyncExternalStore } from "react";

/** Whether `/read`'s deck is on the page yet; the splash waits for it. */
export type DeckStatus = "ready" | "failed";

let status: DeckStatus | null = null;
const listeners = new Set<() => void>();

function set(next: DeckStatus | null) {
  status = next;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => void listeners.delete(listener);
}

export function useReportDeck(next: DeckStatus) {
  useEffect(() => {
    set(next);
    return () => set(null);
  }, [next]);
}

/** `null` while the deck is still on its way. */
export function useDeckStatus() {
  return useSyncExternalStore(subscribe, () => status, () => null);
}
