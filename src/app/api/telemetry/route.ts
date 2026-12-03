import { z } from "zod";
import { searchIndexingEnabled, siteOrigin } from "@/shared/seo/siteConfig";
import { acquisitionSources, funnelEvents, publicPageGroups, vitals } from "@/shared/seo/telemetryContract";

const maxBytes = 1024;
const context = {
  source: z.enum(acquisitionSources),
  pageGroup: z.enum(publicPageGroups).nullable(),
};
const record = z.union([
  z.strictObject({ ...context, event: z.enum(funnelEvents) }),
  z.strictObject({
    ...context,
    pageGroup: z.enum(publicPageGroups),
    event: z.literal("web_vital"),
    metric: z.enum(vitals),
    value: z.number().min(0).max(600_000),
  }),
]);

function response(status: number) {
  return new Response(null, { status, headers: { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" } });
}

function collector() {
  const destination = process.env.SAFFA_TELEMETRY_SINK_URL;
  const token = process.env.SAFFA_TELEMETRY_SINK_TOKEN;
  if (!searchIndexingEnabled || !destination || !token || /\s/.test(token)) return null;
  try {
    const url = new URL(destination);
    if (url.protocol !== "https:" || url.origin === siteOrigin || url.username || url.password || url.search || url.hash) {
      return null;
    }
    return { url, token };
  } catch {
    return null;
  }
}

export async function POST(request: Request) {
  const target = collector();
  if (!target) return response(404);
  if (request.headers.get("origin") !== siteOrigin) return response(403);
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") return response(415);
  if (Number(request.headers.get("content-length")) > maxBytes) return response(413);
  const reader = request.body?.getReader();
  if (!reader) return response(400);

  let bytes = 0;
  let body = "";
  try {
    const decoder = new TextDecoder("utf-8", { fatal: true });
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      bytes += chunk.value.byteLength;
      if (bytes > maxBytes) {
        void reader.cancel().catch(() => {});
        return response(413);
      }
      body += decoder.decode(chunk.value, { stream: true });
    }
    body += decoder.decode();
  } catch {
    return response(400);
  } finally {
    reader.releaseLock();
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(body);
  } catch {
    return response(400);
  }
  const validated = record.safeParse(parsed);
  if (!validated.success) return response(400);

  try {
    const result = await fetch(target.url, {
      method: "POST",
      headers: { Authorization: `Bearer ${target.token}`, "Content-Type": "application/json" },
      body: JSON.stringify(validated.data),
      redirect: "error",
      cache: "no-store",
      signal: AbortSignal.timeout(2000),
    });
    return response(result.ok ? 204 : 502);
  } catch {
    return response(502);
  }
}
