import { afterEach, describe, expect, it, vi } from "vitest";
import { DEMO_VISITOR_COOKIE_NAME, signVisitorSession, DEMO_VISITOR } from "@/lib/demo/visitor-session";

const jar = new Map<string, string>();

vi.mock("next/headers", () => ({
  cookies: async () => ({ get: (name: string) => (jar.has(name) ? { name, value: jar.get(name) } : undefined), set: () => undefined }),
}));
// React `cache` memoises per request; outside one it must not hold results between tests.
vi.mock("react", async (importOriginal) => ({ ...(await importOriginal<typeof import("react")>()), cache: <T>(fn: T): T => fn }));

const { getUserSession } = await import("./user-session");

describe("getUserSession (demo driver)", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    jar.clear();
  });

  const withCookie = async () => {
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
    jar.set(DEMO_VISITOR_COOKIE_NAME, await signVisitorSession({ ...DEMO_VISITOR, version: 0 }));
  };

  it("returns the visitor when accounts are on", async () => {
    vi.stubEnv("DATA_DRIVER", "demo");
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "");
    await withCookie();
    expect(await getUserSession()).toEqual({ state: "user", userId: DEMO_VISITOR.userId, email: DEMO_VISITOR.email, name: DEMO_VISITOR.name });
  });

  it("is anonymous when accounts are off, whatever the cookie says", async () => {
    vi.stubEnv("DATA_DRIVER", "demo");
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "off");
    await withCookie();
    expect(await getUserSession()).toEqual({ state: "anonymous" });
  });
});
