import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ACCOUNT_HINT_COOKIE } from "@/lib/auth/account-hint";
import { signDemoSession, DEMO_COOKIE_NAME } from "@/lib/demo/session";
import { DEMO_VISITOR, DEMO_VISITOR_COOKIE_NAME, signVisitorSession } from "@/lib/demo/visitor-session";
import { updateSession } from "./proxy";

const request = (path: string, cookies: Record<string, string> = {}) =>
  new NextRequest(`http://localhost:3000${path}`, {
    headers: { cookie: Object.entries(cookies).map(([name, value]) => `${name}=${value}`).join("; ") },
  });

const visitorCookie = async () => ({ [DEMO_VISITOR_COOKIE_NAME]: await signVisitorSession({ ...DEMO_VISITOR, version: 0 }) });
const location = (response: Response) => {
  const header = response.headers.get("location");
  return header ? new URL(header).pathname + new URL(header).search : null;
};
const setCookie = (response: Response) => response.headers.get("set-cookie") ?? "";

describe("proxy on the demo driver", () => {
  beforeEach(() => {
    vi.stubEnv("DATA_DRIVER", "demo");
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "");
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sends an anonymous visitor from /account to /sign-in with next, and drops a stale hint", async () => {
    const response = await updateSession(request("/account/x?y=1", { [ACCOUNT_HINT_COOKIE]: "1" }));
    expect(location(response)).toBe("/sign-in?next=%2Faccount%2Fx%3Fy%3D1");
    expect(setCookie(response)).toMatch(new RegExp(`${ACCOUNT_HINT_COOKIE}=;`));
    expect(response.headers.get("x-robots-tag")).toBe("noindex, nofollow");
  });

  it("lets a signed-in visitor into /account and sets the hint when it is missing", async () => {
    const cookies = await visitorCookie();
    const missing = await updateSession(request("/account", cookies));
    expect(location(missing)).toBeNull();
    expect(setCookie(missing)).toContain(`${ACCOUNT_HINT_COOKIE}=1`);
    const present = await updateSession(request("/account", { ...cookies, [ACCOUNT_HINT_COOKIE]: "1" }));
    expect(setCookie(present)).toBe("");
  });

  it("sends a signed-in visitor from /sign-in to /account; an anonymous one stays", async () => {
    expect(location(await updateSession(request("/sign-in", await visitorCookie())))).toBe("/account");
    expect(location(await updateSession(request("/sign-in")))).toBeNull();
  });

  it("a session that ended elsewhere stays on /sign-in (no redirect loop with /account) and loses the hint", async () => {
    const response = await updateSession(request("/sign-in?next=%2Faccount&ended=1", { ...(await visitorCookie()), [ACCOUNT_HINT_COOKIE]: "1" }));
    expect(location(response)).toBeNull();
    expect(setCookie(response)).toMatch(new RegExp(`${ACCOUNT_HINT_COOKIE}=;`));
  });

  it("a signed-in visitor on /sign-in goes to a valid next, never to another origin or the plumbing", async () => {
    const cookies = await visitorCookie();
    expect(location(await updateSession(request("/sign-in?next=%2Fcatalog%3Fdeal%3Dsell%23x", cookies)))).toBe("/catalog?deal=sell");
    for (const next of ["//evil.com", "https%3A%2F%2Fevil.com", "%2F%5Cevil.com", "%2Fauth%2Fcallback", "%2Fsign-in"]) {
      expect(location(await updateSession(request(`/sign-in?next=${next}`, cookies)))).toBe("/account");
    }
  });

  it("the admin cookie is no visitor session, and the visitor cookie is no admin session", async () => {
    const admin = { [DEMO_COOKIE_NAME]: await signDemoSession() };
    expect(location(await updateSession(request("/account", admin)))).toMatch(/^\/sign-in/);
    expect(location(await updateSession(request("/admin/leads", await visitorCookie())))).toMatch(/^\/admin\/sign-in/);
    expect(location(await updateSession(request("/admin/leads", admin)))).toBeNull();
    expect(location(await updateSession(request("/admin/sign-in", admin)))).toBe("/admin/leads");
  });

  it("leaves /auth and /api/account to their handlers", async () => {
    expect(location(await updateSession(request("/auth/callback")))).toBeNull();
    expect(location(await updateSession(request("/api/account/favorites")))).toBeNull();
  });

  it("with accounts off, the account paths pass straight through (to the 404)", async () => {
    vi.stubEnv("NEXT_PUBLIC_ACCOUNTS", "off");
    expect(location(await updateSession(request("/account")))).toBeNull();
    expect(location(await updateSession(request("/sign-in", await visitorCookie())))).toBeNull();
    // Admin is unaffected.
    expect(location(await updateSession(request("/admin/leads")))).toMatch(/^\/admin\/sign-in/);
  });
});
