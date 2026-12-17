import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { DEMO_VISITOR, DEMO_VISITOR_COOKIE_NAME } from "@/lib/demo/visitor-session";
import { DEMO_COOKIE_NAME, signDemoSession } from "@/lib/demo/session";
import { resetDemoStore } from "@/lib/demo/store";
import { findVisitor } from "@/lib/demo/visitors";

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

const { DEMO_GOOGLE_CODE, demoUserAuthDriver: driver } = await import("./demo");

const signIn = async () => driver.completeGoogleSignIn(new URLSearchParams({ code: DEMO_GOOGLE_CODE }));

describe("demo user auth driver", () => {
  beforeEach(() => {
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
    jar = new Map();
    resetDemoStore();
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
    expect(await driver.startGoogleSignIn({ origin: "http://localhost:3000", next: "/favorites?x=1" })).toEqual({
      url: "/demo/google?next=%2Ffavorites%3Fx%3D1",
    });
  });

  it("a cancelled or broken callback signs nobody in", async () => {
    expect(await driver.completeGoogleSignIn(new URLSearchParams({ error: "access_denied" }))).toEqual({ ok: false, reason: "cancelled" });
    expect(await driver.completeGoogleSignIn(new URLSearchParams({ code: "forged" }))).toEqual({ ok: false, reason: "failed" });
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

  it("a visitor this process has never seen is still accepted (memory is per instance)", async () => {
    await signIn();
    const cookie = jar.get(DEMO_VISITOR_COOKIE_NAME) ?? "";
    resetDemoStore();
    jar = new Map([[DEMO_VISITOR_COOKIE_NAME, cookie]]);
    expect((await driver.getSession()).state).toBe("user");
  });

  it("delete account removes the visitor and the session; the next sign-in is a new, empty account", async () => {
    await signIn();
    expect(await driver.deleteAccount()).toEqual({ ok: true });
    expect(findVisitor(DEMO_VISITOR.userId)).toBeUndefined();
    expect((await driver.getSession()).state).toBe("anonymous");
    expect(await driver.deleteAccount()).toEqual({ ok: false, reason: "anonymous" });
    await signIn();
    expect(findVisitor(DEMO_VISITOR.userId)).toBeDefined();
  });

  it("is independent of the demo admin cookie", async () => {
    jar.set(DEMO_COOKIE_NAME, await signDemoSession());
    expect(await driver.getSession()).toEqual({ state: "anonymous" });
    await signIn();
    await driver.signOut("local");
    expect(jar.has(DEMO_COOKIE_NAME)).toBe(true);
  });
});
