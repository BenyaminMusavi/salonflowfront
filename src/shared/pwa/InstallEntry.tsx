"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { reportFunnelEvent } from "@/shared/seo/telemetry";
import { canOfferInstall, INSTALL_PATH, snoozeInstallOffer, usePwaState } from "./installState";

export function InstallEntry({ className, onClick }: { className?: string; onClick?: () => void }) {
  const { standalone, confirmed } = usePwaState();
  if (standalone || confirmed) return null;
  return <Link href={INSTALL_PATH} prefetch={false} className={className} onClick={onClick}>نصب صفا</Link>;
}

export function InstallOffer({ updatesOnly = false }: { updatesOnly?: boolean }) {
  const { standalone, confirmed, canPrompt, waiting, offline } = usePwaState();
  const [allowed, setAllowed] = useState(false);

  useEffect(() => {
    setAllowed(canPrompt && canOfferInstall());
  }, [canPrompt]);

  const show = !updatesOnly && allowed && !offline && !standalone && !confirmed && canPrompt;
  useEffect(() => {
    if (show) reportFunnelEvent("install_offer_viewed");
  }, [show]);

  if (waiting) return <p role="status" className="mx-safe-area rounded-xl bg-surface-secondary p-3 text-sm">
    نسخه جدید صفا آماده است. پس از پایان کار، همه پنجره‌های صفا را ببندید و دوباره برنامه را باز کنید.
  </p>;
  if (!show) return null;
  return (
    <aside aria-label="پیشنهاد نصب صفا" className="mx-safe-area flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-surface p-3 text-sm">
      <InstallEntry className="inline-flex min-h-11 items-center font-bold text-primary" />
      <button type="button" className="min-h-11 px-2 text-foreground-muted" onClick={() => {
        setAllowed(false);
        snoozeInstallOffer();
      }}>بعداً</button>
    </aside>
  );
}
