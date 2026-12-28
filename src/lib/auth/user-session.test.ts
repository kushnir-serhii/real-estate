import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_VISITOR_COOKIE_NAME, signVisitorSession, DEMO_VISITOR } from "@/lib/demo/visitor-session";

const jar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined), set: () => undefined }),
}));
// React `cache` memoises per request; outside one it must not hold results between tests.
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T>(fn: T): T => fn }));

// A visitor the store doesn't know is accepted: the cookie is signed.
vi.mock("@/lib/db/payload/visitors", () => ({
  findVisitor: async () => null,
  signInDemoVisitor: vi.fn(),
  bumpVisitorSessionVersion: vi.fn(),
  deleteVisitor: vi.fn(),
}));

const { getUserSession } = await import("./user-session");

describe("getUserSession (demo)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    jar.clear();
  });

  const withCookie = async () => {
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
    jar.set(DEMO_VISITOR_COOKIE_NAME, await signVisitorSession({ ...DEMO_VISITOR, version: 0 }));
  };

  it("returns the visitor when accounts are on", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "");
    await withCookie();
    expect(await getUserSession()).toEqual({ state: "user", userId: DEMO_VISITOR.userId, email: DEMO_VISITOR.email, name: DEMO_VISITOR.name });
  });

  it("is anonymous when accounts are off, whatever the cookie says", async () => {
    vi.stubEnv("DATABASE_URL", "");
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "off");
    await withCookie();
    expect(await getUserSession()).toEqual({ state: "anonymous" });
  });
});
