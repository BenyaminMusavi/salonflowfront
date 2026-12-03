const PREFIX = "saffa-pwa-";
// Increment when the cached offline document or the caching policy changes.
const VERSION = "1";
const SHELL_CACHE = PREFIX + VERSION + "-shell";
const ASSET_CACHE = PREFIX + VERSION + "-assets";
const OFFLINE = "/saffa-offline.html";
const MAX_ASSETS = 80;

self.addEventListener("install", (event) => {
  event.waitUntil((async () => {
    const response = await fetch(OFFLINE, { cache: "reload", credentials: "omit", redirect: "error" });
    if (response.status !== 200 || !response.headers.get("content-type")?.startsWith("text/html")) {
      throw new Error("Invalid offline document");
    }
    await (await caches.open(SHELL_CACHE)).put(OFFLINE, response);
  })());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(caches.keys().then((keys) => Promise.all(
    keys.filter((key) => key.startsWith(PREFIX) && key !== SHELL_CACHE && key !== ASSET_CACHE)
      .map((key) => caches.delete(key)),
  )));
});

self.addEventListener("message", (event) => {
  if (event.data === "SAFFA_WORKER_VERSION") event.ports[0]?.postMessage(VERSION);
});

let writes = Promise.resolve();

function isImmutableAsset(response, destination) {
  const policy = response.headers.get("cache-control") || "";
  const vary = response.headers.get("vary");
  const type = response.headers.get("content-type") || "";
  const expectedType = { script: /javascript/, style: /^text\/css/, font: /^(font\/|application\/font)/ };
  return response.status === 200 && !response.redirected && response.type === "basic" &&
      /\bimmutable\b/i.test(policy) && !/\b(private|no-store|no-cache)\b/i.test(policy) &&
      (!vary || /^accept-encoding$/i.test(vary.trim())) && expectedType[destination].test(type);
}

async function staticAsset(request, destination) {
  const cache = await caches.open(ASSET_CACHE).catch(() => null);
  const cached = await cache?.match(request).catch(() => undefined);
  if (cached && isImmutableAsset(cached, destination)) return { response: cached };
  if (cached) await cache.delete(request).catch(() => {});

  const response = await fetch(request);
  if (cache && isImmutableAsset(response, destination)) {
    const copy = response.clone();
    writes = writes.then(async () => {
      await cache.put(request, copy);
      const keys = await cache.keys();
      await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_ASSETS)).map((key) => cache.delete(key)));
    }).catch(() => {});
    return { response, stored: writes };
  }
  return { response };
}

async function publicNavigation(request) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15_000);
  try {
    return await fetch(request, { signal: controller.signal });
  } catch {
    const cache = await caches.open(SHELL_CACHE).catch(() => null);
    const response = await cache?.match(OFFLINE).catch(() => undefined);
    if (!response) return Response.error();
    return new Response(response.body, {
      status: 503,
      headers: { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store",
        "X-Robots-Tag": "noindex, nofollow",
        "Content-Security-Policy": "default-src 'none'; style-src 'unsafe-inline'; form-action 'self'; base-uri 'none'; frame-ancestors 'none'" },
    });
  } finally {
    clearTimeout(timer);
  }
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin || url.search ||
      request.headers.has("authorization") || request.headers.has("range")) return;

  if (request.mode === "navigate" &&
      /^(\/|\/search|\/install|\/s\/[\w-]+|\/salons\/[\w-]+)$/.test(url.pathname)) {
    event.respondWith(publicNavigation(request));
  } else if (/^(script|style|font)$/.test(request.destination) &&
      /^\/_next\/static\/(chunks|css|media)\/.+[.-][a-f0-9]{8,}\.(js|css|woff2?)$/i.test(url.pathname) &&
      !["reload", "no-store", "no-cache"].includes(request.cache)) {
    const asset = staticAsset(request, request.destination);
    event.respondWith(asset.then(({ response }) => response));
    event.waitUntil(asset.then(({ stored }) => stored).catch(() => {}));
  }
});
