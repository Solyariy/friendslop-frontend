import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApiError, buildUrl, errorMessage, fieldErrors, request, setSessionExpiredHandler, tokenStore } from "./client";

function json(status: number, body: unknown) {
  return new Response(body === null ? null : JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });
}

describe("buildUrl", () => {
  it("adds the trailing slash and drops empty params", () => {
    expect(buildUrl("/recipes", { search: "egg", ingredient: null, cooking_method: "", ordering: undefined })).toBe("/api/v1/recipes/?search=egg");
    expect(buildUrl("/games/3/")).toBe("/api/v1/games/3/");
  });
});

describe("error parsing", () => {
  it("handles list, string and index-keyed errors", () => {
    expect(fieldErrors({ ordering: "No admin named 'bob'." })).toEqual({ ordering: ["No admin named 'bob'."] });
    expect(fieldErrors({ links: { "1": ["YouTube video not found."] } })).toEqual({ links: ["#2: YouTube video not found."] });
    expect(fieldErrors({ title: ["Required."], detail: "x" })).toEqual({ title: ["Required."] });
  });
  it("prefers detail for the message", () => {
    expect(errorMessage({ detail: "This game is already added.", game_id: 3 })).toBe("This game is already added.");
    expect(errorMessage({ non_field_errors: ["Bad."] })).toBe("Bad.");
  });
});

describe("request with token refresh", () => {
  const fetchMock = vi.fn();
  beforeEach(() => {
    localStorage.clear();
    fetchMock.mockReset();
    vi.stubGlobal("fetch", fetchMock);
  });
  afterEach(() => vi.unstubAllGlobals());

  it("refreshes once for parallel 401s and retries with the new token", async () => {
    tokenStore.set({ access: "old", refresh: "r1" });
    let refreshCalls = 0;
    fetchMock.mockImplementation(async (url: string, init: RequestInit) => {
      if (url.endsWith("/auth/refresh/")) {
        refreshCalls++;
        await new Promise((r) => setTimeout(r, 10));
        return json(200, { access: "new", refresh: "r2" });
      }
      const auth = (init.headers as Record<string, string>).Authorization;
      return auth === "Bearer new" ? json(200, { ok: true }) : json(401, { detail: "expired" });
    });
    const results = await Promise.all([request("/a/"), request("/b/"), request("/c/")]);
    expect(results).toEqual([{ ok: true }, { ok: true }, { ok: true }]);
    expect(refreshCalls).toBe(1);
    expect(tokenStore.refresh).toBe("r2");
  });

  it("clears the session when refresh fails", async () => {
    tokenStore.set({ access: "old", refresh: "bad" });
    const expired = vi.fn();
    setSessionExpiredHandler(expired);
    fetchMock.mockImplementation(async () => json(401, { detail: "Token is invalid" }));
    await expect(request("/x/")).rejects.toBeInstanceOf(ApiError);
    expect(expired).toHaveBeenCalled();
    expect(tokenStore.access).toBeNull();
  });

  it("returns null for 204", async () => {
    tokenStore.set({ access: "a" });
    fetchMock.mockResolvedValue(new Response(null, { status: 204 }));
    expect(await request("/x/", { method: "DELETE" })).toBeNull();
  });
});
