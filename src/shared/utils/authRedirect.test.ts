import { describe, expect, it } from "vitest";
import { isSafeInternalPath } from "./authRedirect";

describe("auth return destinations", () => {
  it.each([
    "/",
    "/search?page=2&sort=newest",
    "/dashboard/schedules/appointment/appointment-id?salon=another-id",
    "/admin/seo/cache",
    "/salons/salon-id/book?consultation=quote-id",
  ])("accepts %s", (path) => expect(isSafeInternalPath(path)).toBe(true));

  it.each([
    "//example.invalid",
    "/\\example.invalid",
    "/\t/example.invalid",
    "/dashboard/../auth/login",
    "/dashboard/%2e%2e/auth/login",
    "/auth/logout",
    "/guides/%2fexample.invalid",
    "/api/seo/revalidate",
    "/unknown",
  ])("rejects %s", (path) => expect(isSafeInternalPath(path)).toBe(false));
});
