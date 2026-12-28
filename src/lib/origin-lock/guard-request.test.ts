import { afterEach, describe, expect, it, vi } from "vitest";

import { needsAccess, refusalFor } from "./guard-request";

const ACCESS = { CF_ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com", CF_ACCESS_AUD: "app-aud" };
const LOCK = { ORIGIN_SECRET: "new", ORIGIN_SECRET_PREVIOUS: "old" };

type Options = { env?: Record<string, string>; method?: string; headers?: Record<string, string>; valid?: boolean };

const refusal = (path: string, { env = {}, method = "GET", headers = {}, valid = false }: Options = {}) =>
  refusalFor(new Request(`http://localhost${path}`, { method, headers }), path, env, async () => valid);

afterEach(() => vi.unstubAllEnvs());

describe("origin lock", () => {
  it("is off without ORIGIN_SECRET", async () => expect(await refusal("/")).toBeNull());
  it("refuses a request without the right header", async () => {
    expect(await refusal("/", { env: LOCK })).toBe("origin");
    expect(await refusal("/_next/static/a.js", { env: LOCK })).toBe("origin");
    expect(await refusal("/", { env: LOCK, headers: { "x-origin-auth": "wrong" } })).toBe("origin");
  });
  it("accepts the current and the previous secret", async () => {
    expect(await refusal("/", { env: LOCK, headers: { "x-origin-auth": "new" } })).toBeNull();
    expect(await refusal("/", { env: LOCK, headers: { "X-Origin-Auth": "old" } })).toBeNull();
  });
  it("lets the health check through, by its exact path only", async () => {
    expect(await refusal("/api/health", { env: { ...LOCK, ...ACCESS } })).toBeNull();
    expect(await refusal("/api/health/x", { env: LOCK })).toBe("origin");
  });
  it("lets a cron call through only with CRON_SECRET", async () => {
    vi.stubEnv("CRON_SECRET", "cron");
    const headers = { authorization: "Bearer cron" };
    expect(await refusal("/api/cron/leads", { env: LOCK, method: "POST", headers })).toBeNull();
    expect(await refusal("/api/cron/leads", { env: LOCK, method: "POST" })).toBe("origin");
    expect(await refusal("/catalog", { env: LOCK, headers })).toBe("origin");
  });
});

describe("Cloudflare Access", () => {
  it("guards the admin and the CMS API", async () => {
    for (const path of ["/admin", "/admin/login", "/api/cms/users/me", "/%61dmin", "/API/CMS/leads"]) {
      expect(await refusal(path, { env: ACCESS }), path).toBe("access");
      expect(await refusal(path, { env: ACCESS, valid: true }), path).toBeNull();
    }
  });
  it("comes on top of the origin lock", async () => {
    expect(await refusal("/admin", { env: { ...LOCK, ...ACCESS }, valid: true })).toBe("origin");
    expect(await refusal("/admin", { env: { ...LOCK, ...ACCESS }, headers: { "x-origin-auth": "new" } })).toBe("access");
  });
  it("leaves the public site and the CMS photo files open", () => {
    expect(needsAccess("/", "GET")).toBe(false);
    expect(needsAccess("/administrator", "GET")).toBe(false);
    expect(needsAccess("/api/account/favorites", "POST")).toBe(false);
    expect(needsAccess("/api/cms/property-photos/file/a-480.webp", "GET")).toBe(false);
    expect(needsAccess("/api/cms/property-photos/file/a.webp", "DELETE")).toBe(true);
    expect(needsAccess("/api/cms/leads/file/a.webp", "GET")).toBe(true);
    expect(needsAccess("/api/cms/property-photos/file/a/b", "GET")).toBe(true);
  });
  it("closes the admin when half configured, is off when empty", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await refusal("/admin", { env: { CF_ACCESS_AUD: "a" }, valid: true })).toBe("access");
    expect(await refusal("/admin")).toBeNull();
  });
});
