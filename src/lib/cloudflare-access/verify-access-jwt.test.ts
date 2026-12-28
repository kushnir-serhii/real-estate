import { createLocalJWKSet, exportJWK, generateKeyPair, SignJWT } from "jose";
import { afterEach, beforeAll, describe, expect, it, vi } from "vitest";

import { readAccessSetup, verifyAccessJwt, type AccessConfig } from "./verify-access-jwt";

const CONFIG: AccessConfig = { issuer: "https://team.cloudflareaccess.com", audience: "app-aud" };

type Claims = { issuer?: string; audience?: string; expiresAt?: number; notBefore?: number };

let keys: ReturnType<typeof createLocalJWKSet>;
let ownKey: CryptoKey;
let foreignKey: CryptoKey;

const now = () => Math.floor(Date.now() / 1000);

const sign = (claims: Claims = {}, key: CryptoKey = ownKey) =>
  new SignJWT({ email: "staff@example.com" })
    .setProtectedHeader({ alg: "RS256", kid: "test" })
    .setIssuer(claims.issuer ?? CONFIG.issuer)
    .setAudience(claims.audience ?? CONFIG.audience)
    .setIssuedAt()
    .setNotBefore(claims.notBefore ?? now() - 60)
    .setExpirationTime(claims.expiresAt ?? now() + 600)
    .sign(key);

beforeAll(async () => {
  const own = await generateKeyPair("RS256");
  ownKey = own.privateKey;
  foreignKey = (await generateKeyPair("RS256")).privateKey;
  keys = createLocalJWKSet({ keys: [{ ...(await exportJWK(own.publicKey)), kid: "test", alg: "RS256" }] });
});

afterEach(() => vi.restoreAllMocks());

const verify = (token: string | null) => {
  vi.spyOn(console, "warn").mockImplementation(() => {});
  return verifyAccessJwt(token, CONFIG, keys);
};

describe("verifyAccessJwt", () => {
  it("accepts a valid token", async () => expect(await verify(await sign())).toBe(true));
  it("refuses a missing or broken token", async () => {
    expect(await verify(null)).toBe(false);
    expect(await verify("not.a.token")).toBe(false);
  });
  it("refuses an expired token", async () => expect(await verify(await sign({ expiresAt: now() - 10 }))).toBe(false));
  it("refuses a token that isn't valid yet", async () => expect(await verify(await sign({ notBefore: now() + 600 }))).toBe(false));
  it("refuses another application's audience", async () => expect(await verify(await sign({ audience: "other" }))).toBe(false));
  it("refuses another team's issuer", async () =>
    expect(await verify(await sign({ issuer: "https://evil.cloudflareaccess.com" }))).toBe(false));
  it("refuses a signature by another key", async () => expect(await verify(await sign({}, foreignKey))).toBe(false));
});

describe("readAccessSetup", () => {
  it("is off without both values", () => expect(readAccessSetup({})).toEqual({ state: "off" }));
  it("turns the team domain into the issuer", () => {
    const env = { CF_ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com", CF_ACCESS_AUD: "app-aud" };
    expect(readAccessSetup(env)).toEqual({ state: "on", config: CONFIG });
    expect(readAccessSetup({ ...env, CF_ACCESS_TEAM_DOMAIN: `${CONFIG.issuer}/` })).toEqual({ state: "on", config: CONFIG });
  });
  it("is invalid when half set, or not an https host", () => {
    expect(readAccessSetup({ CF_ACCESS_AUD: "a" }).state).toBe("invalid");
    expect(readAccessSetup({ CF_ACCESS_TEAM_DOMAIN: "team.cloudflareaccess.com" }).state).toBe("invalid");
    expect(readAccessSetup({ CF_ACCESS_TEAM_DOMAIN: "team", CF_ACCESS_AUD: "a" }).state).toBe("invalid");
    expect(readAccessSetup({ CF_ACCESS_TEAM_DOMAIN: "http://team.example.com", CF_ACCESS_AUD: "a" }).state).toBe("invalid");
  });
});
