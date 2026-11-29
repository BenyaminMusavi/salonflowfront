import { useSyncExternalStore } from "react";

const noopSubscribe = () => () => {};

/**
 * false on the server and during hydration, true afterwards. Gate anything that depends on the
 * clock ("open now", "today") or on browser storage (login, favourites) so server-rendered HTML
 * — which may be minutes old from the cache — never mismatches the first client render.
 */
export function useHydrated(): boolean {
  return useSyncExternalStore(
    noopSubscribe,
    () => true,
    () => false
  );
}
