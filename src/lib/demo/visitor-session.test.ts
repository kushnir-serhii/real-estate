import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { signDemoSession, verifyDemoSession } from "./session";
import { signToken } from "./signed-token";
import { DEMO_VISITOR, DEMO_VISITOR_MAX_AGE_S, signVisitorSession, verifyVisitorSession } from "./visitor-session";

const flip = (text: string): string => `${text.startsWith("A") ? "Q" : "A"}${text.slice(1)}`;

const visitor = { userId: DEMO_VISITOR.userId, email: DEMO_VISITOR.email, name: DEMO_VISITOR.name, version: 3 };

describe("demo visitor session", () => {
  beforeEach(() => {
    vi.stubEnv("DEMO_SESSION_SECRET", "test-secret-with-enough-length");
  });
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("verifies what it signed, with the id, name and version", async () => {
    const now = Date.now();
    expect(await verifyVisitorSession(await signVisitorSession(visitor, now), now)).toEqual({
      ...visitor,
      exp: Math.floor(now / 1000) + DEMO_VISITOR_MAX_AGE_S,
    });
  });

  it("expires after the max age", async () => {
    const now = Date.now();
    const token = await signVisitorSession(visitor, now);
    expect(await verifyVisitorSession(token, now + (DEMO_VISITOR_MAX_AGE_S - 5) * 1000)).not.toBeNull();
    expect(await verifyVisitorSession(token, now + (DEMO_VISITOR_MAX_AGE_S + 1) * 1000)).toBeNull();
  });

  it("rejects a tampered token and garbage", async () => {
    const [payload, signature] = (await signVisitorSession(visitor)).split(".");
    expect(await verifyVisitorSession(`${payload}.${flip(signature)}`)).toBeNull();
    expect(await verifyVisitorSession(`${flip(payload)}.${signature}`)).toBeNull();
    for (const token of [undefined, null, "", "abc", "a.b.c", "e30.e30"]) expect(await verifyVisitorSession(token)).toBeNull();
  });

  it("a visitor token never verifies as an admin one, and the other way round", async () => {
    expect(await verifyDemoSession(await signVisitorSession(visitor))).toBeNull();
    expect(await verifyVisitorSession(await signDemoSession())).toBeNull();
  });

  it("even a visitor-shaped payload signed for the admin purpose is no visitor (and an admin-shaped one signed as a visitor is no admin)", async () => {
    const wrongPurpose = await signToken("demo-admin", { role: "visitor", uid: visitor.userId, email: "a@b.c", name: "x", ver: 0 }, 60);
    expect(await verifyVisitorSession(wrongPurpose)).toBeNull();
    const adminShaped = await signToken("demo-visitor", { role: "admin" }, 60);
    expect(await verifyDemoSession(adminShaped)).toBeNull();
    expect(await verifyVisitorSession(adminShaped)).toBeNull();
  });

  it("a validly signed visitor token with a missing or wrong-typed field is no visitor", async () => {
    expect(await verifyVisitorSession(await signToken("demo-visitor", { role: "visitor", uid: "u" }, 60))).toBeNull();
    expect(await verifyVisitorSession(await signToken("demo-visitor", { role: "visitor", uid: "u", email: "e", name: "n", ver: "1" }, 60))).toBeNull();
  });
});
