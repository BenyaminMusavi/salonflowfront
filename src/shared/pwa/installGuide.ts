export function getInstallGuide(userAgent: string, touchPoints: number) {
  const appleMobile = /iPhone|iPad|iPod/i.test(userAgent) || (/Macintosh/i.test(userAgent) && touchPoints > 1);
  const webView = /Instagram|FBAN|FBAV|FB_IAB|Telegram|WhatsApp|; wv\)|Line\//i.test(userAgent);
  if (webView) return "webview";
  if (appleMobile) {
    const version = userAgent.match(/(?:CPU (?:iPhone )?OS|iPhone OS) (\d+)_(\d+)/i);
    if (version && (Number(version[1]) < 16 || (version[1] === "16" && Number(version[2]) < 4))) {
      return "older-ios";
    }
    return "ios";
  }
  if (/Android/i.test(userAgent)) return "android";
  if (/Macintosh/i.test(userAgent) && /Safari\//.test(userAgent) && !/Chrome|Chromium|Edg|OPR/.test(userAgent)) {
    return "mac";
  }
  if (/Firefox\//.test(userAgent)) return /Windows/.test(userAgent) ? "firefox-windows" : "bookmark";
  if (/Chrome|Chromium|Edg|OPR/.test(userAgent)) return "chromium";
  return "generic";
}
