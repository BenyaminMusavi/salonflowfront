/**
 * Server-side reads of PUBLIC API data for server-rendered pages (salon page, home, sitemap).
 * Anonymous only — no token, no `X-Salon-Id` — so nothing private can end up in cached HTML.
 *
 * Cache policy: every call passes `revalidate` (seconds) to Next's data cache, so a salon edit
 * shows on the public page within that window. Identical calls in one render (generateMetadata
 * + page) are deduplicated by fetch memoization.
 */

export type ServerApiResult<T> =
  | { status: "ok"; data: T }
  | { status: "not-found" }
  | { status: "error"; reason: string };

/** `API_SERVER_URL` lets the server reach the API on an internal address; else the public one. */
export function serverApiBase(): string | null {
  const raw = process.env.API_SERVER_URL || process.env.NEXT_PUBLIC_API_DOMAIN;
  return raw ? raw.replace(/\/+$/, "") : null;
}

/** Some catalog reads take ~3 s; cached pages regenerate in the background, so a visitor rarely waits. */
const DEFAULT_TIMEOUT_MS = 8000;

export async function serverApiGet<T>(
  path: string,
  options: { revalidate: number; tags?: string[]; timeoutMs?: number }
): Promise<ServerApiResult<T>> {
  const base = serverApiBase();
  if (!base) return { status: "error", reason: "no-api-base" };

  try {
    const res = await fetch(`${base}${path}`, {
      headers: { Accept: "application/json" },
      signal: AbortSignal.timeout(options.timeoutMs ?? DEFAULT_TIMEOUT_MS),
      next: { revalidate: options.revalidate, tags: options.tags },
    });
    if (res.status === 404) return { status: "not-found" };
    if (!res.ok) return { status: "error", reason: `http-${res.status}` };
    const body = (await res.json()) as { data?: T };
    if (body?.data === undefined || body.data === null) {
      return { status: "error", reason: "missing-data" };
    }
    return { status: "ok", data: body.data };
  } catch (e) {
    return { status: "error", reason: e instanceof Error ? e.name : "unknown" };
  }
}
