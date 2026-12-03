import { describe, expect, it } from "vitest";
import { getInstallGuide } from "./installGuide";

describe("install help", () => {
  it.each([
    ["iPhone; CPU iPhone OS 15_8 like Mac OS X", 5, "older-ios"],
    ["iPhone; CPU iPhone OS 16_4 like Mac OS X CriOS/115", 5, "ios"],
    ["Macintosh; Intel Mac OS X 10_15 Safari/605", 5, "ios"],
    ["Macintosh; Intel Mac OS X 10_15 Safari/605", 0, "mac"],
    ["Linux; Android 13; wv) Instagram", 5, "webview"],
    ["iPhone; CPU iPhone OS 17_5 Telegram", 5, "webview"],
    ["Linux; Android 14 SamsungBrowser/26", 5, "android"],
    ["Windows NT 10.0 Firefox/150", 0, "firefox-windows"],
    ["Linux x86_64 Firefox/150", 0, "bookmark"],
    ["X11; CrOS x86_64 Chrome/130", 0, "chromium"],
    ["", 0, "generic"],
  ] as const)("%s with %i touch points selects %s help", (agent, points, expected) => {
    expect(getInstallGuide(agent, points)).toBe(expected);
  });
});
