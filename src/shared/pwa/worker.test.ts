// @vitest-environment node
import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { expect, it, vi } from "vitest";

type WorkerEvent = Record<string, unknown>;
const workerSource = readFileSync(new URL("../../../public/saffa-sw.js", import.meta.url), "utf8");

function startWorker() {
  const handlers = new Map<string, (event: WorkerEvent) => void>();
  const match = vi.fn().mockResolvedValue(undefined);
  const put = vi.fn();
  const remove = vi.fn();
  const cache = { match, put, keys: vi.fn().mockResolvedValue([]), delete: vi.fn().mockResolvedValue(true) };
  const caches = { open: vi.fn().mockResolvedValue(cache), keys: vi.fn(), delete: remove };
  const fetch = vi.fn();
  const skipWaiting = vi.fn();
  const claim = vi.fn();

  runInNewContext(workerSource, {
    self: {
      location: { origin: "https://saffa.test" },
      addEventListener: (name: string, handler: (event: WorkerEvent) => void) => handlers.set(name, handler),
      skipWaiting,
      clients: { claim },
    },
    fetch, caches, URL, Response, AbortController, setTimeout, clearTimeout,
  });

  const emit = (name: string, params: WorkerEvent = {}) => {
    const respondWith = vi.fn();
    const waitUntil = vi.fn();
    handlers.get(name)!({ respondWith, waitUntil, ...params });
    return { respondWith, waitUntil };
  };

  return { emit, fetch, caches, cache, skipWaiting, claim };
}

function request(path: string, overrides: Record<string, unknown> = {}) {
  return { url: new URL(path, "https://saffa.test").href, method: "GET",
    mode: "navigate", headers: new Headers(), ...overrides };
}

it("passes valid HTTP statuses through public navigation", async () => {
  const worker = startWorker();
  worker.fetch.mockResolvedValue(new Response("Not found", { status: 404 }));
  const { respondWith } = worker.emit("fetch", { request: request("/s/missing") });
  expect((await respondWith.mock.calls[0][0]).status).toBe(404);
  expect(worker.caches.open).not.toHaveBeenCalled();
});

it("returns branded fallback only when a public navigation fails at the network", async () => {
  const worker = startWorker();
  worker.fetch.mockRejectedValue(new TypeError("offline"));
  worker.cache.match.mockResolvedValue(new Response("صفا"));
  const { respondWith } = worker.emit("fetch", { request: request("/search") });
  const response = await respondWith.mock.calls[0][0];
  expect(response.status).toBe(503);
  expect(response.headers.get("cache-control")).toBe("no-store");
  expect(await response.text()).toBe("صفا");
});

it.each([
  request("/api/payments/gateway/callback/zibal"),
  request("/salons/id/book"),
  request("/dashboard/finance"),
  request("/install?callback=payment"),
  request("/search", { method: "POST" }),
  request("/search", { headers: new Headers({ authorization: "fixture" }) }),
  request("/search", { mode: "cors" }),
  request("https://other.test/search"),
])("leaves sensitive and non-navigation traffic to the browser %#", (input) => {
  const worker = startWorker();
  expect(worker.emit("fetch", { request: input }).respondWith).not.toHaveBeenCalled();
  expect(worker.caches.open).not.toHaveBeenCalled();
});

it("stores only eligible immutable assets and completes writes independently", async () => {
  const worker = startWorker();
  const resource = request("/_next/static/chunks/entry-1234abcd.js", { mode: "cors", destination: "script" });
  for (const policy of ["private, immutable", "public, max-age=31536000, immutable"]) {
    const response = new Response("entry", { headers: { "Content-Type": "application/javascript", "Cache-Control": policy } });
    Object.defineProperty(response, "type", { value: "basic" });
    worker.fetch.mockResolvedValue(response);
    const { respondWith, waitUntil } = worker.emit("fetch", { request: resource });
    expect(await respondWith.mock.calls[0][0]).toBe(response);
    await waitUntil.mock.calls[0][0];
    expect(worker.cache.put).toHaveBeenCalledTimes(policy.startsWith("public") ? 1 : 0);
  }
});

it("waits for normal activation and only deletes older caches owned by Saffa", async () => {
  const worker = startWorker();
  worker.fetch.mockResolvedValue(new Response("صفا", { headers: { "content-type": "text/html" } }));
  await worker.emit("install").waitUntil.mock.calls[0][0];
  expect(worker.skipWaiting).not.toHaveBeenCalled();
  const [activeCache] = worker.caches.open.mock.calls[0];
  worker.caches.keys.mockResolvedValue(["other-app", activeCache, "saffa-pwa-old-assets"]);
  await worker.emit("activate").waitUntil.mock.calls[0][0];
  expect(worker.claim).not.toHaveBeenCalled();
  expect(worker.caches.delete.mock.calls).toEqual([["saffa-pwa-old-assets"]]);
});

it("recovers from an invalid cached chunk without serving it", async () => {
  const worker = startWorker();
  const resource = request("/_next/static/chunks/entry-1234abcd.js", { mode: "cors", destination: "script" });
  worker.cache.match.mockResolvedValue(new Response("<html>broken</html>", { headers: { "Content-Type": "text/html" } }));
  const healthy = new Response("entry", { headers: { "Content-Type": "application/javascript" } });
  worker.fetch.mockResolvedValue(healthy);
  const { respondWith } = worker.emit("fetch", { request: resource });
  expect(await respondWith.mock.calls[0][0]).toBe(healthy);
  expect(worker.cache.delete).toHaveBeenCalledWith(resource);
});
