import { createHash, timingSafeEqual } from "node:crypto";
import { revalidatePath, revalidateTag } from "next/cache";
import { z } from "zod";
import { RouteAddress } from "@/shared/data/routeAddress";

const maxBodyBytes = 4096;
const username = z.string().min(3).max(30).regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
const eventSchema = z.strictObject({
  salonPublicId: z.uuid(),
  username,
  previousUsername: username.optional(),
  branchPublicIds: z.array(z.uuid()).max(40).optional(),
  numericSalonId: z.number().int().positive().max(Number.MAX_SAFE_INTEGER).optional(),
});

const headers = { "Cache-Control": "no-store", "X-Robots-Tag": "noindex" };

function secretDigest(value: string) {
  return createHash("sha256").update(value).digest();
}

export async function POST(request: Request) {
  const secret = process.env.SAFFA_SEO_REVALIDATION_SECRET;
  if (!secret || secret.length < 32) return new Response(null, { status: 404, headers });
  const authorization = request.headers.get("authorization") ?? "";
  if (!timingSafeEqual(secretDigest(authorization), secretDigest(`Bearer ${secret}`))) {
    return new Response(null, { status: 401, headers });
  }
  if (request.headers.get("content-type")?.split(";", 1)[0]?.trim().toLowerCase() !== "application/json") {
    return new Response(null, { status: 415, headers });
  }

  // Require a known size at this server-to-server boundary. The proxy must cap request size too.
  const length = request.headers.get("content-length");
  if (!length) return new Response(null, { status: 411, headers });
  if (!/^\d+$/.test(length) || Number(length) > maxBodyBytes) {
    return new Response(null, { status: 413, headers });
  }

  let payload: unknown;
  try {
    const body = await request.text();
    if (Buffer.byteLength(body) > maxBodyBytes) return new Response(null, { status: 413, headers });
    payload = JSON.parse(body);
  } catch {
    return new Response(null, { status: 400, headers });
  }

  const event = eventSchema.safeParse(payload);
  if (!event.success) return new Response(null, { status: 400, headers });
  const { salonPublicId, username: current, previousUsername, branchPublicIds, numericSalonId } = event.data;
  const names = new Set([current, previousUsername ?? current]);
  const id = salonPublicId.toLowerCase();

  const tags = new Set(["salon-list", "salon-sitemap", `salon-id:${id}`]);
  for (const name of names) tags.add(`salon-username:${name}`);
  for (const branch of branchPublicIds ?? []) tags.add(`branch:${branch.toLowerCase()}`);
  if (numericSalonId !== undefined) tags.add(`salon-reviews:${numericSalonId}`);
  // A publication change can revoke visibility. A cache miss is safer than serving stale data.
  for (const tag of tags) revalidateTag(tag, { expire: 0 });

  const salonPaths = [
    RouteAddress.SALONS.DETAILS(id),
    ...Array.from(names, RouteAddress.SALONS.BY_USERNAME),
  ];
  const paths = [...salonPaths, RouteAddress.HOME.BASE, RouteAddress.SEARCH.BASE, "/sitemap.xml"];
  for (const path of paths) revalidatePath(path);
  revalidatePath("/locations", "layout");

  return Response.json({ paths }, { status: 200, headers });
}
