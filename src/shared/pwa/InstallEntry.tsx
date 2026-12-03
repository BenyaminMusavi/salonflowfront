"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { reportFunnelEvent } from "@/shared/seo/telemetry";
import { canOfferInstall, INSTALL_PATH, requestInstall, snoozeInstallOffer, usePwaState } from "./installState";

export function InstallEntry({ className, onClick }: { className?: string; onClick?: () => void }) {
  const { standalone, confirmed } = usePwaState();
  if (standalone || confirmed) return null;
  return <Link href={INSTALL_PATH} prefetch={false} className={className} onClick={onClick}>نصب صفا</Link>;
}

export function InstallOffer({ updatesOnly = false }: { updatesOnly?: boolean }) {
  const { standalone, confirmed, canPrompt, waiting, offline } = usePwaState();
  const [allowed, setAllowed] = useState(false);
  const [message, setMessage] = useState("");

  useEffect(() => {
    if (!updatesOnly) setAllowed(canOfferInstall());
  }, [updatesOnly]);

  const show = !updatesOnly && allowed && !offline && !standalone && !confirmed;
  useEffect(() => {
    if (show) reportFunnelEvent("install_offer_viewed");
  }, [show]);

  if (waiting) return <p role="status" className="mx-safe-area rounded-xl bg-surface-secondary p-3 text-sm">
    نسخه جدید صفا آماده است. پس از پایان کار، همه پنجره‌های صفا را ببندید و دوباره برنامه را باز کنید.
  </p>;
  if (!show) return null;
  return (
    <aside aria-label="پیشنهاد نصب صفا" className="mx-safe-area flex flex-wrap items-center justify-between gap-x-3 rounded-xl border border-border bg-surface-secondary p-3 text-sm">
      <p className="flex-1 font-bold text-foreground">صفا را نصب کنید</p>
      {canPrompt ? (
        <button type="button" className="min-h-11 rounded-lg bg-primary px-4 font-bold text-primary-foreground" onClick={async () => {
          const result = await requestInstall();
          if (result === "dismissed") setAllowed(false);
          if (result === "accepted") setMessage("ادامهٔ نصب را در مرورگر دنبال کنید.");
          if (result === "error" || result === "unavailable") setMessage("برای ادامه، راهنمای نصب را باز کنید.");
        }}>نصب صفا</button>
      ) : (
        <Link href={INSTALL_PATH} prefetch={false} className="inline-flex min-h-11 items-center rounded-lg border border-border px-3 font-bold text-primary">راهنمای نصب</Link>
      )}
      <button type="button" className="min-h-11 px-2 text-foreground-muted" onClick={() => {
        setAllowed(false);
        snoozeInstallOffer();
      }}>بعداً</button>
      {message && <p role="status" className="w-full text-foreground-muted">{message}</p>}
    </aside>
  );
}
