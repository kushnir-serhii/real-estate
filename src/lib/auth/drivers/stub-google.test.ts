import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_VISITOR, DEMO_VISITOR_COOKIE_NAME } from "@/lib/demo/visitor-session";

// One cookie jar per "browser": switching `jar` simulates another browser talking to the same process.
type Jar = Map<string, string>;
let jar: Jar = new Map();

vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (value === "" || options?.maxAge === 0) jar.delete(name);
      else jar.set(name, value);
    },
  }),
}));

const { DEMO_GOOGLE_CODE, createStubGoogleAuthDriver } = await import("./stub-google");

// Visitor accounts in memory: the session version of each one.
const versions = new Map<string, number>();
const driver = createStubGoogleAuthDriver({
  getSessionVersion: async (userId) => versions.get(userId) ?? null,
  signIn: async () => {
    const sessionVersion = versions.get(DEMO_VISITOR.userId) ?? 0;
    versions.set(DEMO_VISITOR.userId, sessionVersion);
    return { userId: DEMO_VISITOR.userId, email: DEMO_VISITOR.email, name: DEMO_VISITOR.name, sessionVersion };
  },
  bumpSessionVersion: async (userId) => void versions.set(userId, (versions.get(userId) ?? 0) + 1),
  remove: async (userId) => void versions.delete(userId),
});

/** The whole stub round-trip: start (sets the state cookie), then the stub page's link back to the callback. */
const signIn = async () => {
  const { url } = await driver.startGoogleSignIn({ origin: "http://localhost:3000", next: "/" });
  const state = new URL(url, "http://localhost").searchParams.get("state") ?? "";
  return driver.completeGoogleSignIn(new URLSearchParams({ code: DEMO_GOOGLE_CODE, state }));
};

describe("stub Google auth driver", () => {
  beforeEach(() => {
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
    jar = new Map();
    versions.clear();
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("is anonymous until the stub consent completes, then the demo visitor", async () => {
    expect(await driver.getSession()).toEqual({ state: "anonymous" });
    const result = await signIn();
    expect(result).toEqual({ ok: true, user: { userId: DEMO_VISITOR.userId, email: DEMO_VISITOR.email, name: DEMO_VISITOR.name } });
    expect(await driver.getSession()).toEqual({ state: "user", userId: DEMO_VISITOR.userId, email: DEMO_VISITOR.email, name: DEMO_VISITOR.name });
    expect(jar.has(DEMO_VISITOR_COOKIE_NAME)).toBe(true);
  });

  it("start points at the stub consent page with the target path", async () => {
    const { url } = await driver.startGoogleSignIn({ origin: "http://localhost:3000", next: "/favorites?x=1" });
    expect(url).toMatch(/^\/demo\/google\?next=%2Ffavorites%3Fx%3D1&state=[0-9a-f-]{36}$/);
  });

  it("a forged callback is refused: no state cookie, a wrong state, or a state used twice", async () => {
    const forged = () => driver.completeGoogleSignIn(new URLSearchParams({ code: DEMO_GOOGLE_CODE, state: "x" }));
    expect(await forged()).toEqual({ ok: false, reason: "failed" });
    expect(await driver.completeGoogleSignIn(new URLSearchParams({ code: DEMO_GOOGLE_CODE }))).toEqual({ ok: false, reason: "failed" });

    const { url } = await driver.startGoogleSignIn({ origin: "http://localhost:3000", next: "/" });
    const state = new URL(url, "http://localhost").searchParams.get("state") ?? "";
    expect(await forged()).toEqual({ ok: false, reason: "failed" });
    // The failed attempt consumed the state: the right one no longer works either.
    expect(await driver.completeGoogleSignIn(new URLSearchParams({ code: DEMO_GOOGLE_CODE, state }))).toEqual({ ok: false, reason: "failed" });
    expect(await driver.getSession()).toEqual({ state: "anonymous" });

    await signIn();
    const again = new URLSearchParams({ code: DEMO_GOOGLE_CODE, state });
    expect(await driver.completeGoogleSignIn(again)).toEqual({ ok: false, reason: "failed" });
  });

  it("a cancelled or broken callback signs nobody in", async () => {
    expect(await driver.completeGoogleSignIn(new URLSearchParams({ error: "access_denied" }))).toEqual({ ok: false, reason: "cancelled" });
    expect(await driver.completeGoogleSignIn(new URLSearchParams({ code: "forged", state: "x" }))).toEqual({ ok: false, reason: "failed" });
    expect(await driver.completeGoogleSignIn(new URLSearchParams())).toEqual({ ok: false, reason: "failed" });
    expect(await driver.getSession()).toEqual({ state: "anonymous" });
  });

  it("local sign-out ends this browser only", async () => {
    await signIn();
    const other = new Map(jar);
    await driver.signOut("local");
    expect((await driver.getSession()).state).toBe("anonymous");
    jar = other;
    expect((await driver.getSession()).state).toBe("user");
  });

  it("sign out everywhere invalidates the cookies of other browsers", async () => {
    await signIn();
    const first = new Map(jar);
    jar = new Map();
    await signIn();
    const second = new Map(jar);
    expect((await driver.getSession()).state).toBe("user");

    await driver.signOut("global");
    expect((await driver.getSession()).state).toBe("anonymous");
    jar = first;
    expect((await driver.getSession()).state).toBe("anonymous");
    jar = second;
    expect((await driver.getSession()).state).toBe("anonymous");

    // A new sign-in after that works.
    jar = new Map();
    await signIn();
    expect((await driver.getSession()).state).toBe("user");
  });

  it("a visitor the store does not know is still accepted (the cookie is signed)", async () => {
    await signIn();
    const cookie = jar.get(DEMO_VISITOR_COOKIE_NAME) ?? "";
    versions.clear();
    jar = new Map([[DEMO_VISITOR_COOKIE_NAME, cookie]]);
    expect((await driver.getSession()).state).toBe("user");
  });

  it("delete account removes the visitor and the session; the next sign-in is a new, empty account", async () => {
    await signIn();
    expect(await driver.deleteAccount()).toEqual({ ok: true });
    expect(versions.has(DEMO_VISITOR.userId)).toBe(false);
    expect((await driver.getSession()).state).toBe("anonymous");
    expect(await driver.deleteAccount()).toEqual({ ok: false, reason: "anonymous" });
    await signIn();
    expect(versions.has(DEMO_VISITOR.userId)).toBe(true);
  });
});
