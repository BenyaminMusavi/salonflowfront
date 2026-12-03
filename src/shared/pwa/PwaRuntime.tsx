"use client";

import { useEffect } from "react";
import { observeInstall, setPwaState, usePwaState } from "./installState";
import { reportFunnelEvent } from "@/shared/seo/telemetry";

const waitingVersionKey = "saffa-pwa-waiting-version";

function readWorkerVersion(worker: ServiceWorker): Promise<string | null> {
  return new Promise((resolve) => {
    const channel = new MessageChannel();
    const finish = (version: string | null) => {
      clearTimeout(timeout);
      channel.port1.close();
      resolve(version);
    };
    const timeout = setTimeout(() => finish(null), 1000);
    channel.port1.onmessage = (event) => finish(typeof event.data === "string" ? event.data : null);
    try {
      worker.postMessage("SAFFA_WORKER_VERSION", [channel.port2]);
    } catch {
      finish(null);
    }
  });
}

async function reportUpdate(registration: ServiceWorkerRegistration) {
  try {
    if (registration.waiting && registration.active) {
      const waiting = registration.waiting;
      const version = await readWorkerVersion(waiting);
      if (version && registration.waiting === waiting) localStorage.setItem(waitingVersionKey, version);
      reportFunnelEvent("app_update_available");
    } else if (navigator.serviceWorker.controller) {
      const expected = localStorage.getItem(waitingVersionKey);
      if (expected && await readWorkerVersion(navigator.serviceWorker.controller) === expected &&
          localStorage.getItem(waitingVersionKey) === expected) {
        localStorage.removeItem(waitingVersionKey);
        reportFunnelEvent("app_update_completed");
      }
    }
  } catch {}
}

export function PwaRuntime() {
  const { offline } = usePwaState();

  useEffect(() => {
    const stopInstall = observeInstall();
    const syncConnection = () => setPwaState({ offline: navigator.onLine === false });
    window.addEventListener("online", syncConnection);
    window.addEventListener("offline", syncConnection);
    syncConnection();
    return () => {
      stopInstall();
      window.removeEventListener("online", syncConnection);
      window.removeEventListener("offline", syncConnection);
    };
  }, []);

  useEffect(() => {
    if (!window.isSecureContext || !("serviceWorker" in navigator) ||
        (process.env.NODE_ENV !== "production" && process.env.NEXT_PUBLIC_SAFFA_PWA_DEV !== "1")) return;
    let disposed = false;
    let stopObserving: (() => void) | undefined;

    function register() {
      void navigator.serviceWorker.register("/saffa-sw.js", { scope: "/", updateViaCache: "none" }).then((registration) => {
        if (disposed) return;
        let worker: ServiceWorker | null = null;
        const sync = () => {
          const waiting = Boolean(registration.active && registration.waiting);
          setPwaState({ waiting });
          void reportUpdate(registration);
        };
        const observeWorker = () => {
          worker?.removeEventListener("statechange", sync);
          worker = registration.installing;
          worker?.addEventListener("statechange", sync);
          sync();
        };
        const checkForUpdate = () => {
          if (document.visibilityState === "visible") void registration.update().catch(() => {});
        };
        registration.addEventListener("updatefound", observeWorker);
        navigator.serviceWorker.addEventListener("controllerchange", sync);
        document.addEventListener("visibilitychange", checkForUpdate);
        observeWorker();
        stopObserving = () => {
          registration.removeEventListener("updatefound", observeWorker);
          worker?.removeEventListener("statechange", sync);
          navigator.serviceWorker.removeEventListener("controllerchange", sync);
          document.removeEventListener("visibilitychange", checkForUpdate);
        };
      }).catch(() => {});
    }

    if (document.readyState === "complete") register();
    else window.addEventListener("load", register, { once: true });
    return () => {
      disposed = true;
      window.removeEventListener("load", register);
      stopObserving?.();
    };
  }, []);

  return (
    <div role="status" className="pointer-events-none fixed inset-x-0 top-[env(safe-area-inset-top)] z-50 flex justify-center">
      {offline && (
        <p className="rounded-b-lg border border-border bg-surface px-3 py-1 text-center text-xs text-foreground">
          اتصال اینترنت قطع است. پس از اتصال دوباره تلاش کنید.
        </p>
      )}
    </div>
  );
}
