"use client";

import { useEffect, useState } from "react";
import { getInstallGuide } from "@/shared/pwa/installGuide";
import { requestInstall, usePwaState } from "@/shared/pwa/installState";
import { reportFunnelEvent } from "@/shared/seo/telemetry";

const instructions = {
  webview: ["از منوی همین برنامه گزینهٔ باز کردن در مرورگر را انتخاب کنید. اگر گزینه را پیدا نکردید، نشانی صفا را کپی کنید و در مرورگر گوشی باز کنید."],
  "older-ios": ["صفا را در Safari باز کنید.", "در منوی اشتراک‌گذاری (Share)، افزودن به صفحهٔ اصلی (Add to Home Screen) و سپس افزودن (Add) را بزنید."],
  ios: ["منوی اشتراک‌گذاری (Share) را باز کنید و افزودن به صفحهٔ اصلی (Add to Home Screen) را بزنید. اگر این گزینه را پیدا نکردید، صفا را در Safari باز کنید.", "اگر گزینهٔ باز کردن به‌صورت برنامه (Open as Web App) نمایش داده شد، آن را روشن کنید و افزودن (Add) را بزنید."],
  android: ["در Chrome گزینهٔ نصب برنامه (Install app) را انتخاب کنید. اگر در منوی افزودن به صفحهٔ اصلی (Add to Home screen) هم «نصب» و هم «ایجاد میان‌بر» را می‌بینید، «نصب» را بزنید.", "اگر فقط «ایجاد میان‌بر» در دسترس است، آیکون صفا ممکن است نشان Chrome داشته باشد و سایت را در مرورگر باز کند."],
  mac: ["در نسخه‌های سازگار Safari، از منوی فایل یا اشتراک‌گذاری، افزودن به Dock (Add to Dock) را انتخاب کنید."],
  "firefox-windows": ["در نسخه‌های سازگار Firefox، در نوار نشانی گزینهٔ برنامه‌های وب (Web Apps) را انتخاب کنید تا صفا در پنجرهٔ جدا باز شود. اگر گزینه را نمی‌بینید، صفا را نشانک‌گذاری کنید."],
  bookmark: ["برای دسترسی سریع صفا را نشانک‌گذاری کنید یا آن را در مرورگری با گزینهٔ نصب باز کنید."],
  chromium: ["در نوار نشانی یا منوی مرورگر، گزینهٔ نصب صفا یا نصب این سایت به‌عنوان برنامه را انتخاب کنید. اگر این گزینه در دسترس است، مرورگر مراحل نصب را نشان می‌دهد."],
  generic: ["منوی مرورگر را برای گزینهٔ نصب برنامه یا افزودن به صفحهٔ اصلی بررسی کنید. اگر این گزینه را پیدا نکردید، صفا را نشانک‌گذاری کنید."],
} as const;

const buttonClass = "inline-flex min-h-11 items-center justify-center rounded-xl border border-input-border bg-surface px-4 text-sm font-bold text-foreground";

export function InstallGuide({ siteUrl }: { siteUrl: string }) {
  const { canPrompt, standalone, confirmed, offline } = usePwaState();
  const [guide, setGuide] = useState<keyof typeof instructions | null>(null);
  const [installMessage, setInstallMessage] = useState("");
  const [copyMessage, setCopyMessage] = useState("");

  useEffect(() => {
    setGuide(getInstallGuide(navigator.userAgent, navigator.maxTouchPoints));
  }, []);

  useEffect(() => {
    if (standalone || confirmed || !guide) return;
    reportFunnelEvent(guide === "webview" ? "external_browser_guide_viewed" : "manual_install_guide_viewed");
  }, [confirmed, guide, standalone]);

  if (standalone || confirmed) return <p role="status">{standalone
    ? "صفا در پنجرهٔ برنامه باز است."
    : "مرورگر نصب صفا را تأیید کرد."}</p>;

  return (
    <div className="flex flex-col gap-4">
      {canPrompt && !offline && (
        <button type="button" className={buttonClass} onClick={async () => {
          const result = await requestInstall();
          setInstallMessage(result === "accepted"
            ? "درخواست نصب پذیرفته شد. ادامهٔ نصب را در مرورگر دنبال کنید."
            : result === "dismissed" ? "هر زمان خواستید می‌توانید از راهنمای نصب استفاده کنید."
              : "پنجرهٔ نصب باز نشد. از راهنمای نصب استفاده کنید.");
        }}>نصب برنامه</button>
      )}
      <p role="status" hidden={!installMessage}>{installMessage}</p>
      <section className="space-y-3 rounded-xl border border-border bg-surface p-4">
        <h2 className="font-bold">{guide === "webview" ? "باز کردن صفا در مرورگر" : "راهنمای نصب دستی"}</h2>
        <ol className="list-decimal space-y-2 ps-5 text-sm leading-7">
          {instructions[guide ?? "generic"].map((step) => <li key={step}>{step}</li>)}
        </ol>
        <p className="text-sm text-foreground-muted">می‌توانید از صفا در مرورگر هم استفاده کنید.</p>
      </section>
      <div className="flex flex-wrap items-center gap-2">
        <button type="button" className={buttonClass} onClick={async () => {
          try {
            await navigator.clipboard.writeText(siteUrl);
            setCopyMessage("نشانی صفا کپی شد.");
          } catch {
            setCopyMessage("نشانی را از کادر روبه‌رو انتخاب و کپی کنید.");
          }
        }}>کپی نشانی صفا</button>
        <input aria-label="نشانی صفا" className="w-full min-w-0 rounded-xl border border-input-border bg-input p-2 text-sm sm:w-auto" dir="ltr" readOnly value={siteUrl} onFocus={(event) => event.currentTarget.select()} />
      </div>
      <p role="status" hidden={!copyMessage}>{copyMessage}</p>
    </div>
  );
}
