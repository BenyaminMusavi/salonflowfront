"use client";

import { useSyncExternalStore } from "react";
import { reportFunnelEvent } from "@/shared/seo/telemetry";

export const INSTALL_PATH = "/install";
const snoozeKey = "saffa-install-snooze-until";
const configuredDays = Number(process.env.NEXT_PUBLIC_SAFFA_INSTALL_SNOOZE_DAYS || 7);
const snoozeDays = Number.isFinite(configuredDays) && configuredDays >= 0 ? configuredDays : 7;

export function canOfferInstall() {
  try {
    return Date.now() >= Number(localStorage.getItem(snoozeKey) || 0);
  } catch {
    return true;
  }
}

export function snoozeInstallOffer() {
  try { localStorage.setItem(snoozeKey, String(Date.now() + snoozeDays * 86_400_000)); } catch {}
}

type InstallPrompt = Event & {
  prompt(): Promise<unknown>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

declare global {
  interface Window {
    __saffaInstallCapture?: { event: Event | null; stop: () => void };
  }
}

const initial = { standalone: false, confirmed: false, canPrompt: false, waiting: false, offline: false };
let state = initial;
let prompt: InstallPrompt | null = null;
const listeners = new Set<() => void>();

export function setPwaState(next: Partial<typeof initial>) {
  if (Object.entries(next).every(([key, value]) => state[key as keyof typeof state] === value)) return;
  state = { ...state, ...next };
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}

export function usePwaState() {
  return useSyncExternalStore(subscribe, () => state, () => initial);
}

export function observeInstall() {
  const mode = window.matchMedia("(display-mode: standalone)");
  const syncMode = () => {
    const standalone = mode.matches || (navigator as Navigator & { standalone?: boolean }).standalone === true;
    setPwaState({ standalone });
    if (standalone) reportFunnelEvent("standalone_app_opened");
  };
  const onPrompt = (event: Event) => {
    const candidate = event as InstallPrompt;
    if (state.standalone || typeof candidate.prompt !== "function") return;
    event.preventDefault();
    prompt = candidate;
    setPwaState({ canPrompt: true, confirmed: false });
    reportFunnelEvent("install_prompt_available");
  };
  const onInstalled = () => {
    prompt = null;
    setPwaState({ canPrompt: false, confirmed: true });
    reportFunnelEvent("app_installed_confirmed");
  };
  window.addEventListener("beforeinstallprompt", onPrompt);
  window.addEventListener("appinstalled", onInstalled);
  window.addEventListener("pageshow", syncMode);
  mode.addEventListener("change", syncMode);
  syncMode();
  const capture = window.__saffaInstallCapture;
  capture?.stop();
  delete window.__saffaInstallCapture;
  if (capture?.event) onPrompt(capture.event);
  return () => {
    window.removeEventListener("beforeinstallprompt", onPrompt);
    window.removeEventListener("appinstalled", onInstalled);
    window.removeEventListener("pageshow", syncMode);
    mode.removeEventListener("change", syncMode);
  };
}

export async function requestInstall() {
  if (!prompt || state.standalone) return "unavailable";
  const event = prompt;
  prompt = null;
  setPwaState({ canPrompt: false });
  reportFunnelEvent("install_button_clicked");
  try {
    await event.prompt();
    const { outcome } = await event.userChoice;
    if (outcome === "dismissed") snoozeInstallOffer();
    reportFunnelEvent(outcome === "accepted" ? "install_prompt_accepted" : "install_prompt_dismissed");
    return outcome;
  } catch {
    reportFunnelEvent("install_error");
    return "error";
  }
}
