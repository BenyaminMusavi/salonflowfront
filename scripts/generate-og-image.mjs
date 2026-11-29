/**
 * Builds `public/og-image.png` (1200×630) — the site-wide Open Graph / Twitter image.
 * Rendered with Playwright's Chromium from plain HTML so it uses the real Ravi font, the brand
 * logo and the light-theme primary (#185851). Re-run after changing the brand copy or logo:
 *   node scripts/generate-og-image.mjs
 */
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import path from "node:path";
import { chromium } from "@playwright/test";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const asDataUrl = (rel, type) =>
  `data:${type};base64,${readFileSync(path.join(root, rel)).toString("base64")}`;

const fonts = {
  bold: asDataUrl("src/shared/assets/fonts/ravi_bold.woff", "font/woff"),
  medium: asDataUrl("src/shared/assets/fonts/ravi_medium.woff", "font/woff"),
};
const logo = asDataUrl("public/icons/icon-512.png", "image/png");

const html = `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8" />
<style>
  @font-face { font-family: Ravi; font-weight: 700; src: url(${fonts.bold}) format("woff"); }
  @font-face { font-family: Ravi; font-weight: 500; src: url(${fonts.medium}) format("woff"); }
  * { box-sizing: border-box; margin: 0; padding: 0; }
  html, body { width: 1200px; height: 630px; }
  body {
    font-family: Ravi, sans-serif;
    color: #f6efe2;
    background:
      radial-gradient(circle at 18% 30%, rgba(255,255,255,0.10), transparent 45%),
      linear-gradient(135deg, #1d6b62 0%, #185851 45%, #0f3d38 100%);
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 96px;
    overflow: hidden;
  }
  .text { display: flex; flex-direction: column; gap: 22px; max-width: 640px; }
  .brand { font-size: 128px; font-weight: 700; line-height: 1; }
  .tagline { font-size: 44px; font-weight: 700; line-height: 1.45; }
  .sub { font-size: 30px; font-weight: 500; opacity: 0.85; }
  .url { margin-top: 18px; font-size: 26px; font-weight: 500; direction: ltr; text-align: right;
         letter-spacing: 1px; opacity: 0.75; font-family: system-ui, sans-serif; }
  /* The PNG has soft light margins around the rounded tile: crop to the tile itself. */
  .logo { width: 340px; height: 340px; border-radius: 76px; overflow: hidden; flex: none;
          box-shadow: 0 24px 60px rgba(0,0,0,0.35); }
  .logo img { width: 404px; height: 404px; margin: -32px; display: block; }
</style>
</head>
<body>
  <div class="text">
    <div class="brand">صفا</div>
    <div class="tagline">رزرو آنلاین نوبت<br />سالن‌های زیبایی و پیرایش</div>
    <div class="sub">بدون صف، بدون تماس تلفنی</div>
    <div class="url">saffa.ir</div>
  </div>
  <div class="logo"><img src="${logo}" alt="" /></div>
</body>
</html>`;

// Playwright's own Chromium when installed (`npx playwright install chromium`), else the system Edge / Chrome.
async function launch() {
  for (const channel of [undefined, "msedge", "chrome"]) {
    try {
      return await chromium.launch(channel ? { channel } : {});
    } catch (e) {
      if (!channel) console.warn("Playwright Chromium not installed, trying a system browser…");
    }
  }
  throw new Error("No Chromium-based browser found: run `npx playwright install chromium`.");
}

const browser = await launch();
try {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, deviceScaleFactor: 1 });
  await page.setContent(html, { waitUntil: "load" });
  await page.evaluate(() => document.fonts.ready);
  const ok = await page.evaluate(() => document.fonts.check('700 128px Ravi'));
  if (!ok) throw new Error("Ravi font did not load");
  const out = path.join(root, "public/og-image.png");
  await page.screenshot({ path: out, type: "png", clip: { x: 0, y: 0, width: 1200, height: 630 } });
  console.log(`Wrote ${out}`);
} finally {
  await browser.close();
}
