import { NextRequest } from "next/server";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_HINT_COOKIE, SIGNED_OUT_COOKIE } from "@/lib/auth/account-hint";
import { MERGE_COOKIE, packMergeIds } from "@/lib/auth/merge-cookie";
import { buildDemoSeed } from "@/lib/demo/seed";
import { openContractDatabase } from "@/lib/db/payload-test-database";
import { DEMO_VISITOR, DEMO_VISITOR_COOKIE_NAME, signVisitorSession } from "@/lib/demo/visitor-session";

// A cookie jar standing in for `cookies()`; `headers()` is only read for the (non-production) request origin.
const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    has: (name: string) => jar.has(name),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (value === "" || options?.maxAge === 0) jar.delete(name);
      else jar.set(name, value);
    },
  }),
  headers: async () => new Headers({ host: "localhost:3000" }),
}));
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T>(fn: T): T => fn }));
vi.mock("@/lib/db/user-favorites", async (importOriginal) => {
  const real = await importOriginal<typeof import("@/lib/db/user-favorites")>();
  return { ...real, mergeUserFavorites: vi.fn(real.mergeUserFavorites) };
});

const favorites = await import("@/app/api/account/favorites/route");
const favoriteById = await import("@/app/api/account/favorites/[id]/route");
const callback = await import("@/app/(app)/auth/callback/route");
const actions = await import("@/features/account/actions");
const userFavorites = await import("@/lib/db/user-favorites");

const ids = buildDemoSeed(Date.now()).properties.filter((row) => row.status === "published").map((row) => row.id);
const [P1, P2, P3] = ids;
const ORIGIN = "http://localhost:3000";

const json = (url: string, init: { method?: string; body?: string; origin?: string | null; headers?: Record<string, string> } = {}) =>
  new Request(`${ORIGIN}${url}`, {
    method: init.method ?? "GET",
    body: init.body,
    headers: { ...(init.origin === null ? {} : { origin: init.origin ?? ORIGIN }), ...init.headers },
  });
const ctx = (id: string) => ({ params: Promise.resolve({ id }) });

const signInAsVisitor = async () => {
  jar.set(DEMO_VISITOR_COOKIE_NAME, await signVisitorSession({ ...DEMO_VISITOR, version: 0 }));
};

/** The digest Next puts on the error `redirect()` throws: `NEXT_REDIRECT;replace;<url>;307;`. */
const redirectTarget = async (run: () => Promise<unknown>): Promise<string> => {
  try {
    await run();
  } catch (error) {
    const digest = typeof error === "object" && error !== null && "digest" in error ? String(error.digest) : "";
    if (digest.startsWith("NEXT_REDIRECT")) return digest.split(";")[2];
    throw error;
  }
  throw new Error("expected a redirect");
};

let database: Awaited<ReturnType<typeof openContractDatabase>>;
beforeAll(async () => {
  database = await openContractDatabase();
}, 180_000);
afterAll(async () => {
  await database?.close();
}, 30_000);

/** The demo visitor as the seed made it: sessions never ended, the seeded saved properties. */
const restoreDemoVisitor = async () => {
  const { ensureVisitorRecord } = await import("@/lib/db/payload/visitors");
  const { payload } = database;
  await ensureVisitorRecord(DEMO_VISITOR.userId);
  await payload.update({ collection: "customers", id: DEMO_VISITOR.userId, data: { session_version: 0 } });
  await payload.delete({ collection: "favorites", where: { customer: { equals: DEMO_VISITOR.userId } } });
  for (const row of buildDemoSeed(Date.now()).favorites.filter((favorite) => favorite.user_id === DEMO_VISITOR.userId)) {
    await payload.create({
      collection: "favorites",
      data: { customer: row.user_id, property: row.property_id, createdAt: row.created_at },
    });
  }
};

describe("account API and callback (demo)", () => {
  beforeEach(async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "");
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
    jar.clear();
    await restoreDemoVisitor();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  describe("GET /api/account/favorites", () => {
    it("401 for an anonymous caller, never cached", async () => {
      const response = await favorites.GET(json("/api/account/favorites"));
      expect(response.status).toBe(401);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
    });

    it("the visitor's ids, never cached", async () => {
      await signInAsVisitor();
      const response = await favorites.GET(json("/api/account/favorites"));
      expect(response.status).toBe(200);
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(((await response.json()) as { ids: string[] }).ids).toHaveLength(3);
    });

    it("404 when accounts are off", async () => {
      vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "off");
      await signInAsVisitor();
      expect((await favorites.GET(json("/api/account/favorites"))).status).toBe(404);
    });
  });

  describe("POST / DELETE /api/account/favorites/[id]", () => {
    it("adds and removes, answering the resulting list", async () => {
      await signInAsVisitor();
      const added = await favoriteById.POST(json(`/api/account/favorites/${P3}`, { method: "POST" }), ctx(P3));
      expect(added.status).toBe(200);
      expect(((await added.json()) as { ids: string[] }).ids[0]).toBe(P3);
      const removed = await favoriteById.DELETE(json(`/api/account/favorites/${P3}`, { method: "DELETE" }), ctx(P3));
      expect(((await removed.json()) as { ids: string[] }).ids).not.toContain(P3);
    });

    it("401 anonymous, 400 for a bad id, 403 for a foreign origin", async () => {
      expect((await favoriteById.POST(json(`/api/account/favorites/${P1}`, { method: "POST" }), ctx(P1))).status).toBe(401);
      await signInAsVisitor();
      expect((await favoriteById.POST(json("/api/account/favorites/nope", { method: "POST" }), ctx("nope"))).status).toBe(400);
      expect((await favoriteById.DELETE(json("/api/account/favorites/1", { method: "DELETE" }), ctx("1"))).status).toBe(400);
      const foreign = await favoriteById.POST(json(`/api/account/favorites/${P1}`, { method: "POST", origin: "https://evil.example" }), ctx(P1));
      expect(foreign.status).toBe(403);
      expect((await favoriteById.DELETE(json(`/api/account/favorites/${P1}`, { method: "DELETE", origin: "https://evil.example" }), ctx(P1))).status).toBe(403);
    });

    it("a foreign origin changes nothing", async () => {
      await signInAsVisitor();
      const before = await (await favorites.GET(json("/api/account/favorites"))).json();
      await favoriteById.POST(json(`/api/account/favorites/${P3}`, { method: "POST", origin: "https://evil.example" }), ctx(P3));
      expect(await (await favorites.GET(json("/api/account/favorites"))).json()).toEqual(before);
    });

    it("answers `ids: null` for a visitor the site has no record of", async () => {
      jar.set(DEMO_VISITOR_COOKIE_NAME, await signVisitorSession({ userId: crypto.randomUUID(), email: "x@example.com", name: "X", version: 0 }));
      expect(await (await favorites.GET(json("/api/account/favorites"))).json()).toEqual({ ids: null });
      expect(await (await favoriteById.POST(json(`/api/account/favorites/${P1}`, { method: "POST" }), ctx(P1))).json()).toEqual({ ids: null });
    });
  });

  describe("POST /api/account/favorites (merge)", () => {
    const post = (body: string, init: { origin?: string | null; headers?: Record<string, string> } = {}) =>
      favorites.POST(json("/api/account/favorites", { method: "POST", body, ...init }));

    it("merges the browser's list", async () => {
      await signInAsVisitor();
      const response = await post(JSON.stringify({ ids: [P1, P2] }));
      expect(response.status).toBe(200);
      const { ids: merged } = (await response.json()) as { ids: string[] };
      expect(merged.slice(0, 2)).toEqual([P1, P2]);
    });

    it("401 anonymous, 403 foreign origin, 400 malformed, 413 oversized", async () => {
      expect((await post(JSON.stringify({ ids: [P1] }))).status).toBe(401);
      await signInAsVisitor();
      expect((await post(JSON.stringify({ ids: [P1] }), { origin: "https://evil.example" })).status).toBe(403);
      expect((await post("{not json")).status).toBe(400);
      expect((await post(JSON.stringify({ ids: ["nope"] }))).status).toBe(400);
      expect((await post(JSON.stringify({ ids: Array.from({ length: 101 }, () => P1) }))).status).toBe(400);
      expect((await post(JSON.stringify({ ids: [P1], padding: "x".repeat(9000) }))).status).toBe(413);
      expect((await post(JSON.stringify({ ids: [P1] }), { headers: { "content-length": "999999" } })).status).toBe(413);
    });
  });

  describe("GET /auth/callback", () => {
    const callbackRequest = (query: string) => new NextRequest(`${ORIGIN}/auth/callback?${query}`);
    /** The stub round-trip start: the state nonce ends up in a cookie and in the stub URL. */
    const startSignIn = async (ids: string[] = []) => {
      const form = new FormData();
      form.set("next", "/catalog?deal=sell");
      form.set("ids", ids.join(","));
      const url = new URL(await redirectTarget(() => actions.signInWithGoogle(form)), ORIGIN);
      return { state: url.searchParams.get("state") ?? "", url };
    };
    /** Relative on purpose: the visitor stays on the host that received the cookies. */
    const location = (response: Response) => response.headers.get("location");

    it("the sign-in action sends the visitor to the stub with a safe next and keeps the ids in a packed cookie", async () => {
      const { url, state } = await startSignIn([P1, P2, "not-a-uuid"]);
      expect(url.pathname).toBe("/demo/google");
      expect(url.searchParams.get("next")).toBe("/catalog?deal=sell");
      expect(state).toMatch(/^[0-9a-f-]{36}$/);
      expect(jar.get(MERGE_COOKIE)).toBe(packMergeIds([P1, P2]));
    });

    it("an unsafe next is replaced by /", async () => {
      const form = new FormData();
      form.set("next", "//evil.example");
      const url = new URL(await redirectTarget(() => actions.signInWithGoogle(form)), ORIGIN);
      expect(url.searchParams.get("next")).toBe("/");
    });

    it("signs in, merges the ids, sets the hint, clears dh_merge and lands on next", async () => {
      const { state } = await startSignIn([P3]);
      const response = await callback.GET(callbackRequest(`code=demo&state=${state}&next=%2Fcatalog%3Fdeal%3Dsell`));
      expect(location(response)).toBe("/catalog?deal=sell");
      expect(response.headers.get("cache-control")).toBe("private, no-store");
      expect(jar.get(ACCOUNT_HINT_COOKIE)).toBe("1");
      expect(jar.has(MERGE_COOKIE)).toBe(false);
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(true);
      const list = await (await favorites.GET(json("/api/account/favorites"))).json();
      expect((list as { ids: string[] }).ids[0]).toBe(P3);
    });

    it("never redirects off our origin, whatever next says", async () => {
      for (const next of ["//evil.example", "https://evil.example", "/\\evil.example", "/auth/callback", "/sign-in"]) {
        const { state } = await startSignIn();
        const response = await callback.GET(callbackRequest(`code=demo&state=${state}&next=${encodeURIComponent(next)}`));
        expect(location(response)).toBe("/");
      }
    });

    it("cancel and failure go to /sign-in?error=google and clear dh_merge", async () => {
      let { state } = await startSignIn([P1]);
      let response = await callback.GET(callbackRequest(`error=access_denied&state=${state}&next=%2Fcatalog`));
      expect(location(response)).toBe("/sign-in?error=google&next=%2Fcatalog");
      expect(jar.has(MERGE_COOKIE)).toBe(false);
      expect(jar.has(ACCOUNT_HINT_COOKIE)).toBe(false);

      ({ state } = await startSignIn([P1]));
      response = await callback.GET(callbackRequest(`code=wrong&state=${state}`));
      expect(location(response)).toBe("/sign-in?error=google");
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(false);
    });

    it("a forged GET (no state cookie, wrong state) signs nobody in", async () => {
      const response = await callback.GET(callbackRequest("code=demo&state=guess"));
      expect(location(response)).toBe("/sign-in?error=google");
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(false);
      const { state } = await startSignIn();
      expect(state).not.toBe("guess");
      const second = await callback.GET(callbackRequest("code=demo&state=guess"));
      expect(location(second)).toBe("/sign-in?error=google");
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(false);
    });

    it("a failed merge doesn't fail the sign-in, the hint asks the browser to repeat it", async () => {
      vi.spyOn(console, "error").mockImplementation(() => undefined);
      vi.mocked(userFavorites.mergeUserFavorites).mockRejectedValueOnce(new Error("boom"));
      const { state } = await startSignIn([P1]);
      const response = await callback.GET(callbackRequest(`code=demo&state=${state}&next=%2Fcatalog`));
      expect(location(response)).toBe("/catalog");
      expect(jar.get(ACCOUNT_HINT_COOKIE)).toBe("merge");
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(true);
    });

    it("404 when accounts are off", async () => {
      vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "off");
      expect((await callback.GET(callbackRequest("code=demo&state=x"))).status).toBe(404);
    });
  });

  describe("sign-out and delete actions", () => {
    it("sign out ends this session, drops the hint and sets the one-shot flag", async () => {
      await signInAsVisitor();
      jar.set(ACCOUNT_HINT_COOKIE, "1");
      expect(await redirectTarget(() => actions.signOut())).toBe("/");
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(false);
      expect(jar.has(ACCOUNT_HINT_COOKIE)).toBe(false);
      expect(jar.get(SIGNED_OUT_COOKIE)).toBe("out");
    });

    it("delete needs the typed word, then removes the account and flags `deleted`", async () => {
      await signInAsVisitor();
      const wrong = new FormData();
      wrong.set("confirm", "так");
      expect(await actions.deleteAccount({ status: "idle" }, wrong)).toMatchObject({ status: "error", reason: "confirm" });
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(true);

      const right = new FormData();
      right.set("confirm", " видалити ");
      expect(await redirectTarget(() => actions.deleteAccount({ status: "idle" }, right))).toBe("/");
      expect(jar.get(SIGNED_OUT_COOKIE)).toBe("deleted");
      expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(false);
    });

    it("delete without a session goes to sign-in", async () => {
      const right = new FormData();
      right.set("confirm", "ВИДАЛИТИ");
      expect(await redirectTarget(() => actions.deleteAccount({ status: "idle" }, right))).toBe("/sign-in?next=%2Faccount");
    });
  });
});
