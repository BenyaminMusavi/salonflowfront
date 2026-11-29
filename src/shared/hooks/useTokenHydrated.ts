"use client";

import { useEffect, useState } from "react";
import { useTokenStore } from "@/services/authentication-store/useTokenStore";

/**
 * True only after the persisted login flag has been read from localStorage.
 * Until then `isLoggedIn` is false for a signed-in user as well, so any guest
 * screen gated on it flashes on every fresh load.
 */
export function useTokenHydrated(): boolean {
  const [hydrated, setHydrated] = useState(false);

  useEffect(() => {
    const persist = useTokenStore.persist;
    if (!persist) {
      setHydrated(true);
      return;
    }
    const unsub = persist.onFinishHydration(() => setHydrated(true));
    if (persist.hasHydrated()) setHydrated(true);
    return unsub;
  }, []);

  return hydrated;
}
