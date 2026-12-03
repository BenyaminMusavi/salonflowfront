import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { serverApiGet } from "./serverApi";

const fetchMock = vi.fn();

beforeEach(() => {
  vi.stubGlobal("fetch", fetchMock);
  vi.stubEnv("NEXT_PUBLIC_API_DOMAIN", "https://api.example.test/");
  vi.stubEnv("API_SERVER_URL", "");
});
afterEach(() => {
  fetchMock.mockReset();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

describe("serverApiGet", () => {
  it("unwraps { data } and asks Next to cache for the given window", async () => {
    fetchMock.mockResolvedValue(json(200, { data: { name: "x" } }));
    await expect(serverApiGet("/api/salons/1", { revalidate: 300, tags: ["salon"] })).resolves.toEqual({
      status: "ok",
      data: { name: "x" },
    });
    const [url, init] = fetchMock.mock.calls[0];
    expect(url).toBe("https://api.example.test/api/salons/1");
    expect(init.next).toEqual({ revalidate: 300, tags: ["salon"] });
    // Anonymous: no token or salon header can ever be cached into public HTML.
    expect(init.headers).toEqual({ Accept: "application/json" });
  });

  it("tells a missing resource from an outage", async () => {
    fetchMock.mockResolvedValueOnce(json(404, {}));
    await expect(serverApiGet("/x", { revalidate: 1 })).resolves.toEqual({ status: "not-found" });
    fetchMock.mockResolvedValueOnce(json(503, {}));
    await expect(serverApiGet("/x", { revalidate: 1 })).resolves.toMatchObject({ status: "error" });
    fetchMock.mockRejectedValueOnce(new DOMException("timeout", "TimeoutError"));
    await expect(serverApiGet("/x", { revalidate: 1 })).resolves.toMatchObject({ status: "error" });
  });

  it("prefers the internal API address when set", async () => {
    vi.stubEnv("API_SERVER_URL", "http://10.0.0.5:8080");
    fetchMock.mockResolvedValue(json(200, { data: 1 }));
    await serverApiGet("/y", { revalidate: 1 });
    expect(fetchMock.mock.calls[0][0]).toBe("http://10.0.0.5:8080/y");
  });

  it.each([{}, { data: null }])("treats an incomplete successful response as a contract error", async (body) => {
    fetchMock.mockResolvedValueOnce(json(200, body));
    await expect(serverApiGet("/x", { revalidate: 1 })).resolves.toEqual({
      status: "error",
      reason: "missing-data",
    });
  });
});
